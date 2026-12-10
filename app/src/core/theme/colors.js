// Nukkd colour system: a warm cream canvas, white cards with soft sand borders
// and a single navy accent taken from the logo (its orange dot is kept as
// `brandAccent` for small logo-style touches). Every screen reads from here so
// the palette changes in one place.
//
// `colors` and `moduleColors` are *live* objects: applyTheme() (see ./engine)
// rewrites their values in place when the user switches between light and
// dark, then the screens remount and read the new values.

export const palette = {
  navy: '#163472',
  navyDeep: '#0B255A',
  navySky: '#E3E9F5',
  logoOrange: '#FD6802',
  cream: '#FFF8F1',
  sand: '#EADFD3',
  ink: '#1E1A17',
  cocoa: '#2B2622',
  white: '#FFFFFF',
};

export const lightColors = {
  // Brand fill for buttons, active chips and the active tab: the logo navy.
  primary: palette.navy,
  primaryDark: palette.navyDeep,
  // Navy used as *text* (links, breadcrumbs, prices, dates).
  primaryLight: palette.navy,
  primaryText: palette.navy,
  primaryTint: palette.navySky,
  primaryBorder: '#B9C6E0',
  onPrimary: palette.white,
  onPrimaryMuted: '#C9D3E8',
  accent: palette.navy,
  // The logo's own navy and orange, for the splash brand screen. The same in
  // light and dark: the splash is a fixed brand moment, not a themed page.
  brand: palette.navy,
  brandAccent: palette.logoOrange,
  onBrandMuted: '#C9D3E8',
  // Always white: text and icons drawn on saturated fills and photos.
  white: palette.white,

  background: palette.cream,
  surface: palette.white,
  surfaceAlt: '#F6EEE7',
  surfaceRaised: palette.white,
  border: palette.sand,
  borderStrong: '#D9CBBE',

  text: palette.ink,
  textSecondary: '#6E655D',
  textMuted: '#7A7069',
  placeholder: '#A29A92',

  success: '#18794A',
  // Filled green (toggles, WhatsApp-style actions); white text sits on it.
  successFill: '#1E8E5A',
  successTint: '#DDF3E7',
  warning: '#8A5A00',
  warningTint: '#FEF1D2',
  danger: '#B42318',
  // Fill behind white text (destructive buttons, badges).
  dangerFill: '#D93025',
  dangerTint: '#FDE2DF',
  info: '#1D4ED8',
  infoTint: '#E0EAFF',

  star: '#D99A1E',
  overlay: 'rgba(30, 26, 23, 0.55)',
  skeleton: '#F1E6D9',
  toast: palette.cocoa,

  // Dark panels (match screen, gate check-in) and photo scrims.
  hero: palette.cocoa,
  heroAlt: '#3A3632',
  onHero: palette.white,
  onHeroMuted: '#D9CFC6',
  shadow: '#3A2A1C',

  // Map preview (create game / event venue picker).
  mapLand: '#EAF1E5',
  mapPark: '#CFE5C6',
  mapRoad: palette.white,
};

export const darkColors = {
  // Dark mode: the logo navy would vanish on the cocoa surfaces, so fills use
  // a brighter navy blue and text a light sky blue from the same family.
  primary: '#2D52A8',
  primaryDark: palette.navy,
  primaryLight: '#9DB4E8',
  primaryText: '#9DB4E8',
  primaryTint: '#1B2540',
  primaryBorder: '#2C3B63',
  onPrimary: palette.white,
  onPrimaryMuted: '#C9D3E8',
  accent: '#7F9BDB',
  brand: palette.navy,
  brandAccent: palette.logoOrange,
  onBrandMuted: '#C9D3E8',
  white: palette.white,

  background: '#1A1613',
  surface: '#25201C',
  surfaceAlt: '#2F2924',
  surfaceRaised: palette.cocoa,
  border: '#3A332D',
  borderStrong: '#4A423A',

  text: '#F7F0E9',
  textSecondary: '#D3C8BD',
  textMuted: '#ADA196',
  placeholder: '#857A70',

  success: '#5CCB95',
  successFill: '#1E8E5A',
  successTint: '#14291E',
  warning: '#F0B44A',
  warningTint: '#2E2410',
  danger: '#FF8A80',
  dangerFill: '#D93025',
  dangerTint: '#3A1A17',
  info: '#8DB0FF',
  infoTint: '#17213A',

  star: '#F0B44A',
  overlay: 'rgba(0, 0, 0, 0.62)',
  skeleton: '#2F2924',
  toast: '#3A3632',

  hero: palette.cocoa,
  heroAlt: '#3A3632',
  onHero: palette.white,
  onHeroMuted: '#D9CFC6',
  shadow: '#000000',

  mapLand: '#243022',
  mapPark: '#2F4A2B',
  mapRoad: '#3A332D',
};

// The design uses one accent everywhere, so every module shares the brand
// navy. The per-module keys stay so icons and tiles keep a single source.
const brandModule = (color, tint) => ({
  buysell: { color, tint },
  shops: { color, tint },
  community: { color, tint },
  activities: { color, tint },
  meetlocals: { color, tint },
});

export const lightModuleColors = brandModule(lightColors.primaryText, lightColors.primaryTint);
export const darkModuleColors = brandModule(darkColors.primaryText, darkColors.primaryTint);

// Live objects, filled by applyTheme(). Seeded with light so modules that are
// imported before the engine runs still see valid values.
export const colors = { ...lightColors };
export const moduleColors = Object.fromEntries(Object.entries(lightModuleColors).map(([id, value]) => [id, { ...value }]));

// Earthy avatar fills, all dark enough for white initials.
const AVATAR_COLORS = ['#B5470A', '#17734A', '#6D46A8', '#B42318', '#7A5300', '#1D4ED8', '#5E554E'];

export const colorForKey = (key = '') => {
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) % 997;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
};
