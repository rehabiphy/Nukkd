import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StatusBar, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient, { TOKEN_KEY, errorMessage, setUnauthorizedHandler } from './src/api/apiClient';
import { ToastProvider, useToast } from './src/core/components';
import { NavigationProvider } from './src/core/navigation/NavigationContext';
import { RootNavigator } from './src/core/navigation/RootNavigator';
import { PushNotifications, unregisterFromPush } from './src/core/push';
import { SessionContext } from './src/core/session';
import { ThemeProvider, colors, createStyles, useTheme } from './src/core/theme';
import { bootstrapSession, profileRepository } from './src/data/repositories';
import { getState, resetStore } from './src/data/store';
import { SplashWelcome } from './src/features/onboarding/OnboardingFlow';

// Minimum splash time, so the brand registers without delaying returning users.
const SPLASH_MS = 1200;

const EMPTY_ACCOUNT = {
  phone: '',
  fullName: '',
  email: '',
  dob: '',
  gender: 'Prefer not to say',
  interests: [],
  profilePicUrl: '',
  isGuest: false,
};

// The account fields the app keeps for Settings > Account, from /auth/me.
const toAccount = (user) => ({
  phone: user.phone || '',
  fullName: user.fullName || '',
  email: user.email || '',
  dob: user.dob || '',
  gender: user.gender || 'Prefer not to say',
  interests: user.interests || [],
  profilePicUrl: user.profilePicUrl || '',
  isGuest: false,
});

