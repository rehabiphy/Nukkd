import React, { useId } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { ChevronLeft, ChevronRight, Image as ImageIcon } from 'lucide-react-native';
import { useNav, useScreenIndex, useScreenParent } from '../navigation/NavigationContext';
import { routeLabel } from '../navigation/routeLabels';
import { colors, radius, spacing, touchTarget, type, createStyles, themed } from '../theme';
import { AppImage } from './Media';

// Page shell. `footer` stays pinned above the keyboard; `scroll={false}` is
// for screens that own their own list.
// `dock` is like `footer` but unpadded, for components that draw their own bar
// (the message composer).
// `fab` is a floating primary action for browse screens.
export const Screen = ({ header, footer, dock, fab, children, scroll = true, contentStyle, keyboard = false, background }) => {
  const body = scroll ? (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[styles.scrollContent, fab && styles.scrollWithFab, contentStyle]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.flex, contentStyle]}>{children}</View>
  );

  const content = (
    <View style={[styles.flex, { backgroundColor: background || colors.background }]}>
      {header}
      {body}
      {fab ? <View style={styles.fab}>{fab}</View> : null}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
      {dock}
    </View>
  );

  if (!keyboard) {
    return content;
  }
  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      {content}
    </KeyboardAvoidingView>
  );
};

// The design's page header: a bold, left-aligned title with a quiet subtitle
// on the page background. Pushed screens add a small orange "‹ Parent"
// breadcrumb above the title, which is also the back button.
export const AppHeader = ({ title, subtitle, right, onBack, showBack, backLabel }) => {
  const nav = useNav();
  const screenIndex = useScreenIndex();
  const parent = useScreenParent();
  const backVisible = showBack ?? screenIndex > 0;
  const crumb = backLabel || (parent ? routeLabel(parent) : 'Back');
  return (
    <View style={styles.header}>
      {backVisible ? (
        <TouchableOpacity
          onPress={onBack || nav.goBack}
          style={styles.crumb}
          hitSlop={{ top: 10, bottom: 6, left: 12, right: 12 }}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <ChevronLeft size={16} color={colors.primaryText} strokeWidth={2.6} />
          <Text style={styles.crumbText} numberOfLines={1}>
            {crumb}
          </Text>
        </TouchableOpacity>
      ) : null}
      <View style={styles.headerRow}>
        <View style={styles.flex}>
          <Text style={backVisible ? styles.headerTitle : styles.headerTitleRoot} numberOfLines={2} accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {right ? <View style={styles.headerRight}>{right}</View> : null}
      </View>
    </View>
  );
};

const ACTION_TONES = themed(() => ({
  primary: { bg: colors.primaryTint, fg: colors.primaryText, border: colors.primaryTint },
  solid: { bg: colors.primary, fg: colors.onPrimary, border: colors.primary },
  neutral: { bg: colors.surface, fg: colors.text, border: colors.border },
  warning: { bg: colors.warningTint, fg: colors.warning, border: colors.warningTint },
  danger: { bg: colors.dangerTint, fg: colors.danger, border: colors.dangerTint },
}));

// Small pill in a header or card corner: "+ New game", "Map", "2 alerts".
export const HeaderAction = ({ label, icon: Icon, onPress, tone = 'primary', accessibilityLabel, style }) => {
  const palette = ACTION_TONES[tone] || ACTION_TONES.primary;
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.action, { backgroundColor: palette.bg, borderColor: palette.border }, style]}
      hitSlop={6}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
    >
      {Icon ? <Icon size={15} color={palette.fg} strokeWidth={2.4} /> : null}
      {label ? <Text style={[styles.actionText, { color: palette.fg }]}>{label}</Text> : null}
    </TouchableOpacity>
  );
};

// Dark scrim so white text stays readable over any photo.
const Scrim = ({ strength = 0.7 }) => {
  const id = `scrim${useId().replace(/:/g, '')}`;
  return (
  <View style={StyleSheet.absoluteFill} pointerEvents="none">
    <Svg width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#000000" stopOpacity={0.28} />
          <Stop offset="0.4" stopColor="#000000" stopOpacity={0} />
          <Stop offset="0.55" stopColor="#000000" stopOpacity={0} />
          <Stop offset="1" stopColor="#000000" stopOpacity={strength} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  </View>
  );
};

