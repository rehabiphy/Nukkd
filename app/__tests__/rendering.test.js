import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { ToastProvider } from '../src/core/components';
import { NavigationProvider, useNav } from '../src/core/navigation/NavigationContext';
import { RootNavigator } from '../src/core/navigation/RootNavigator';
import { ROUTES } from '../src/core/navigation/routes';
import { resetStore, setState, useAppState } from '../src/data/store';

jest.useFakeTimers();

// A screen that counts its renders and subscribes to the store, like every
// real browse screen does.
const renders = { Probe: 0 };
const Probe = () => {
  useAppState();
  renders.Probe += 1;
  return null;
};

let nav;
const NavProbe = () => {
  nav = useNav();
  return null;
};

beforeAll(() => {
  ROUTES.Probe = Probe;
});
afterAll(() => {
  delete ROUTES.Probe;
});

test('hidden screens do not re-render when the store changes', () => {
  resetStore();
  let tree;
  act(() => {
    tree = ReactTestRenderer.create(
      <ToastProvider>
        <NavigationProvider>
          <NavProbe />
          <RootNavigator />
        </NavigationProvider>
      </ToastProvider>,
    );
  });
  act(() => nav.navigate('Probe'));
  act(() => nav.navigate('Settings'));
  act(() => jest.advanceTimersByTime(1000));

  const before = renders.Probe;
  act(() => setState((state) => ({ ...state, touched: Date.now() })));
  act(() => jest.advanceTimersByTime(50));
  expect(renders.Probe).toBe(before);

  // Navigating back shows it again with fresh state.
  act(() => nav.goBack());
  act(() => jest.advanceTimersByTime(1000));
  expect(renders.Probe).toBeGreaterThan(before);
  act(() => tree.unmount());
});

test('navigating does not re-render screens that only use navigation actions', () => {
  let count = 0;
  const ActionsOnly = () => {
    useNav();
    count += 1;
    return null;
  };
  ROUTES.ActionsOnly = ActionsOnly;
  let tree;
  act(() => {
    tree = ReactTestRenderer.create(
      <ToastProvider>
        <NavigationProvider>
          <NavProbe />
          <RootNavigator />
        </NavigationProvider>
      </ToastProvider>,
    );
  });
  act(() => nav.navigate('ActionsOnly'));
  const before = count;
  act(() => nav.switchTab('play'));
  act(() => nav.switchTab('market'));
  act(() => jest.advanceTimersByTime(1000));
  expect(count).toBe(before);
  delete ROUTES.ActionsOnly;
  act(() => tree.unmount());
});
