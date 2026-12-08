import React from 'react';
import { Text } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ToastProvider } from '../src/core/components';
import { NavigationProvider } from '../src/core/navigation/NavigationContext';
import { ScreenContext } from '../src/core/navigation/NavigationContext';
import { ROUTES } from '../src/core/navigation/routes';
import {
  ThemeProvider,
  applyTheme,
  colors,
  createStyles,
  darkColors,
  getScheme,
  lightColors,
  moduleColors,
  type,
  useTheme,
} from '../src/core/theme';
import { MODULES } from '../src/core/modules';
import { AppearancePicker } from '../src/features/settings/SettingsScreens';
import { resetStore } from '../src/data/store';

jest.useFakeTimers();

afterEach(() => {
  act(() => {
    applyTheme('light');
  });
});

// ---- Palette quality -------------------------------------------------------

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// Text/background pairs the UI actually draws. WCAG AA for body text is 4.5:1.
const PAIRS = [
  ['text', 'surface'],
  ['text', 'background'],
  ['textSecondary', 'surface'],
  ['textMuted', 'surface'],
  ['primaryText', 'surface'],
  ['primaryText', 'background'],
  ['primaryLight', 'primaryTint'],
  ['white', 'dangerFill'],
  ['success', 'successTint'],
  ['warning', 'warningTint'],
  ['danger', 'dangerTint'],
  ['onHero', 'hero'],
  ['onHeroMuted', 'hero'],
];

describe.each([
  ['light', lightColors],
  ['dark', darkColors],
])('%s palette', (_, palette) => {
  test.each(PAIRS)('%s on %s meets WCAG AA', (fg, bg) => {
    expect(contrast(palette[fg], palette[bg])).toBeGreaterThanOrEqual(4.5);
  });

  // The design's brand orange (#E8590C) carries white button labels at about
  // 3.6:1: enough for bold UI text and icons (3:1), short of 4.5:1 for body
  // text. Swap primary to #C94A08 if full AA on button labels is required.
  test('onPrimary on primary meets the 3:1 bold UI text minimum', () => {
    expect(contrast(palette.onPrimary, palette.primary)).toBeGreaterThanOrEqual(3);
  });

  test('defines every token the other palette defines', () => {
    expect(Object.keys(palette).sort()).toEqual(Object.keys(lightColors).sort());
  });
});

// ---- Engine ----------------------------------------------------------------

describe('applyTheme', () => {
  test('rewrites colours, typography, module accents and stylesheets in place', () => {
    const styles = createStyles(() => ({ box: { backgroundColor: colors.surface }, label: { ...type.h1 } }));
    const colorsRef = colors;
    expect(styles.box.backgroundColor).toBe(lightColors.surface);

    act(() => {
      expect(applyTheme('dark')).toBe(true);
    });
    expect(getScheme()).toBe('dark');
    expect(colors).toBe(colorsRef);
    expect(colors.background).toBe(darkColors.background);
    expect(type.h1.color).toBe(darkColors.text);
    expect(styles.box.backgroundColor).toBe(darkColors.surface);
    expect(styles.label.color).toBe(darkColors.text);
    // Modules read their accent live, so cards and tiles follow the theme.
    expect(MODULES[0].tint).toBe(moduleColors.buysell.tint);
    expect(MODULES[0].tint).not.toBe('#FFF1E3');

    act(() => {
      expect(applyTheme('dark')).toBe(false);
      applyTheme('light');
    });
    expect(styles.box.backgroundColor).toBe(lightColors.surface);
  });
});

// ---- Provider and settings -------------------------------------------------

describe('ThemeProvider', () => {
  let current;
  const Probe = () => {
    current = useTheme();
    return <Text>{current.scheme}</Text>;
  };

  const mount = () => {
    let tree;
    act(() => {
      tree = ReactTestRenderer.create(
        <ThemeProvider>
          <Probe />
          <AppearancePicker />
        </ThemeProvider>,
      );
    });
    return tree;
  };

  beforeEach(() => {
    AsyncStorage.getItem.mockClear();
    AsyncStorage.setItem.mockClear();
  });

  test('the Appearance picker switches scheme and remembers the choice', async () => {
    const tree = mount();
    await act(async () => {});
    expect(current.preference).toBe('system');

    const darkOption = tree.root.find((node) => node.props.accessibilityLabel === 'Dark theme' && node.props.onPress);
    act(() => darkOption.props.onPress());
    expect(current.scheme).toBe('dark');
    expect(colors.surface).toBe(darkColors.surface);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('themePreference', 'dark');

    const lightOption = tree.root.find((node) => node.props.accessibilityLabel === 'Light theme' && node.props.onPress);
    act(() => lightOption.props.onPress());
    expect(current.scheme).toBe('light');
    expect(colors.surface).toBe(lightColors.surface);
    act(() => tree.unmount());
  });

  test('restores a saved preference on launch', async () => {
    AsyncStorage.getItem.mockImplementationOnce(() => Promise.resolve('dark'));
    const tree = mount();
    await act(async () => {});
    expect(current.preference).toBe('dark');
    expect(getScheme()).toBe('dark');
    act(() => tree.unmount());
  });
});

// ---- Every screen renders in dark mode ------------------------------------

const PARAMS = {
  ListingDetails: { listingId: 'l_1' },
  ListingForm: { listingId: 'l_12' },
  ShopDetails: { shopId: 's_5' },
  ShopCatalogue: { shopId: 's_5' },
  ShopProductDetails: { productId: 'sp_15' },
  ShopReviews: { shopId: 's_5' },
  PostDetails: { postId: 'p_4' },
  PostForm: { postId: 'p_7' },
  GroupDetails: { groupId: 'g_2' },
  GroupMembers: { groupId: 'g_2' },
  ActivityDetails: { activityId: 'a_7' },
  ActivityForm: { activityId: 'a_9' },
  ActivityParticipants: { activityId: 'a_3' },
  RsvpConfirmation: { activityId: 'a_3' },
  PublicProfile: { userId: 'u_aarav' },
  Conversation: { conversationId: 'cv_1' },
  Search: { query: 'yoga' },
};

describe('dark mode screens', () => {
  test.each(Object.keys(ROUTES))('%s renders', (name) => {
    resetStore();
    act(() => {
      applyTheme('dark');
    });
    const Screen = ROUTES[name];
    let tree;
    act(() => {
      tree = ReactTestRenderer.create(
        <ToastProvider>
          <NavigationProvider>
            <ScreenContext.Provider value={{ index: 1 }}>
              <Screen route={PARAMS[name] || {}} />
            </ScreenContext.Provider>
          </NavigationProvider>
        </ToastProvider>,
      );
    });
    act(() => {
      jest.advanceTimersByTime(600);
    });
    expect(tree.toJSON()).toBeTruthy();
    act(() => tree.unmount());
  });
});
