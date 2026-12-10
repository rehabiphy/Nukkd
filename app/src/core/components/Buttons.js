import React from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { colors, radius, shadow, spacing, touchTarget, type, createStyles, themed } from '../theme';

const TONES = themed(() => ({
  primary: { bg: colors.primary, fg: colors.onPrimary },
  danger: { bg: colors.dangerFill, fg: colors.white },
}));

// Full-width navy action. `size="sm"` is the compact pill used inside
// cards ("Join", "Unblock").
export const PrimaryButton = ({ label, onPress, disabled, loading, icon: Icon, tone = 'primary', size, style, accessibilityLabel }) => {
  const palette = TONES[tone] || TONES.primary;
  const inactive = disabled || loading;
  // Disabled uses muted text on a pale fill; white on grey is unreadable.
  const fg = disabled && !loading ? colors.textMuted : palette.fg;
  return (
    <TouchableOpacity
      style={[
        styles.button,
        size === 'sm' && styles.small,
        { backgroundColor: disabled && !loading ? colors.skeleton : palette.bg },
        loading && styles.busy,
        style,
      ]}
      onPress={onPress}
      disabled={inactive}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
    >
      {loading ? <ActivityIndicator color={fg} /> : Icon ? <Icon size={size === 'sm' ? 15 : 18} color={fg} /> : null}
      <Text style={[type.button, size === 'sm' && styles.smallText, { color: fg }]}>{label}</Text>
    </TouchableOpacity>
  );
};

const SECONDARY = themed(() => ({
  // Light navy fill with navy text: "Group chat", "Interested", "Save".
  tint: {
    primary: { bg: colors.primaryTint, fg: colors.primaryText, border: colors.primaryTint },
    danger: { bg: colors.dangerTint, fg: colors.danger, border: colors.dangerTint },
  },
  // White with a sand border: "Continue with Google", "Call", "Directions".
  outline: {
    primary: { bg: colors.surface, fg: colors.text, border: colors.borderStrong },
    danger: { bg: colors.surface, fg: colors.danger, border: colors.borderStrong },
  },
}));

export const SecondaryButton = ({ label, onPress, disabled, icon: Icon, tone = 'primary', variant = 'tint', size, style, accessibilityLabel }) => {
  const palette = (SECONDARY[variant] || SECONDARY.tint)[tone] || SECONDARY.tint.primary;
  const color = disabled ? colors.textMuted : palette.fg;
  return (
    <TouchableOpacity
      style={[
        styles.button,
        size === 'sm' && styles.small,
        styles.secondary,
        { backgroundColor: disabled ? colors.surfaceAlt : palette.bg, borderColor: disabled ? colors.border : palette.border },
        style,
      ]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      accessibilityState={{ disabled: !!disabled }}
    >
      {Icon ? <Icon size={size === 'sm' ? 15 : 18} color={color} /> : null}
      <Text style={[type.button, size === 'sm' && styles.smallText, { color }]}>{label}</Text>
    </TouchableOpacity>
  );
};

export const TextButton = ({ label, onPress, tone = 'primary', icon: Icon, style }) => {
  const color = tone === 'danger' ? colors.danger : colors.primaryText;
  return (
    <TouchableOpacity onPress={onPress} style={[styles.textButton, style]} accessibilityRole="button" accessibilityLabel={label}>
      {Icon ? <Icon size={15} color={color} strokeWidth={2.4} /> : null}
      <Text style={[styles.textButtonText, { color }]}>{label}</Text>
    </TouchableOpacity>
  );
};

// `label` is required: icon-only buttons need an accessibility name.
export const IconButton = ({ icon: Icon, label, onPress, badge = 0, color = colors.text, size = 22, style, filled }) => (
  <TouchableOpacity
    onPress={onPress}
    style={[styles.iconButton, filled && styles.iconButtonFilled, style]}
    accessibilityRole="button"
    accessibilityLabel={badge > 0 ? `${label}, ${badge} unread` : label}
  >
    <Icon size={size} color={color} />
    {badge > 0 ? (
      <View style={styles.badge}>
        <Text style={styles.badgeText}>{badge > 9 ? '9+' : badge}</Text>
      </View>
    ) : null}
  </TouchableOpacity>
);

// Extended floating action button for the main action on a browse screen.
export const FloatingButton = ({ label, icon: Icon, onPress, accessibilityLabel }) => (
  <TouchableOpacity
    style={styles.fab}
    onPress={onPress}
    activeOpacity={0.88}
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel || label}
  >
    {Icon ? <Icon size={20} color={colors.onPrimary} strokeWidth={2.4} /> : null}
    <Text style={[type.button, { color: colors.onPrimary }]}>{label}</Text>
  </TouchableOpacity>
);

export const Badge = ({ count, style }) =>
  count > 0 ? (
    <View style={[styles.inlineBadge, style]}>
      <Text style={styles.badgeText}>{count > 99 ? '99+' : count}</Text>
    </View>
  ) : null;

export const ButtonRow = ({ children, style }) => <View style={[styles.row, style]}>{children}</View>;

const styles = createStyles(() => ({
  button: {
    minHeight: 50,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  small: { minHeight: 36, borderRadius: radius.pill, paddingVertical: 6, paddingHorizontal: spacing.lg, gap: 6 },
  smallText: { fontSize: 13, lineHeight: 18 },
  secondary: { borderWidth: 1 },
  textButtonText: { fontSize: 14, lineHeight: 20, fontWeight: '700' },
  busy: { opacity: 0.85 },
  textButton: { minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: spacing.sm },
  iconButton: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  iconButtonFilled: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  badge: {
    position: 'absolute',
    top: 2,
    right: 0,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: colors.dangerFill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  inlineBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    backgroundColor: colors.dangerFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: colors.onPrimary, fontSize: 10, fontWeight: '800' },
  row: { flexDirection: 'row', gap: spacing.md },
  fab: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    ...shadow.raised,
  },
}));
