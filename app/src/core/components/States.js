import React, { createContext, useContext, useEffect, useRef } from 'react';
import { Animated, Easing, Text, View } from 'react-native';
import { Inbox, WifiOff } from 'lucide-react-native';
import { colors, motion, radius, spacing, type, createStyles } from '../theme';
import { PrimaryButton, SecondaryButton } from './Buttons';

export const EmptyState = ({ icon: Icon = Inbox, title, message, actionLabel, onAction, compact }) => (
  <View style={[styles.state, compact && styles.stateCompact]}>
    <View style={styles.stateIcon}>
      <Icon size={28} color={colors.primaryLight} />
    </View>
    <Text style={[type.h3, styles.center]}>{title}</Text>
    {message ? <Text style={[type.body, styles.center]}>{message}</Text> : null}
    {actionLabel ? <PrimaryButton label={actionLabel} onPress={onAction} style={styles.stateAction} /> : null}
  </View>
);

export const ErrorState = ({ title = 'Could not load this right now', message, onRetry }) => (
  <View style={styles.state}>
    <View style={[styles.stateIcon, { backgroundColor: colors.dangerTint }]}>
      <WifiOff size={28} color={colors.danger} />
    </View>
    <Text style={[type.h3, styles.center]}>{title}</Text>
    <Text style={[type.body, styles.center]}>
      {message || 'Check your connection and try again.'}
    </Text>
    {onRetry ? <SecondaryButton label="Try again" onPress={onRetry} style={styles.stateAction} /> : null}
  </View>
);

// Every block in one LoadingState shares a single pulse, driven natively.
const PulseContext = createContext(null);

const SkeletonBlock = ({ style }) => {
  const pulse = useContext(PulseContext);
  return <Animated.View style={[styles.skeleton, pulse && { opacity: pulse }, style]} />;
};

const usePulse = () => {
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.45,
          duration: 650,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: 650,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return pulse;
};

export const LoadingState = ({ rows = 4, variant = 'list' }) => {
  const pulse = usePulse();
  return (
    <PulseContext.Provider value={pulse}>
      <View style={styles.loading} accessibilityRole="progressbar" accessibilityLabel="Loading">
        {variant === 'grid' ? (
          <View style={styles.skeletonGrid}>
            {Array.from({ length: rows }).map((_, index) => (
              <View key={index} style={styles.skeletonGridItem}>
                <SkeletonBlock style={styles.skeletonGridImage} />
                <SkeletonBlock style={styles.skeletonLine} />
                <SkeletonBlock style={[styles.skeletonLine, styles.skeletonShort]} />
              </View>
            ))}
          </View>
        ) : (
          Array.from({ length: rows }).map((_, index) => (
            <View key={index} style={styles.skeletonCard}>
              <SkeletonBlock style={styles.skeletonThumb} />
              <View style={styles.skeletonLines}>
                <SkeletonBlock style={styles.skeletonLine} />
                <SkeletonBlock style={[styles.skeletonLine, styles.skeletonShort]} />
                <SkeletonBlock style={[styles.skeletonLine, styles.skeletonTiny]} />
              </View>
            </View>
          ))
        )}
      </View>
    </PulseContext.Provider>
  );
};

// Fades freshly loaded content in, so it does not pop over the skeleton.
const FadeIn = ({ children }) => {
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(opacity, {
      toValue: 1,
      duration: motion.normal,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [opacity]);
  return <Animated.View style={{ opacity }}>{children}</Animated.View>;
};

// Wraps data-driven content with the shared loading and error states.
// `remote` comes from useRemote (core/hooks.js). Without it the content
// shows straight away.
export const Loadable = ({ remote, children, variant, rows }) => {
  if (remote?.status === 'loading') {
    return <LoadingState variant={variant} rows={rows} />;
  }
  if (remote?.status === 'error') {
    return <ErrorState message={remote.error?.message} onRetry={remote.retry} />;
  }
  return <FadeIn>{children}</FadeIn>;
};

// For a detail screen whose item is not in the cache: a skeleton while it
// loads, the reason with a retry if loading failed, otherwise `children`
// (the "no longer available" state, e.g. after a 404).
export const NotFoundGate = ({ remote, children, rows = 3 }) => {
  if (remote?.status === 'loading') {
    return <LoadingState rows={rows} />;
  }
  if (remote?.status === 'error' && remote.error?.status !== 404) {
    return <ErrorState message={remote.error?.message} onRetry={remote.retry} />;
  }
  return children;
};

const styles = createStyles(() => ({
  center: { textAlign: 'center' },
  state: {
    alignItems: 'center',
    paddingHorizontal: spacing.xxxl,
    paddingVertical: 48,
    gap: spacing.sm,
  },
  stateCompact: { paddingVertical: spacing.xxl },
  stateIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  stateAction: { marginTop: spacing.md, alignSelf: 'center', minWidth: 160 },
  loading: { padding: spacing.lg, gap: spacing.md },
  skeleton: { backgroundColor: colors.skeleton, borderRadius: radius.sm },
  skeletonCard: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  skeletonThumb: { width: 76, height: 76, borderRadius: radius.md },
  skeletonLines: { flex: 1, gap: spacing.sm },
  skeletonLine: { height: 14, width: '90%' },
  skeletonShort: { width: '60%' },
  skeletonTiny: { width: '35%', height: 12 },
  skeletonGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  skeletonGridItem: { width: '47.5%', gap: spacing.sm },
  skeletonGridImage: { height: 120, borderRadius: radius.md },
}));
