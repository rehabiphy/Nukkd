import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, ScrollView, Animated, Easing, ActivityIndicator, Image } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient, { TOKEN_KEY, errorMessage } from '../../api/apiClient';
import { ArrowRight, Bell, Check, ChevronLeft, Eye, EyeOff, LogIn, Mail, MapPin, Shield, ShieldCheck, TicketCheck, User, UserPlus } from 'lucide-react-native';
import { INTERESTS } from '../../data/catalog';
import { PHOTOS } from '../../data/mock/photos';
import { iconFor } from '../../core/modules';
import { NukkdLogo, useToast } from '../../core/components';
import { colors, radius, spacing, type, createStyles } from '../../core/theme';
import { CityCard } from '../common/CityPicker';

// A sentence for a failed Google sign-in. Error 10 (DEVELOPER_ERROR) means
// this build's SHA-1 is not registered as an Android OAuth client in Google
// Cloud: a setup problem, not the user's.
export const googleSignInError = (error) => {
  if (error?.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
    return 'Google Play services is missing or out of date on this phone.';
  }
  if (error?.code === statusCodes.IN_PROGRESS) {
    return 'Google sign-in is already open.';
  }
  if (String(error?.code) === '10' || /DEVELOPER_ERROR/.test(String(error?.message))) {
    return 'Google sign-in is not set up for this version of the app yet.';
  }
  return errorMessage(error, 'Could not sign in with Google. Please try again.');
};

// Onboarding: splash, welcome, sign up (email + password, verified with a
// code sent by email), log in (email + password or Google),
// profile, interests and locality. Styled after the Nukkd launch design boards.

const LOGO = require('../../assets/logo.png');

// The splash: the app logo pulsing (fading and breathing) on the logo's navy.
// logo.png has opaque black corners outside its white rounded square, so the
// image is clipped with a slightly larger radius to hide them.
const BrandSplash = () => {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 650, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const logoStyle = {
    opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 0.45] }),
    transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 0.92] }) }],
  };

  return (
    <View style={styles.splashContainer}>
      <View style={styles.splashLogoWrapper}>
        <Animated.View style={[styles.splashLogoClip, logoStyle]}>
          <Image source={LOGO} style={styles.splashLogo} accessibilityLabel="Nukkd logo" />
        </Animated.View>
        <View style={styles.splashWordmark}>
          <NukkdLogo size={44} color={colors.white} />
        </View>
        <Text style={styles.splashSubtitle}>Your Area. Your People.</Text>
      </View>
      <View style={styles.splashFooter}>
        <ActivityIndicator color={colors.brandAccent} />
      </View>
    </View>
  );
};