// Photo header for detail screens: full-bleed photo, a white "‹ Back" pill,
// optional actions on the right and, optionally, a title over the photo.
export const HeroHeader = ({ image, icon = ImageIcon, label, title, subtitle, right, height = 240, onBack, badge, children }) => {
  const nav = useNav();
  const screenIndex = useScreenIndex();
  return (
    <View style={[styles.hero, { height }]}>
      <AppImage uri={image} icon={icon} style={styles.heroImage} label={label} />
      <Scrim strength={title ? 0.72 : 0.25} />
      <View style={styles.heroTop}>
        {screenIndex > 0 || onBack ? (
          <TouchableOpacity
            onPress={onBack || nav.goBack}
            style={styles.heroBack}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <ChevronLeft size={16} color={colors.text} strokeWidth={2.6} />
            <Text style={styles.heroBackText}>Back</Text>
          </TouchableOpacity>
        ) : (
          <View />
        )}
        <View style={styles.heroRight}>{right}</View>
      </View>
      {badge ? <View style={styles.heroBadge}>{badge}</View> : null}
      {title ? (
        <View style={styles.heroTitles}>
          <Text style={styles.heroTitle} numberOfLines={2} accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? <Text style={styles.heroSubtitle}>{subtitle}</Text> : null}
        </View>
      ) : null}
      {children}
    </View>
  );
};

// Round white button that sits on a photo (save, share, more).
export const HeroIconButton = ({ icon: Icon, label, onPress, color = colors.text }) => (
  <TouchableOpacity onPress={onPress} style={styles.heroIcon} hitSlop={6} accessibilityRole="button" accessibilityLabel={label}>
    <Icon size={18} color={color} strokeWidth={2.2} />
  </TouchableOpacity>
);

export const SectionHeading = ({ title, subtitle, actionLabel, onAction, icon: Icon, style }) => (
  <View style={[styles.sectionHeading, style]}>
    <View style={styles.flex}>
      <View style={styles.sectionTitleRow}>
        {Icon ? <Icon size={18} color={colors.primaryText} strokeWidth={2.4} /> : null}
        <Text style={[styles.sectionTitle, styles.flex]} accessibilityRole="header">
          {title}
        </Text>
      </View>
      {subtitle ? <Text style={type.caption}>{subtitle}</Text> : null}
    </View>
    {actionLabel ? (
      <TouchableOpacity
        onPress={onAction}
        hitSlop={12}
        style={styles.sectionActionButton}
        accessibilityRole="button"
        accessibilityLabel={`${actionLabel}: ${title}`}
      >
        <Text style={styles.sectionAction}>{actionLabel}</Text>
        <ChevronRight size={14} color={colors.primaryText} strokeWidth={2.6} />
      </TouchableOpacity>
    ) : null}
  </View>
);

export const Card = ({ children, style, onPress, accessibilityLabel }) => {
  if (onPress) {
    return (
      <TouchableOpacity
        style={[styles.card, style]}
        onPress={onPress}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
      >
        {children}
      </TouchableOpacity>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
};

export const Divider = ({ style }) => <View style={[styles.divider, style]} />;

const PILL_TONES = themed(() => ({
  neutral: { bg: colors.surfaceAlt, fg: colors.textSecondary },
  primary: { bg: colors.primaryTint, fg: colors.primaryText },
  success: { bg: colors.successTint, fg: colors.success },
  warning: { bg: colors.warningTint, fg: colors.warning },
  danger: { bg: colors.dangerTint, fg: colors.danger },
  info: { bg: colors.infoTint, fg: colors.info },
  // On photos: white tag with dark text.
  light: { bg: colors.white, fg: '#1E1A17' },
  solid: { bg: colors.primary, fg: colors.onPrimary },
}));

// The design's small uppercase tag: "ALERT", "FREE", "3 SPOTS LEFT", "OPEN".
export const StatusPill = ({ label, tone = 'neutral', icon: Icon, style }) => {
  const palette = PILL_TONES[tone] || PILL_TONES.neutral;
  return (
    <View style={[styles.pill, { backgroundColor: palette.bg }, style]}>
      {Icon ? <Icon size={11} color={palette.fg} strokeWidth={2.6} /> : null}
      <Text style={[styles.pillText, { color: palette.fg }]}>{String(label).toUpperCase()}</Text>
    </View>
  );
};

const NOTICE_TONES = themed(() => ({
  warning: { bg: colors.warningTint, fg: colors.warning },
  success: { bg: colors.successTint, fg: colors.success },
  info: { bg: colors.infoTint, fg: colors.info },
  primary: { bg: colors.primaryTint, fg: colors.primaryText },
  danger: { bg: colors.dangerTint, fg: colors.danger },
}));

// Tinted note box: the yellow "How to pay", the green privacy line, the
// safety reminders, and anything that only exists in local demo state.
export const DemoNotice = ({ title, text, tone = 'warning', style }) => {
  const palette = NOTICE_TONES[tone] || NOTICE_TONES.warning;
  return (
    <View style={[styles.notice, { backgroundColor: palette.bg }, style]} accessibilityRole="text">
      {title ? <Text style={[styles.noticeTitle, { color: palette.fg }]}>{title}</Text> : null}
      <Text style={[styles.noticeText, { color: title ? colors.text : palette.fg }]}>{text}</Text>
    </View>
  );
};

export const InfoRow = ({ icon: Icon, label, value, onPress }) => {
  const Wrapper = onPress ? TouchableOpacity : View;
  return (
    <Wrapper style={styles.infoRow} onPress={onPress} accessibilityRole={onPress ? 'button' : undefined}>
      {Icon ? (
        <View style={styles.infoIcon}>
          <Icon size={17} color={colors.primaryText} />
        </View>
      ) : null}
      <View style={styles.flex}>
        {label ? <Text style={type.caption}>{label}</Text> : null}
        <Text style={type.bodyStrong}>{value}</Text>
      </View>
    </Wrapper>
  );
};

// "Label ........ Value" rows with hairlines, as on every detail screen.
export const DetailRow = ({ label, value, tone, onPress, last }) => {
  const Wrapper = onPress ? TouchableOpacity : View;
  const valueColor = tone === 'primary' ? colors.primaryText : tone === 'success' ? colors.success : colors.text;
  return (
    <Wrapper
      style={[styles.detailRow, !last && styles.detailRowBorder]}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={onPress ? `${label}: ${value}` : undefined}
    >
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={[styles.detailValue, { color: valueColor }]} numberOfLines={2}>
        {value}
      </Text>
    </Wrapper>
  );
};

export const DetailList = ({ rows, style }) => {
  const visible = rows.filter(Boolean);
  return (
    <View style={[styles.detailList, style]}>
      {visible.map((row, index) => (
        <DetailRow key={row.label} {...row} last={index === visible.length - 1} />
      ))}
    </View>
  );
};

export const ProgressBar = ({ value, max, style }) => {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <View
      style={[styles.progress, style]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max, now: value }}
    >
      <View style={[styles.progressFill, { width: `${Math.round(ratio * 100)}%` }]} />
    </View>
  );
};

