import { colors } from './colors';

// Sizes are in scale-independent units; React Native applies the system font
// scale on top, so layouts use minHeight rather than fixed heights.
// `type` is live: applyTheme() rebuilds it so text colours follow the theme.
//
// The design pairs heavy, tightly tracked headings with quiet body copy.
const build = () => ({
  display: { fontSize: 24, lineHeight: 30, fontWeight: '800', letterSpacing: -0.6, color: colors.text },
  h1: { fontSize: 22, lineHeight: 28, fontWeight: '800', letterSpacing: -0.5, color: colors.text },
  h2: { fontSize: 18, lineHeight: 24, fontWeight: '800', letterSpacing: -0.3, color: colors.text },
  h3: { fontSize: 15, lineHeight: 21, fontWeight: '700', letterSpacing: -0.1, color: colors.text },
  body: { fontSize: 14, lineHeight: 21, fontWeight: '400', color: colors.textSecondary },
  bodyStrong: { fontSize: 14, lineHeight: 20, fontWeight: '700', color: colors.text },
  caption: { fontSize: 12, lineHeight: 17, fontWeight: '400', color: colors.textMuted },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '600', color: colors.text },
  overline: { fontSize: 11, lineHeight: 16, fontWeight: '800', letterSpacing: 0.6, color: colors.textMuted },
  button: { fontSize: 15, lineHeight: 20, fontWeight: '700' },
});

export const type = build();
export const rebuildType = () => Object.assign(type, build());
