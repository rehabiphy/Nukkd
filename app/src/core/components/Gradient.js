import React, { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { colors } from '../theme';

// Diagonal brand gradient drawn with react-native-svg (no extra native
// dependency). Two soft circles add depth so large panels do not look flat.
export const GradientBackground = ({ from = colors.hero, to = colors.heroAlt, decor = true, style }) => {
  const id = useId().replace(/:/g, '');
  return (
    <View style={[StyleSheet.absoluteFill, style]} pointerEvents="none">
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={from} />
            <Stop offset="1" stopColor={to} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#g${id})`} />
        {decor ? (
          <>
            <Circle cx="92%" cy="8%" r="120" fill="#FFFFFF" fillOpacity={0.06} />
            <Circle cx="8%" cy="105%" r="90" fill="#FFFFFF" fillOpacity={0.05} />
          </>
        ) : null}
      </Svg>
    </View>
  );
};

// A panel with the gradient behind its children.
export const HeroPanel = ({ children, style, from, to, decor }) => (
  <View style={[styles.hero, style]}>
    <GradientBackground from={from} to={to} decor={decor} />
    {children}
  </View>
);

const styles = StyleSheet.create({
  hero: { overflow: 'hidden' },
});
