import React, { createContext, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import { BackHandler } from 'react-native';
import { canGoBack, createInitialNavState, navReducer } from './navReducer';

// Actions and state live in separate contexts. Almost every screen calls
// useNav() to navigate, but very few need to re-render when the stack changes;
// keeping the actions object stable means a push does not re-render every
// mounted screen.
const NavActionsContext = createContext(null);
const NavStateContext = createContext(null);

export const NavigationProvider = ({ children }) => {
  const [state, dispatch] = useReducer(navReducer, undefined, createInitialNavState);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (canGoBack(stateRef.current)) {
        dispatch({ type: 'POP' });
        return true;
      }
      // Feed root: let Android close the app.
      return false;
    });
    return () => subscription.remove();
  }, []);

  const actions = useMemo(
    () => ({
      navigate: (name, params) => dispatch({ type: 'PUSH', name, params }),
      replace: (name, params) => dispatch({ type: 'REPLACE', name, params }),
      goBack: () => dispatch({ type: 'POP' }),
      popToRoot: () => dispatch({ type: 'POP_TO_ROOT' }),
      switchTab: (tab) => dispatch({ type: 'SWITCH_TAB', tab }),
      reset: () => dispatch({ type: 'RESET' }),
      // Read on demand (event handlers, tests); reading these does not
      // subscribe the caller to navigation changes. Use useNavState() for that.
      get state() {
        return stateRef.current;
      },
      get canGoBack() {
        return canGoBack(stateRef.current);
      },
    }),
    [],
  );

  return (
    <NavActionsContext.Provider value={actions}>
      <NavStateContext.Provider value={state}>{children}</NavStateContext.Provider>
    </NavActionsContext.Provider>
  );
};

export const useNav = () => {
  const ctx = useContext(NavActionsContext);
  if (!ctx) {
    throw new Error('useNav must be used inside NavigationProvider');
  }
  return ctx;
};

// Subscribes to navigation state: re-renders on every push, pop and tab switch.
export const useNavState = () => {
  const ctx = useContext(NavStateContext);
  if (!ctx) {
    throw new Error('useNavState must be used inside NavigationProvider');
  }
  return ctx;
};

// Where the current screen sits in its tab's stack (0 = tab root) and the
// route under it, which the header shows as its "‹ Parent" breadcrumb.
// Provided by RootNavigator; screens rendered outside it (tests, previews)
// count as roots.
export const ScreenContext = createContext({ index: 0, parent: null });
export const useScreenIndex = () => useContext(ScreenContext).index;
export const useScreenParent = () => useContext(ScreenContext).parent;

// Lets a screen intercept Android back for an in-screen step (for example a
// form preview). Later registrations win, so this runs before the stack pop.
// Hidden screens are rendered inside <Activity mode="hidden">, which unmounts
// their effects, so only the visible screen can intercept back.
export const useHardwareBack = (enabled, handler) => {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;
  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      handlerRef.current();
      return true;
    });
    return () => subscription.remove();
  }, [enabled]);
};
