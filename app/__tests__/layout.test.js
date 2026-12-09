import fs from 'fs';
import path from 'path';
import React from 'react';
import { StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { HeroHeader, MapPreview } from '../src/core/components';
import { NavigationProvider } from '../src/core/navigation/NavigationContext';

const sourceFiles = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? sourceFiles(full) : entry.name.endsWith('.js') ? [full] : [];
  });

const render = (element) => {
  let tree;
  act(() => {
    tree = ReactTestRenderer.create(<NavigationProvider>{element}</NavigationProvider>);
  });
  return tree;
};

describe('layout', () => {
  // React Native 0.86 removed StyleSheet.absoluteFillObject: spreading it adds
  // nothing, so a "fill the parent" layer silently shrinks to its content.
  test('no code spreads the removed StyleSheet.absoluteFillObject', () => {
    const offenders = sourceFiles(path.join(__dirname, '../src')).filter((file) =>
      fs.readFileSync(file, 'utf8').includes('absoluteFillObject'),
    );
    expect(offenders).toEqual([]);
  });

  test('the detail header photo fills the whole header', () => {
    const tree = render(<HeroHeader image="https://example.com/cover.jpg" label="Cricket cover photo" />);
    const photo = tree.root.find((node) => node.props.accessibilityLabel === 'Cricket cover photo' && node.props.style);
    expect(StyleSheet.flatten(photo.props.style)).toMatchObject({ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 });
    act(() => tree.unmount());
  });

  test('the map pin sits over the map', () => {
    const tree = render(<MapPreview label="Shivaji Park" />);
    const map = tree.root.find((node) => node.props.accessibilityLabel === 'Map: Shivaji Park');
    const pinLayer = map.findAll((node) => node.props.pointerEvents === 'none' && node.props.style)[0];
    expect(StyleSheet.flatten(pinLayer.props.style)).toMatchObject({ position: 'absolute', top: 0, bottom: 0 });
    act(() => tree.unmount());
  });
});
