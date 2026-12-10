import React, { Activity, memo, useCallback, useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CalendarDays, Handshake, Newspaper, ShoppingBag, Store, Volleyball } from 'lucide-react-native';
import { colors, motion, radius, spacing, createStyles } from '../theme';
import { ScreenContext, useNav, useNavState } from './NavigationContext';
import { TABS, currentEntry } from './navReducer';
import { ROUTES, TAB_BAR_ROUTES } from './routes';

// The tab bar: six sections, each an icon over a short label. The active
// tab's icon sits on a light navy pill. Creating things happens from each tab's own
// header action.
export const TAB_ITEMS = [
  { id: 'feed', label: 'Feed', icon: Newspaper },
  { id: 'play', label: 'Activities', icon: Volleyball },
  { id: 'events', label: 'Events', icon: CalendarDays },
  { id: 'shops', label: 'Shops', icon: Store },
  { id: 'market', label: 'Reuse', icon: ShoppingBag },
  { id: 'meet', label: 'Meet', icon: Handshake },
];

const TabButton = memo(({ tab, active, onPress }) => {
  const Icon = tab.icon;
  return (
    <TouchableOpacity
      style={styles.tab}
      onPress={() => onPress(tab.id)}
      activeOpacity={0.7}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={tab.label}
    >
      <View style={[styles.tabPill, active && styles.tabPillActive]}>
        <Icon size={20} color={active ? colors.primaryText : colors.textMuted} strokeWidth={active ? 2.4 : 2} />
      </View>
      <Text style={[styles.tabLabel, active && styles.tabLabelActive]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
        {tab.label}
      </Text>
    </TouchableOpacity>
  );
});

const BottomTabBar = ({ activeTab }) => {
  const nav = useNav();
  const onTabPress = useCallback((id) => nav.switchTab(id), [nav]);
  return (
    <View style={styles.tabBar} accessibilityRole="tablist">
      {TAB_ITEMS.map((tab) => (
        <TabButton key={tab.id} tab={tab} active={activeTab === tab.id} onPress={onTabPress} />
      ))}
    </View>
  );
};

// One mounted screen. Hidden screens stay mounted (so scroll position and form
// input survive) but sit inside <Activity mode="hidden">: React stops their
// store subscriptions and effects, and defers any re-render until they are
// shown again. Without this, one tap re-rendered every screen in every tab.
const ScreenSlot = memo(({ entry, index, parent, visible }) => {
  const ScreenComponent = ROUTES[entry.name];
  const opacity = useRef(new Animated.Value(visible ? 0 : 1)).current;
  const offset = useRef(new Animated.Value(0)).current;
  const shownBefore = useRef(false);
  const screenContext = useMemo(() => ({ index, parent }), [index, parent]);
  // A stable element lets React skip re-rendering the whole screen when only
  // its visibility changes.
  const screen = useMemo(
    () => (ScreenComponent ? <ScreenComponent route={entry.params || {}} /> : null),
    [ScreenComponent, entry.params],
  );

  useEffect(() => {
    if (!visible) {
      return;
    }
    // A newly pushed screen slides in from the right; a screen being returned
    // to (back, or a tab switch) fades in. Both run on the native thread.
    const pushed = !shownBefore.current && index > 0;
    shownBefore.current = true;
    opacity.setValue(pushed ? 0 : 0.35);
    offset.setValue(pushed ? motion.pushOffset : 0);
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: pushed ? motion.normal : motion.fast,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(offset, {
        toValue: 0,
        duration: motion.normal,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [visible, index, opacity, offset]);

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, { opacity, transform: [{ translateX: offset }] }, !visible && styles.hidden]}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
      accessibilityElementsHidden={!visible}
    >
      <Activity mode={visible ? 'visible' : 'hidden'}>
        <ScreenContext.Provider value={screenContext}>{screen}</ScreenContext.Provider>
      </Activity>
    </Animated.View>
  );
});

export const RootNavigator = () => {
  const state = useNavState();
  const showTabBar = TAB_BAR_ROUTES.has(currentEntry(state).name);

  return (
    <View style={styles.root}>
      <View style={styles.screens}>
        {TABS.filter((tab) => state.visited[tab]).map((tab) =>
          state.stacks[tab].map((entry, index) => (
            <ScreenSlot
              key={entry.key}
              entry={entry}
              index={index}
              parent={index > 0 ? state.stacks[tab][index - 1].name : null}
              visible={tab === state.tab && index === state.stacks[tab].length - 1}
            />
          )),
        )}
      </View>
      {showTabBar ? <BottomTabBar activeTab={state.tab} /> : null}
    </View>
  );
};

const styles = createStyles(() => ({
  root: { flex: 1, backgroundColor: colors.background },
  screens: { flex: 1 },
  hidden: { display: 'none' },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderStrong,
    paddingHorizontal: spacing.xs,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  tab: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabPill: { width: 52, height: 30, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  tabPillActive: { backgroundColor: colors.primaryTint },
  tabLabel: { fontSize: 11, lineHeight: 14, fontWeight: '600', color: colors.textMuted },
  tabLabelActive: { color: colors.primaryText, fontWeight: '800' },
}));