function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ToastProvider>
          <AppContent />
        </ToastProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function AppContent() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  // Screens remount when the scheme changes so they pick up the new palette.
  // Navigation state lives above them (NavigationProvider), so the user stays
  // on the same screen.
  const { scheme, isDark } = useTheme();

  // 'splash' and the onboarding steps are handled by SplashWelcome; 'home'
  // means the signed-in (or guest) app is showing.
  const [currentScreen, setCurrentScreen] = useState('splash');
  const [screenHistory, setScreenHistory] = useState([]);
  const [userData, setUserData] = useState(EMPTY_ACCOUNT);
  const [signedIn, setSignedIn] = useState(false);

  const navigateTo = (nextScreen) => {
    setScreenHistory((prev) => [...prev, currentScreen]);
    setCurrentScreen(nextScreen);
  };

  const navigateBack = () => {
    if (screenHistory.length > 0) {
      const prev = screenHistory[screenHistory.length - 1];
      setScreenHistory((prevHist) => prevHist.slice(0, -1));
      setCurrentScreen(prev);
    } else {
      setCurrentScreen('welcome');
    }
  };

  useEffect(() => {
    let cancelled = false;
    const startTime = Date.now();
    const finish = (screen) => {
      const remaining = Math.max(0, SPLASH_MS - (Date.now() - startTime));
      setTimeout(() => {
        if (!cancelled) {
          setCurrentScreen(screen);
        }
      }, remaining);
    };

    const checkLoginStatus = async () => {
      try {
        const token = await AsyncStorage.getItem(TOKEN_KEY);
        if (!token) {
          finish('welcome');
          return;
        }
        apiClient.defaults.headers.common.Authorization = `Bearer ${token}`;
        const user = await profileRepository.loadMe();
        if (cancelled) {
          return;
        }
        setUserData(toAccount(user));
        setSignedIn(true);
        finish('home');
      } catch (err) {
        console.log('Auto-login error:', err);
        // Only an expired session signs the user out; offline keeps the token.
        if (err?.status === 401) {
          await AsyncStorage.removeItem(TOKEN_KEY);
          finish('welcome');
          return;
        }
        toast.show(errorMessage(err, 'Could not restore your session.'), 'error');
        finish('welcome');
      }
    };

    checkLoginStatus();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const inApp = currentScreen === 'home';

  const logout = useCallback(async () => {
    // Before the session token goes: the server needs it to forget this phone.
    await unregisterFromPush();
    try {
      await AsyncStorage.removeItem(TOKEN_KEY);
      delete apiClient.defaults.headers.common.Authorization;
    } catch (e) {
      console.log('Logout token clear error:', e);
    }
    resetStore();
    setSignedIn(false);
    setScreenHistory([]);
    setUserData(EMPTY_ACCOUNT);
    setCurrentScreen('welcome');
  }, []);

  // A signed-in request answered 401: the token expired or the account is
  // gone. The failing action already explains it in a toast.
  const loggingOut = useRef(false);
  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (loggingOut.current) {
        return;
      }
      loggingOut.current = true;
      logout().finally(() => {
        loggingOut.current = false;
      });
    });
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  // Entering the app: make sure the account is loaded, save what onboarding
  // collected, then fetch badges, Saved, blocked people and so on.
  useEffect(() => {
    if (!inApp) {
      return undefined;
    }
    let cancelled = false;
    const start = async () => {
      const token = await AsyncStorage.getItem(TOKEN_KEY);
      if (!cancelled) {
        setSignedIn(!!token);
      }
      if (token && !getState().currentUserId) {
        try {
          const account = await saveOnboarding(await profileRepository.loadMe(), userData);
          if (!cancelled) {
            setUserData(toAccount(account));
          }
        } catch (err) {
          if (!cancelled && err?.status !== 401) {
            toast.show(errorMessage(err, 'Could not load your account.'), 'error');
          }
        }
      }
      await bootstrapSession();
    };
    start();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inApp]);

  const session = useMemo(
    () => ({ account: { ...userData, isGuest: !signedIn }, setAccount: setUserData, logout }),
    [userData, signedIn, logout],
  );

  // The splash is a full navy brand screen (the logo's colour); everything else
  // sits on the cream page colour, with the tab bar's white strip at the bottom in-app.
  const isBrandScreen = currentScreen === 'splash';
  const topColor = isBrandScreen ? colors.brand : colors.background;
  const bottomColor = isBrandScreen ? colors.brand : inApp ? colors.surface : colors.background;

  return (
    <View style={[styles.container, { backgroundColor: topColor }]}>
      <StatusBar barStyle={isBrandScreen || isDark ? 'light-content' : 'dark-content'} backgroundColor={topColor} />
      <View style={{ height: insets.top, backgroundColor: topColor }} />
      <View style={styles.screenWrapper}>
        {inApp ? (
          <SessionContext.Provider value={session}>
            <NavigationProvider>
              {signedIn ? <PushNotifications /> : null}
              <RootNavigator key={scheme} />
            </NavigationProvider>
          </SessionContext.Provider>
        ) : (
          <SplashWelcome
            key={scheme}
            currentScreen={currentScreen}
            onNext={navigateTo}
            onPrev={navigateBack}
            userData={userData}
            setUserData={setUserData}
          />
        )}
      </View>
      <View style={{ height: insets.bottom, backgroundColor: bottomColor }} />
    </View>
  );
}

// After onboarding, fills in what the account does not have yet: the name,
// date of birth, gender and interests just entered, and the city and
// locality picked.
// Resolves to the account as saved.
async function saveOnboarding(account, entered) {
  const fields = {};
  if (!account.fullName && entered.fullName && entered.fullName !== 'Guest User') {
    fields.fullName = entered.fullName.trim();
  }
  if (!account.dob && entered.dob) {
    fields.dob = entered.dob;
  }
  if (!account.gender && entered.gender) {
    fields.gender = entered.gender;
  }
  if (!(account.interests || []).length && (entered.interests || []).length) {
    fields.interests = entered.interests;
  }
  if (entered.localityId && entered.localityId !== account.localityId) {
    fields.localityId = entered.localityId;
  }
  // The neighbourhood found from the phone's location sets the account's area.
  if (entered.city && (entered.area || entered.city !== account.city || (entered.state || '') !== (account.state || ''))) {
    fields.city = entered.city;
    fields.state = entered.state || '';
    fields.area = entered.area || '';
  }
  if (Object.keys(fields).length === 0) {
    return account;
  }
  return profileRepository.saveAccount(fields);
}

const styles = createStyles(() => ({
  container: { flex: 1 },
  screenWrapper: { flex: 1, overflow: 'hidden' },
}));

export default App;
