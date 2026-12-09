import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, StyleSheet, View } from 'react-native';

const SHOW = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
const HIDE = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

// How far the keyboard (top edge at `keyboardTop`, in window coordinates)
// covers a box whose bottom edge is at `bottom`.
export const keyboardOverlap = (bottom, keyboardTop) =>
  keyboardTop == null ? 0 : Math.max(0, Math.round(bottom - keyboardTop));

// Keeps its children above the keyboard by padding its bottom by exactly the
// part the keyboard covers. It measures where it really is on screen, so it
// works under the status bar, inside the navigator and in edge-to-edge
// Android (where the window is no longer resized for the keyboard). On phones
// that still resize the window, the box ends above the keyboard and no
// padding is added.
export const KeyboardSpace = ({ style, children }) => {
  const ref = useRef(null);
  const keyboardTop = useRef(null);
  const [space, setSpace] = useState(0);

  const measure = useCallback(() => {
    const node = ref.current;
    if (keyboardTop.current == null || typeof node?.measureInWindow !== 'function') {
      setSpace(0);
      return;
    }
    node.measureInWindow((x, y, width, height) => {
      setSpace(keyboardOverlap(y + height, keyboardTop.current));
    });
  }, []);

  useEffect(() => {
    const show = Keyboard.addListener(SHOW, (event) => {
      keyboardTop.current = event?.endCoordinates?.screenY ?? null;
      measure();
    });
    const hide = Keyboard.addListener(HIDE, () => {
      keyboardTop.current = null;
      setSpace(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [measure]);

  return (
    <View ref={ref} style={[styles.flex, style, space > 0 && { paddingBottom: space }]} onLayout={measure}>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({ flex: { flex: 1 } });