export const SplashWelcome = ({
  currentScreen,
  onNext,
  onPrev,
  userData,
  setUserData
}) => {
  // Create Account Form
  const [fullName, setFullName] = useState(userData.fullName || '');
  const [email, setEmail] = useState(userData.email || '');
  const [dob, setDob] = useState(userData.dob || '');
  const [gender, setGender] = useState(userData.gender || 'Prefer not to say');

  // Selected interests
  const [selectedInterests, setSelectedInterests] = useState(
    userData.interests || []
  );

  const toast = useToast();

  // Google sign-in shows a spinner and ignores repeat taps.
  const [googleBusy, setGoogleBusy] = useState(false);

  // Each onboarding step fades up into place instead of snapping in.
  const screenFade = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    screenFade.setValue(0);
    Animated.timing(screenFade, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [currentScreen, screenFade]);

  // Splash auto transition handled by App.js

  // Initialize Google Sign In
  useEffect(() => {
    GoogleSignin.configure({
      webClientId: '872276704541-q66qke82ejjcvsrkc14re6oo1lfki26v.apps.googleusercontent.com',
      offlineAccess: true,
    });
  }, []);

  // From the sign-up screen, with the invite code entered there (if any).
  const handleGoogleSignIn = async (referralCode) => {
    if (googleBusy) {
      return;
    }
    const inviteCode = typeof referralCode === 'string' ? referralCode.trim() : '';
    setGoogleBusy(true);
    try {
      await GoogleSignin.hasPlayServices();
      try {
        await GoogleSignin.signOut();
      } catch (signOutError) {
        // Ignore sign-out error if no session existed
      }
      const result = await GoogleSignin.signIn();
      // Closing the account picker is not an error.
      if (result?.type === 'cancelled') {
        return;
      }
      const idToken = result?.data?.idToken;
      if (!idToken) {
        toast.show('Google did not return your account. Please try again.', 'error');
        return;
      }

      const response = await apiClient.post('/auth/google-login', inviteCode ? { idToken, referralCode: inviteCode } : { idToken });
      const { token, fullName, email, profilePicUrl, referralApplied } = response.data;
      if (referralApplied === false) {
        toast.show("That invite code didn't work. You can enter it later in Profile > Refer & Grow.", 'error');
      }

      await AsyncStorage.setItem(TOKEN_KEY, token);

      setUserData(prev => ({
        ...prev,
        fullName: fullName || 'Google User',
        email: email || '',
        profilePicUrl: profilePicUrl,
        isGuest: false
      }));
      onNext('location_perm');
    } catch (error) {
      console.log('Google Sign-In Error:', error?.code, error?.message);
      toast.show(googleSignInError(error), 'error');
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleInterestToggle = (id) => {
    if (selectedInterests.includes(id)) {
      setSelectedInterests(selectedInterests.filter(i => i !== id));
    } else {
      setSelectedInterests([...selectedInterests, id]);
    }
  };

  const getInterestIcon = (id, color = colors.textSecondary) => {
    const Icon = iconFor('interest', id);
    return <Icon size={16} color={color} />;
  };


  // Location step: find the city from the phone's location, or let the user
  // pick one. The neighbourhood can be chosen later in Settings > Locality.
  const [city, setCity] = useState(() => (userData?.city ? { city: userData.city, state: userData.state || '' } : null));

  // Saved to the account when the app starts (App.js), once signed in.
  const finishLocality = () => {
    if (city) {
      setUserData((prev) => ({ ...prev, city: city.city, state: city.state || '', area: city.area || '' }));
    }
    onNext('home');
  };

  const canCreate = fullName.trim() !== '';
  const interestsReady = selectedInterests.length >= 3;
  const setupIndex = SETUP_STEPS.indexOf(currentScreen);
  const isBrand = currentScreen === 'splash';

  return (
    <View style={[styles.mainContainer, isBrand && styles.brandContainer]}>
      <Animated.View
        style={[
          styles.stepContainer,
          { opacity: screenFade, transform: [{ translateY: screenFade.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] },
        ]}
      >
      {/* 1. SPLASH: navy brand screen with the pulsing logo while the session is checked. */}
      {currentScreen === 'splash' && <BrandSplash />}

      {/* 2. WELCOME: neighbourhood photo with the wordmark, then the actions. */}
      {currentScreen === 'welcome' && (
        <View style={styles.welcome}>
          <View style={styles.welcomeHero}>
            <Image source={PHOTOS.welcome} style={StyleSheet.absoluteFill} resizeMode="cover" />
            <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
              <Defs>
                <LinearGradient id="welcomeScrim" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0.35" stopColor="#1E1A17" stopOpacity="0" />
                  <Stop offset="1" stopColor="#1E1A17" stopOpacity="0.78" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="100%" height="100%" fill="url(#welcomeScrim)" />
            </Svg>
            <View style={styles.welcomeBrand}>
              <NukkdLogo size={44} color={colors.white} />
              <Text style={styles.welcomeTagline}>Your Area. Your People.</Text>
            </View>
          </View>

          <View style={styles.welcomeSheet}>
            <Text style={styles.welcomeHeadline}>Everything your neighbourhood needs, in one app</Text>
            <View style={styles.welcomePoints}>
              {[
                'Local news and alerts from neighbours',
                'Games, events and people to meet nearby',
                'Shops around the corner, and Reuse to buy and sell with neighbours',
              ].map((line) => (
                <View key={line} style={styles.welcomePoint}>
                  <View style={styles.welcomePointDot}>
                    <Check size={12} color={colors.primaryText} strokeWidth={3} />
                  </View>
                  <Text style={styles.welcomePointText}>{line}</Text>
                </View>
              ))}
            </View>

            <MainButton id="btn-welcome-get-started" label="Create an account" trailingIcon={ArrowRight} onPress={() => onNext('signup')} />
            <TouchableOpacity
              id="btn-welcome-login"
              style={styles.linkButton}
              onPress={() => onNext('login')}
              accessibilityRole="button"
            >
              <Text style={styles.linkButtonText}>
                Already have an account? <Text style={styles.linkStrong}>Log in</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* 3. LOCATION: the city (found from the phone's location) and neighbourhood. */}
      {currentScreen === 'location_perm' && (
        <View style={styles.flex}>
          <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <TopBar onBack={onPrev} onSkip={() => onNext('home')} />
            <StepDots index={setupIndex} />
            <Text style={styles.headline}>Where do you live?</Text>
            <Text style={styles.desc}>
              We use your approximate location once to find your city. Nukkd then shows posts, games, events, shops and listings around you.
              You can change it later in Settings.
            </Text>

            <CityCard value={city} onChange={setCity} autoDetect style={styles.cityCard} />

            {city ? (
              <Notice
                icon={Bell}
                text={
                  city.area
                    ? `You'll see what's happening in ${city.area} first, then the rest of ${city.city}.`
                    : `You'll see what's happening across ${city.city}. Use your location to see your neighbourhood first.`
                }
              />
            ) : null}

            <Notice
              icon={MapPin}
              text="Neighbours only see your locality name. Your exact address and live location are never shared or stored."
            />
          </ScrollView>
          <View style={styles.footer}>
            <MainButton id="btn-allow-location" label="Continue" trailingIcon={ArrowRight} onPress={finishLocality} />
          </View>
        </View>
      )}

      {/* 4. NOTIFICATIONS (kept for the flow; not in the default path). */}
      {currentScreen === 'notif_perm' && (
        <View style={styles.flex}>
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <TopBar onBack={onPrev} onSkip={() => onNext('login')} />
            <View style={styles.iconBadge}>
              <Bell size={28} color={colors.primaryText} />
            </View>
            <Text style={styles.headline}>Stay in the loop</Text>
            <Text style={styles.desc}>Get told about messages, replies, game reminders and alerts from your area.</Text>
            <View style={styles.card}>
              {[
                ['Messages', 'Replies from buyers, sellers and shops'],
                ['Games and events', 'RSVP updates and reminders before you go'],
                ['Alerts', 'Important updates from your neighbourhood'],
              ].map(([title, line], i, all) => (
                <View key={title} style={[styles.cardRow, i < all.length - 1 && styles.cardRowDivider]}>
                  <Text style={styles.cardRowTitle}>{title}</Text>
                  <Text style={styles.cardRowText}>{line}</Text>
                </View>
              ))}
            </View>
          </ScrollView>
          <View style={styles.footer}>
            <MainButton id="btn-enable-notifications" label="Turn on notifications" icon={Bell} onPress={() => onNext('login')} />
            <TouchableOpacity style={styles.linkButton} onPress={() => onNext('login')} accessibilityRole="button">
              <Text style={styles.linkButtonText}>Maybe later</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* 5. LOG IN: email and password, or Google. New people go to sign up. */}
      {currentScreen === 'login' && (
        <EmailLoginStep
          initialEmail={userData.email}
          onPrev={onPrev}
          onNext={onNext}
          onGoogle={handleGoogleSignIn}
          googleBusy={googleBusy}
          onLoggedIn={(data) => {
            setUserData((prev) => ({
              ...prev,
              fullName: data.fullName || '',
              email: data.email || prev.email,
              profilePicUrl: data.profilePicUrl || '',
              isGuest: false,
            }));
            onNext(data.fullName ? 'location_perm' : 'create_account');
          }}
          onUnverified={(emailAddress) => {
            setUserData((prev) => ({ ...prev, email: emailAddress }));
            onNext('email_verify');
          }}
        />
      )}

      {/* SIGN UP: name, email and password. A code is emailed to verify. */}
      {currentScreen === 'signup' && (
        <SignUpStep
          userData={userData}
          onNext={onNext}
          onPrev={onPrev}
          onRegistered={(account) => {
            setFullName(account.fullName);
            setEmail(account.email);
            setUserData((prev) => ({ ...prev, ...account, isGuest: false }));
          }}
          onGoogle={handleGoogleSignIn}
          googleBusy={googleBusy}
        />
      )}

      {/* VERIFY EMAIL: the 6-digit code from the sign-up email. */}
      {currentScreen === 'email_verify' && (
        <EmailVerifyStep
          email={userData.email}
          onPrev={onPrev}
          onVerified={(data) => {
            setUserData((prev) => ({
              ...prev,
              fullName: data.fullName || prev.fullName,
              email: data.email || prev.email,
              profilePicUrl: data.profilePicUrl || '',
              isGuest: false,
            }));
            // Name is already known: the profile step only adds optional details.
            onNext('choose_interests');
          }}
        />
      )}

      {/* 7. PROFILE SETUP */}
      {currentScreen === 'create_account' && (
        <View style={styles.flex}>
          <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <TopBar onBack={onPrev} onSkip={() => onNext('choose_interests')} />
            <StepDots index={setupIndex} />
            <Text style={styles.headline}>Set up your profile</Text>
            <Text style={styles.desc}>This is how neighbours will see you. Only your name is required.</Text>

            <View style={styles.avatarWrap}>
              <View style={styles.avatarCircle}>
                {fullName.trim() ? (
                  <Text style={styles.avatarInitial}>{fullName.trim()[0].toUpperCase()}</Text>
                ) : (
                  <User size={32} color={colors.primaryText} />
                )}
              </View>
            </View>

            <Text style={styles.inputLabel}>
              Full name <Text style={styles.required}>*</Text>
            </Text>
            <View style={styles.inputBox}>
              <TextInput
                id="input-account-name"
                value={fullName}
                onChangeText={setFullName}
                autoCapitalize="words"
                autoComplete="name"
                textContentType="name"
                returnKeyType="next"
                accessibilityLabel="Full name"
                placeholder="Your full name"
                placeholderTextColor={colors.placeholder}
                style={styles.textInput}
              />
            </View>

            <Text style={styles.inputLabel}>Email address</Text>
            <View style={styles.inputBox}>
              <TextInput
                id="input-account-email"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                accessibilityLabel="Email address"
                placeholder="you@example.com"
                placeholderTextColor={colors.placeholder}
                style={styles.textInput}
              />
            </View>
            <Text style={styles.helper}>Optional</Text>

            <Text style={styles.inputLabel}>Date of birth</Text>
            <View style={styles.inputBox}>
              <TextInput
                id="input-account-dob"
                value={dob}
                onChangeText={setDob}
                keyboardType="numbers-and-punctuation"
                maxLength={10}
                accessibilityLabel="Date of birth"
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.placeholder}
                style={styles.textInput}
              />
            </View>
            <Text style={styles.helper}>Optional · for example 1995-08-21</Text>

            <Text style={styles.inputLabel}>Gender</Text>
            <View style={styles.chipsContainer}>
              {['Male', 'Female', 'Other', 'Prefer not to say'].map((g) => {
                const active = gender === g;
                return (
                  <TouchableOpacity
                    key={g}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setGender(g)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{g}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
          <View style={styles.footer}>
            <MainButton
              id="btn-account-continue"
              label="Continue"
              trailingIcon={ArrowRight}
              disabled={!canCreate}
              onPress={() => {
                setUserData(prev => ({
                  ...prev,
                  fullName,
                  email,
                  dob,
                  gender,
                }));
                onNext('choose_interests');
              }}
            />
          </View>
        </View>
      )}

      {/* 8. INTERESTS */}
      {currentScreen === 'choose_interests' && (
        <View style={styles.flex}>
          <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <TopBar onBack={onPrev} />
            <StepDots index={setupIndex} />
            <Text style={styles.headline}>What are you into?</Text>
            <Text style={styles.desc}>
              Pick at least <Text style={styles.descStrong}>3</Text>. We'll suggest games, groups and neighbours who share them.
            </Text>

            <View style={styles.chipsContainer}>
              {INTERESTS.map((interest) => {
                const isSelected = selectedInterests.includes(interest.id);
                return (
                  <TouchableOpacity
                    key={interest.id}
                    style={[styles.chip, isSelected && styles.chipActive]}
                    onPress={() => handleInterestToggle(interest.id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: isSelected }}
                    accessibilityLabel={interest.label}
                  >
                    {getInterestIcon(interest.id, isSelected ? colors.primaryText : colors.textSecondary)}
                    <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>{interest.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
          <View style={styles.footer}>
            <Text style={styles.progressLabel}>
              {interestsReady
                ? `${selectedInterests.length} selected · great choices`
                : `${selectedInterests.length} selected · pick ${3 - selectedInterests.length} more`}
            </Text>
            <MainButton
              id="btn-interests-continue"
              label="Continue"
              trailingIcon={ArrowRight}
              disabled={!interestsReady}
              onPress={() => {
                setUserData(prev => ({
                  ...prev,
                  interests: selectedInterests,
                }));
                onNext('location_perm');
              }}
            />
          </View>
        </View>
      )}
      </Animated.View>
    </View>
  );
};

// ---- Small pieces shared by the steps ---------------------------------------

// The account setup steps show progress dots: profile, interests, locality.
const SETUP_STEPS = ['create_account', 'choose_interests', 'location_perm'];

const StepDots = ({ index }) =>
  index === -1 ? null : (
    <View style={styles.stepDots} accessible accessibilityLabel={`Step ${index + 1} of ${SETUP_STEPS.length}`}>
      {SETUP_STEPS.map((step, i) => (
        <View key={step} style={[styles.stepDot, i <= index && styles.stepDotActive]} />
      ))}
    </View>
  );

// Round back button on the left, optional "Skip" link on the right.
const TopBar = ({ onBack, onSkip }) => (
  <View style={styles.topBar}>
    <TouchableOpacity onPress={onBack} style={styles.backButton} accessibilityRole="button" accessibilityLabel="Go back" hitSlop={8}>
      <ChevronLeft size={20} color={colors.text} />
    </TouchableOpacity>
    {onSkip ? (
      <TouchableOpacity onPress={onSkip} accessibilityRole="button" hitSlop={8} style={styles.skipButton}>
        <Text style={styles.skipText}>Skip</Text>
      </TouchableOpacity>
    ) : null}
  </View>
);

// Full-width navy button. Keeps the `id` the onboarding tests look for.
// `icon` sits before the label; `trailingIcon` after it ("Continue →").
const MainButton = ({ id, label, onPress, disabled, busy, style, icon: Icon, trailingIcon: TrailingIcon }) => {
  const fg = disabled ? colors.textMuted : colors.onPrimary;
  return (
    <TouchableOpacity
      id={id}
      disabled={disabled || busy}
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      style={[styles.primaryButton, disabled && styles.primaryButtonDisabled, style]}
    >
      {busy ? (
        <ActivityIndicator color={colors.onPrimary} />
      ) : (
        <>
          {Icon ? <Icon size={18} color={fg} /> : null}
          <Text style={[styles.primaryButtonText, disabled && styles.primaryButtonTextDisabled]}>{label}</Text>
          {TrailingIcon ? <TrailingIcon size={18} color={fg} /> : null}
        </>
      )}
    </TouchableOpacity>
  );
};

const Notice = ({ icon: Icon = Shield, text }) => (
  <View style={styles.notice}>
    <Icon size={16} color={colors.success} style={styles.noticeIcon} />
    <Text style={styles.noticeText}>{text}</Text>
  </View>
);

// ---- Email sign up and log in ----------------------------------------------

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;
const RESEND_SECONDS = 30;

const normalizeEmail = (value) => value.trim().toLowerCase();

// The same checks the server makes, so most mistakes show before sending.
export const validateSignUp = ({ fullName, email, password }) => {
  const errors = {};
  if (fullName.trim().length < 2) errors.fullName = 'Enter your name.';
  if (!EMAIL_PATTERN.test(normalizeEmail(email))) errors.email = 'Enter a valid email address.';
  if (password.length < MIN_PASSWORD) errors.password = `Use at least ${MIN_PASSWORD} characters.`;
  return errors;
};

const saveToken = (token) => AsyncStorage.setItem(TOKEN_KEY, token);

// Labelled text field with an error line under it.
const Field = ({ id, label, error, helper, icon: Icon, right, inputRef, ...input }) => (
  <>
    <Text style={styles.inputLabel}>{label}</Text>
    <View style={[styles.inputBox, error && styles.inputBoxError]}>
      {Icon ? <Icon size={18} color={colors.textMuted} style={styles.inputIcon} /> : null}
      <TextInput
        id={id}
        ref={inputRef}
        placeholderTextColor={colors.placeholder}
        style={styles.textInput}
        accessibilityLabel={label}
        {...input}
      />
      {right}
    </View>
    {error ? <Text style={styles.fieldError}>{error}</Text> : helper ? <Text style={styles.helper}>{helper}</Text> : null}
  </>
);

const PasswordField = ({ visible, onToggle, ...props }) => (
  <Field
    {...props}
    secureTextEntry={!visible}
    autoCapitalize="none"
    autoCorrect={false}
    right={
      <TouchableOpacity
        onPress={onToggle}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={visible ? 'Hide password' : 'Show password'}
      >
        {visible ? <EyeOff size={18} color={colors.textMuted} /> : <Eye size={18} color={colors.textMuted} />}
      </TouchableOpacity>
    }
  />
);

const SignUpStep = ({ userData, onNext, onPrev, onRegistered, onGoogle, googleBusy }) => {
  const toast = useToast();
  const [form, setForm] = useState({
    fullName: userData.fullName && userData.fullName !== 'Guest User' ? userData.fullName : '',
    email: userData.email || '',
    password: '',
    referralCode: '',
  });
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const inviteRef = useRef(null);

  const set = (field) => (value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const submit = async () => {
    if (busy) {
      return;
    }
    const found = validateSignUp(form);
    setErrors(found);
    if (Object.keys(found).length) {
      toast.show('Fix the highlighted fields to continue.', 'error');
      return;
    }
    const account = { fullName: form.fullName.trim(), email: normalizeEmail(form.email) };
    setBusy(true);
    try {
      const referralCode = form.referralCode.trim();
      const response = await apiClient.post('/auth/register', {
        ...account,
        password: form.password,
        ...(referralCode ? { referralCode } : {}),
      });
      onRegistered(account);
      toast.show(response.data?.message || `We sent a code to ${account.email}`);
      onNext('email_verify');
    } catch (err) {
      if (err?.fieldErrors) {
        setErrors(err.fieldErrors);
      }
      toast.show(errorMessage(err, 'Could not create your account. Please try again.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <TopBar onBack={onPrev} />
      <NukkdLogo size={30} color={colors.primary} />
      <Text style={[styles.headline, styles.headlineAfterLogo]}>Create your account</Text>
      <Text style={styles.desc}>Join your neighbourhood on Nukkd. We'll email you a code to confirm it's you.</Text>

      <Field
        id="input-signup-name"
        label="Full name"
        icon={User}
        value={form.fullName}
        onChangeText={set('fullName')}
        error={errors.fullName}
        placeholder="Your full name"
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        returnKeyType="next"
        onSubmitEditing={() => emailRef.current?.focus()}
        maxLength={60}
      />
      <Field
        id="input-signup-email"
        inputRef={emailRef}
        label="Email address"
        icon={Mail}
        value={form.email}
        onChangeText={set('email')}
        error={errors.email}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <PasswordField
        id="input-signup-password"
        inputRef={passwordRef}
        label="Password"
        value={form.password}
        onChangeText={set('password')}
        error={errors.password}
        helper={`At least ${MIN_PASSWORD} characters`}
        placeholder="Create a password"
        autoComplete="password-new"
        textContentType="newPassword"
        returnKeyType="next"
        onSubmitEditing={() => inviteRef.current?.focus()}
        visible={showPassword}
        onToggle={() => setShowPassword((v) => !v)}
      />
      <Field
        id="input-signup-invite"
        inputRef={inviteRef}
        label="Invite code (optional)"
        icon={TicketCheck}
        value={form.referralCode}
        onChangeText={set('referralCode')}
        error={errors.referralCode}
        helper="Got a code from a friend? You'll be friends on Nukkd as soon as you join."
        placeholder="For example AB3K9Q"
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={9}
        returnKeyType="done"
        onSubmitEditing={submit}
      />

      <MainButton id="btn-signup-submit" label="Create account" icon={UserPlus} busy={busy} onPress={submit} style={styles.gapTop} />

      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerText}>or</Text>
        <View style={styles.dividerLine} />
      </View>

      <TouchableOpacity
        style={[styles.outlineButton, googleBusy && styles.busy]}
        onPress={() => onGoogle(form.referralCode)}
        disabled={googleBusy}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityState={{ busy: googleBusy }}
      >
        {googleBusy ? <ActivityIndicator color={colors.primaryText} /> : <GoogleMark />}
        <Text style={styles.outlineButtonText}>Sign up with Google</Text>
      </TouchableOpacity>

      <TouchableOpacity id="btn-signup-login" style={styles.linkButton} accessibilityRole="button" onPress={() => onNext('login')}>
        <Text style={styles.linkButtonText}>
          Already have an account? <Text style={styles.linkStrong}>Log in</Text>
        </Text>
      </TouchableOpacity>

      <Notice text="Your email is only used to sign you in. It is never shown to neighbours." />
      <Text style={styles.legal}>By creating an account you agree to the Terms of Service and Privacy Policy.</Text>
    </ScrollView>
  );
};

const EmailVerifyStep = ({ email, onPrev, onVerified }) => {
  const toast = useToast();
  const [code, setCode] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (resendIn <= 0) {
      return undefined;
    }
    const timer = setTimeout(() => setResendIn((n) => n - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const verify = async (value = code) => {
    if (busy) {
      return;
    }
    if (value.length !== 6) {
      setError('Enter the 6-digit code from the email.');
      return;
    }
    setBusy(true);
    try {
      const response = await apiClient.post('/auth/verify-otp', { email, otp: value });
      await saveToken(response.data.token);
      toast.show('Email verified. Welcome to Nukkd!');
      onVerified(response.data);
    } catch (err) {
      setError(errorMessage(err, 'Could not verify the code.'));
      toast.show(errorMessage(err, 'Could not verify the code. Please try again.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setResendIn(RESEND_SECONDS);
    try {
      const response = await apiClient.post('/auth/resend-otp', { email });
      toast.show(response.data?.message || 'A new code is on its way.');
    } catch (err) {
      setResendIn(0);
      toast.show(errorMessage(err, 'Could not send a new code.'), 'error');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <TopBar onBack={onPrev} />
      <View style={styles.iconBadge}>
        <Mail size={26} color={colors.primaryText} />
      </View>
      <Text style={styles.headline}>Check your email</Text>
      <Text style={styles.desc}>
        Enter the 6-digit code we sent to <Text style={styles.descStrong}>{email}</Text>. It's valid for 10 minutes.
      </Text>

      <TextInput
        id="input-email-code"
        value={code}
        onChangeText={(value) => {
          const digits = value.replace(/\D/g, '').slice(0, 6);
          setCode(digits);
          setError(null);
          if (digits.length === 6) {
            verify(digits);
          }
        }}
        keyboardType="number-pad"
        maxLength={6}
        autoFocus
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        placeholder="000000"
        placeholderTextColor={colors.placeholder}
        accessibilityLabel="6-digit code"
        style={[styles.codeInput, code.length === 6 && styles.otpBoxFilled, error && styles.otpBoxError]}
      />
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <MainButton id="btn-email-verify" label="Verify email" icon={ShieldCheck} busy={busy} onPress={() => verify()} style={styles.gapTop} />

      <View style={styles.resendContainer}>
        {resendIn > 0 ? (
          <Text style={styles.timerText}>
            Didn't get it? Resend in <Text style={styles.descStrong}>00:{resendIn < 10 ? `0${resendIn}` : resendIn}</Text>
          </Text>
        ) : (
          <TouchableOpacity onPress={resend} accessibilityRole="button" hitSlop={12}>
            <Text style={styles.inlineLink}>Send a new code</Text>
          </TouchableOpacity>
        )}
      </View>
      <Notice icon={Shield} text="Can't find it? Check your spam or promotions folder." />
    </ScrollView>
  );
};

const EmailLoginStep = ({ initialEmail, onPrev, onNext, onLoggedIn, onUnverified, onGoogle, googleBusy }) => {
  const toast = useToast();
  const [email, setEmail] = useState(initialEmail || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef(null);

  const submit = async () => {
    if (busy) {
      return;
    }
    const found = {};
    if (!EMAIL_PATTERN.test(normalizeEmail(email))) found.email = 'Enter a valid email address.';
    if (!password) found.password = 'Enter your password.';
    setErrors(found);
    if (Object.keys(found).length) {
      return;
    }
    const address = normalizeEmail(email);
    setBusy(true);
    try {
      const response = await apiClient.post('/auth/login', { email: address, password });
      await saveToken(response.data.token);
      toast.show(response.data.fullName ? `Welcome back, ${response.data.fullName.split(' ')[0]}!` : 'Welcome back!');
      onLoggedIn(response.data);
    } catch (err) {
      if (err?.response?.data?.unverified) {
        toast.show(errorMessage(err, 'Verify your email first. We sent you a new code.'));
        onUnverified(address);
        return;
      }
      toast.show(errorMessage(err, 'Could not log you in. Please try again.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <TopBar onBack={onPrev} />
      <NukkdLogo size={30} color={colors.primary} />
      <Text style={[styles.headline, styles.headlineAfterLogo]}>Log in</Text>
      <Text style={styles.desc}>Use the email and password you signed up with.</Text>

      <Field
        id="input-login-email"
        label="Email address"
        icon={Mail}
        value={email}
        onChangeText={(value) => {
          setEmail(value);
          setErrors((e) => ({ ...e, email: undefined }));
        }}
        error={errors.email}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <PasswordField
        id="input-login-password"
        inputRef={passwordRef}
        label="Password"
        value={password}
        onChangeText={(value) => {
          setPassword(value);
          setErrors((e) => ({ ...e, password: undefined }));
        }}
        error={errors.password}
        placeholder="Your password"
        autoComplete="password"
        textContentType="password"
        returnKeyType="done"
        onSubmitEditing={submit}
        visible={showPassword}
        onToggle={() => setShowPassword((v) => !v)}
      />

      <MainButton id="btn-login-submit" label="Log in" icon={LogIn} busy={busy} onPress={submit} style={styles.gapTop} />

      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerText}>or</Text>
        <View style={styles.dividerLine} />
      </View>

      <TouchableOpacity
        style={[styles.outlineButton, googleBusy && styles.busy]}
        onPress={onGoogle}
        disabled={googleBusy}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityState={{ busy: googleBusy }}
      >
        {googleBusy ? <ActivityIndicator color={colors.primaryText} /> : <GoogleMark />}
        <Text style={styles.outlineButtonText}>Continue with Google</Text>
      </TouchableOpacity>

      <TouchableOpacity id="btn-login-signup" style={styles.linkButton} accessibilityRole="button" onPress={() => onNext('signup')}>
        <Text style={styles.linkButtonText}>
          New to Nukkd? <Text style={styles.linkStrong}>Create an account</Text>
        </Text>
      </TouchableOpacity>

      <Text style={styles.legal}>By continuing you agree to the Terms of Service and Privacy Policy.</Text>
    </ScrollView>
  );
};

const GoogleMark = () => (
  <Svg width="18" height="18" viewBox="0 0 24 24">
    <Path
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      fill="#4285F4"
    />
    <Path
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      fill="#34A853"
    />
    <Path
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      fill="#FBBC05"
    />
    <Path
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      fill="#EA4335"
    />
  </Svg>
);

const styles = createStyles(() => ({
  flex: { flex: 1 },
  mainContainer: { flex: 1, backgroundColor: colors.background },
  brandContainer: { backgroundColor: colors.brand },
  stepContainer: { flex: 1 },
  scrollContent: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
    gap: spacing.sm,
  },

  // Splash
  splashContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brand },
  splashLogoWrapper: { alignItems: 'center' },
  splashLogoClip: { width: 120, height: 120, borderRadius: 30, overflow: 'hidden' },
  splashLogo: { width: 120, height: 120 },
  splashWordmark: { marginTop: spacing.lg },
  splashSubtitle: { marginTop: spacing.sm, fontSize: 15, fontWeight: '700', color: colors.onBrandMuted },
  splashFooter: { position: 'absolute', bottom: 56 },

  // Welcome
  welcome: { flex: 1, backgroundColor: colors.background },
  welcomeHero: { flex: 1, minHeight: 260, overflow: 'hidden', backgroundColor: colors.hero, justifyContent: 'flex-end' },
  welcomeBrand: { padding: spacing.xxl, paddingBottom: spacing.xxxl + spacing.lg },
  welcomeTagline: { marginTop: spacing.xs, fontSize: 18, lineHeight: 24, fontWeight: '700', color: colors.white },
  welcomeSheet: {
    marginTop: -spacing.xl,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.lg,
  },
  welcomeHeadline: { ...type.h1 },
  welcomePoints: { marginTop: spacing.lg, marginBottom: spacing.xl, gap: spacing.sm },
  welcomePoint: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  welcomePointDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  welcomePointText: { ...type.body, flex: 1, color: colors.text },

  // Top bar
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipButton: { minWidth: 44, minHeight: 40, alignItems: 'flex-end', justifyContent: 'center' },
  skipText: { fontSize: 14, fontWeight: '700', color: colors.primaryText },

  stepDots: { flexDirection: 'row', gap: 6, marginBottom: spacing.lg },
  stepDot: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.border },
  stepDotActive: { backgroundColor: colors.primary },

  // Text
  headline: { ...type.display, fontSize: 26, lineHeight: 32 },
  headlineAfterLogo: { marginTop: spacing.xl },
  desc: { ...type.body, marginTop: spacing.sm, marginBottom: spacing.xl },
  cityCard: { marginBottom: spacing.xl },
  descStrong: { fontWeight: '800', color: colors.text },
  legal: { ...type.caption, textAlign: 'center', marginTop: spacing.lg },
  helper: { ...type.caption, marginTop: spacing.xs },
  required: { color: colors.danger },
  iconBadge: {
    width: 56,
    height: 56,
    borderRadius: radius.xl,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },

  // Buttons
  primaryButton: {
    minHeight: 52,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  primaryButtonDisabled: { backgroundColor: colors.skeleton },
  primaryButtonText: { ...type.button, color: colors.onPrimary },
  primaryButtonTextDisabled: { color: colors.textMuted },
  outlineButton: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  outlineButtonText: { ...type.button, color: colors.text },
  busy: { opacity: 0.6 },
  linkButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: spacing.sm },
  linkButtonText: { ...type.body, textAlign: 'center' },
  linkStrong: { fontWeight: '800', color: colors.primaryText },
  inlineLink: { fontSize: 14, fontWeight: '800', color: colors.primaryText, marginTop: spacing.xs },
  gapTop: { marginTop: spacing.xl },

  // Inputs
  inputLabel: { ...type.label, marginTop: spacing.lg, marginBottom: spacing.sm },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
  },
  inputBoxError: { borderColor: colors.danger },
  inputIcon: { marginRight: spacing.sm },
  fieldError: { ...type.caption, color: colors.danger, fontWeight: '700', marginTop: spacing.xs },
  codeInput: {
    height: 60,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    textAlign: 'center',
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: 10,
    color: colors.text,
  },
  textInput: { flex: 1, fontSize: 16, color: colors.text, paddingVertical: spacing.md },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginVertical: spacing.xl },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { ...type.caption, fontWeight: '700' },

  // Email code
  otpBoxFilled: { borderColor: colors.primary },
  otpBoxError: { borderColor: colors.danger, backgroundColor: colors.dangerTint },
  errorText: { ...type.caption, color: colors.danger, fontWeight: '700', marginTop: spacing.md },
  resendContainer: { alignItems: 'center', marginTop: spacing.lg },
  timerText: { ...type.body },

  // Notices and cards
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.successTint,
    marginTop: spacing.xl,
  },
  noticeIcon: { marginRight: spacing.sm, marginTop: 2 },
  noticeText: { ...type.caption, flex: 1, color: colors.textSecondary },
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
  },
  cardRow: { paddingVertical: spacing.md, gap: 2 },
  cardRowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  cardRowTitle: { ...type.h3 },
  cardRowText: { ...type.caption },

  // Profile
  avatarWrap: { alignItems: 'center', marginBottom: spacing.sm },
  avatarCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: { fontSize: 34, fontWeight: '800', color: colors.primaryText },

  // Chips
  chipsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.primaryTint, borderColor: colors.primary },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.textSecondary },
  chipTextActive: { color: colors.primaryText, fontWeight: '700' },
  progressLabel: { ...type.caption, textAlign: 'center', fontWeight: '700' },

}));
