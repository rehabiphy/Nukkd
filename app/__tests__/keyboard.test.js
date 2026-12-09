import React from 'react';
import { Keyboard, Platform, Text, View } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { KeyboardSpace, keyboardOverlap } from '../src/core/components/Keyboard';

// Fake the keyboard: capture what KeyboardSpace listens to.
let listeners;
beforeEach(() => {
  listeners = {};
  jest.spyOn(Keyboard, 'addListener').mockImplementation((name, fn) => {
    listeners[name] = fn;
    return { remove: () => delete listeners[name] };
  });
});
afterEach(() => jest.restoreAllMocks());

// The box sits 40 below the top of an 800-tall screen and ends 24 above its
// bottom (status bar above, navigation bar below), as in the app.
const mountAt = async ({ y = 40, height = 736 } = {}) => {
  let tree;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <KeyboardSpace>
        <Text>Message box</Text>
      </KeyboardSpace>,
    );
  });
  // Where the box is on screen.
  tree.root.findAllByType(View)[0].instance.measureInWindow = (callback) => callback(0, y, 360, height);
  return tree;
};

const padding = (tree) => {
  const box = tree.root.findAllByType(View)[0];
  const style = Object.assign({}, ...[box.props.style].flat(Infinity).filter(Boolean));
  return style.paddingBottom || 0;
};

// iOS announces the keyboard before it moves, Android after.
const EVENT = {
  show: Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
  hide: Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
};
const keyboard = async (name, screenY) => act(async () => listeners[EVENT[name]]({ endCoordinates: { screenY } }));

describe('keeping typing above the keyboard', () => {
  test('the overlap is how far the keyboard reaches over the box', () => {
    expect(keyboardOverlap(776, 476)).toBe(300);
    expect(keyboardOverlap(400, 476)).toBe(0);
    expect(keyboardOverlap(776, null)).toBe(0);
  });

  test('the box is lifted by exactly the part the keyboard covers, and drops back when it closes', async () => {
    const tree = await mountAt();
    expect(padding(tree)).toBe(0);
    // Keyboard top at 476: the box ends at 40 + 736 = 776, so 300 is covered.
    await keyboard('show', 476);
    expect(padding(tree)).toBe(300);
    // A taller keyboard (emoji panel) is followed.
    await keyboard('show', 426);
    expect(padding(tree)).toBe(350);
    await keyboard('hide', 800);
    expect(padding(tree)).toBe(0);
  });

  test('when the phone already shrinks the window for the keyboard, nothing is added', async () => {
    const tree = await mountAt({ height: 400 });
    await keyboard('show', 476);
    expect(padding(tree)).toBe(0);
  });
});

