import { StyleSheet } from 'react-native';
import { colors, darkColors, darkModuleColors, lightColors, lightModuleColors, moduleColors } from './colors';
import { rebuildShadow } from './shapes';
import { rebuildType } from './typography';

// Theme engine.
//
// Styles in this app are module-level objects, which is fast but means their
// colours are fixed when the file is first imported. createStyles() and
// themed() keep the factory that built each object; applyTheme() swaps the
// palette, re-runs every factory and writes the results back into the same
// objects. The navigator then remounts the screens so they render with the new
// values. Switching theme is rare, so a remount is a fair price for styles that
// cost nothing at render time.

const registry = [];
let currentScheme = 'light';

// Any object whose values depend on the palette (tone maps, option lists).
export const themed = (factory) => {
  const target = factory();
  registry.push({ factory, target });
  return target;
};

// Drop-in replacement for StyleSheet.create that follows the theme.
export const createStyles = (factory) => themed(() => StyleSheet.create(factory()));

export const getScheme = () => currentScheme;

// Returns true if anything changed.
export const applyTheme = (scheme) => {
  const next = scheme === 'dark' ? 'dark' : 'light';
  if (next === currentScheme) {
    return false;
  }
  currentScheme = next;
  Object.assign(colors, next === 'dark' ? darkColors : lightColors);
  const modules = next === 'dark' ? darkModuleColors : lightModuleColors;
  Object.keys(modules).forEach((id) => Object.assign(moduleColors[id], modules[id]));
  // Order matters: styles spread `type` and `shadow`, so rebuild those first.
  rebuildType();
  rebuildShadow();
  registry.forEach(({ factory, target }) => Object.assign(target, factory()));
  return true;
};