const styles = createStyles(() => ({
  flex: { flex: 1 },
  scrollContent: { paddingBottom: spacing.xxxl },
  scrollWithFab: { paddingBottom: 96 },
  fab: { position: 'absolute', right: spacing.lg, bottom: spacing.lg },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    backgroundColor: colors.background,
  },
  crumb: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: 28, marginLeft: -4, marginBottom: 2 },
  crumbText: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: colors.primaryText },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  headerTitle: { ...type.h1 },
  headerTitleRoot: { ...type.display },
  headerSubtitle: { ...type.body, fontSize: 13, lineHeight: 18, marginTop: 2 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  actionText: { fontSize: 13, lineHeight: 18, fontWeight: '700' },
  hero: { width: '100%', overflow: 'hidden', backgroundColor: colors.hero },
  heroImage: { ...StyleSheet.absoluteFillObject, borderRadius: 0 },
  heroTop: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroBack: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 34,
    paddingLeft: spacing.sm,
    paddingRight: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
  },
  heroBackText: { fontSize: 13, fontWeight: '700', color: '#1E1A17' },
  heroRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  heroIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBadge: { position: 'absolute', right: spacing.lg, bottom: spacing.md },
  heroTitles: { position: 'absolute', left: spacing.lg, right: spacing.lg, bottom: spacing.lg },
  heroTitle: { fontSize: 24, lineHeight: 30, fontWeight: '800', letterSpacing: -0.5, color: colors.white },
  heroSubtitle: { fontSize: 13, lineHeight: 18, fontWeight: '600', color: '#F3ECE6', marginTop: 2 },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    marginTop: spacing.xxl,
    marginBottom: spacing.md,
  },
  sectionTitle: { ...type.h2 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sectionActionButton: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 32, paddingLeft: spacing.md },
  sectionAction: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: colors.primaryText },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  divider: { height: 1, backgroundColor: colors.border },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  pillText: { fontSize: 10, lineHeight: 13, fontWeight: '800', letterSpacing: 0.5 },
  notice: { padding: spacing.md, borderRadius: radius.md, gap: 4 },
  noticeTitle: { fontSize: 13, lineHeight: 18, fontWeight: '800' },
  noticeText: { fontSize: 13, lineHeight: 19, fontWeight: '500' },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, minHeight: touchTarget },
  infoIcon: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailList: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
  },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, minHeight: 48, paddingVertical: spacing.md },
  detailRowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderStrong },
  detailLabel: { ...type.body, flexShrink: 0 },
  detailValue: { flex: 1, textAlign: 'right', fontSize: 14, lineHeight: 20, fontWeight: '700' },
  progress: { height: 6, borderRadius: 3, backgroundColor: colors.primaryTint, overflow: 'hidden' },
  progressFill: { height: 6, borderRadius: 3, backgroundColor: colors.primary },
}));
