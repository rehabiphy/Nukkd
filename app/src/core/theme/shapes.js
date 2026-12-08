import { colors } from './colors';

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };

export const radius = { sm: 8, md: 12, lg: 14, xl: 16, xxl: 24, pill: 999 };

// Minimum touch target recommended by Android accessibility guidance.
export const touchTarget = 48;

// Shadows are live (shadow colour follows the theme). The design is flat:
// cards are separated by a hairline sand border, not a shadow. Only floating
// layers (sheets, toasts, the floating action) are lifted.
const buildShadow = () => ({
  card: {
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  raised: {
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 8,
  },
});

export const shadow = buildShadow();
export const rebuildShadow = () => Object.assign(shadow, buildShadow());

// Layout fragments shared by screens, so spacing stays consistent.
export const layout = {
  flex: { flex: 1 },
  px: { paddingHorizontal: spacing.lg },
  list: { paddingHorizontal: spacing.lg, gap: spacing.md },
  block: { paddingHorizontal: spacing.lg, marginTop: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  hScroll: { paddingHorizontal: spacing.lg, gap: spacing.md },
};

// Motion durations (ms). Short enough to feel instant, long enough to show
// where content came from. All animations use the native driver.
export const motion = {
  fast: 160,
  normal: 220,
  slow: 320,
  pushOffset: 28,
};
