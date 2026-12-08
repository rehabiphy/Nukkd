import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { applyTheme } from './engine';

const STORAGE_KEY = 'themePreference';
const PREFERENCES = ['system', 'light', 'dark'];

const ThemeContext = createContext({ preference: 'system', scheme: 'light', isDark: false, setPreference: () => {} });

// Tells native UI (date pickers, alerts, keyboards) which mode to draw in.
// With 'system' we clear the override, so useColorScheme() keeps reporting the
// device setting.
const syncNativeAppearance = (preference) => {
  try {
    Appearance.setColorScheme?.(preference === 'system' ? 'unspecified' : preference);
  } catch (e) {
    // Older runtimes: native UI simply follows the device.
  }
};

export const ThemeProvider = ({ children }) => {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState('system');

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        if (!cancelled && PREFERENCES.includes(stored)) {
          setPreferenceState(stored);
          syncNativeAppearance(stored);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const setPreference = useCallback((next) => {
    if (!PREFERENCES.includes(next)) {
      return;
    }
    setPreferenceState(next);
    syncNativeAppearance(next);
    AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
  }, []);

  const scheme = preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;

  // Swap the palette before any child renders, so the first frame after a
  // change already uses the new colours.
  applyTheme(scheme);

  const value = useMemo(() => ({ preference, scheme, isDark: scheme === 'dark', setPreference }), [preference, scheme, setPreference]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => useContext(ThemeContext);
