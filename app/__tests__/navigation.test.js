import { TABS, TAB_ROOTS, canGoBack, createInitialNavState, currentEntry, navReducer } from '../src/core/navigation/navReducer';
import { ROUTES, TAB_BAR_ROUTES } from '../src/core/navigation/routes';
import { TAB_ITEMS } from '../src/core/navigation/RootNavigator';
import { ROUTE_LABELS, routeLabel } from '../src/core/navigation/routeLabels';

const run = (actions, state = createInitialNavState()) => actions.reduce(navReducer, state);

describe('navigation reducer', () => {
  test('starts on the Feed with one root screen per tab', () => {
    const state = createInitialNavState();
    expect(state.tab).toBe('feed');
    TABS.forEach((tab) => expect(state.stacks[tab].map((e) => e.name)).toEqual([TAB_ROOTS[tab]]));
    expect(canGoBack(state)).toBe(false);
  });

  test('push and pop walk a stack', () => {
    const pushed = run([
      { type: 'SWITCH_TAB', tab: 'market' },
      { type: 'PUSH', name: 'ListingDetails', params: { listingId: 'l_1' } },
    ]);
    expect(currentEntry(pushed).name).toBe('ListingDetails');
    expect(currentEntry(pushed).params).toEqual({ listingId: 'l_1' });
    expect(canGoBack(pushed)).toBe(true);

    const popped = navReducer(pushed, { type: 'POP' });
    expect(currentEntry(popped).name).toBe('Market');
  });

  test('switching tabs preserves each tab stack', () => {
    const state = run([
      { type: 'PUSH', name: 'Notifications' },
      { type: 'SWITCH_TAB', tab: 'shops' },
      { type: 'PUSH', name: 'ShopDetails', params: { shopId: 's_1' } },
      { type: 'SWITCH_TAB', tab: 'feed' },
    ]);
    expect(currentEntry(state).name).toBe('Notifications');
    expect(state.stacks.shops.map((e) => e.name)).toEqual(['Shops', 'ShopDetails']);
    expect(state.visited).toEqual({ feed: true, shops: true });
  });

  test('re-selecting the active tab pops to its root', () => {
    const state = run([
      { type: 'PUSH', name: 'Profile' },
      { type: 'PUSH', name: 'Settings' },
      { type: 'SWITCH_TAB', tab: 'feed' },
    ]);
    expect(state.stacks.feed).toHaveLength(1);
  });

  test('Android back on a secondary tab root returns to the Feed, then exits', () => {
    const onPlay = run([{ type: 'SWITCH_TAB', tab: 'play' }]);
    expect(canGoBack(onPlay)).toBe(true);
    const feed = navReducer(onPlay, { type: 'POP' });
    expect(feed.tab).toBe('feed');
    expect(canGoBack(feed)).toBe(false);
    expect(navReducer(feed, { type: 'POP' })).toBe(feed);
  });

  test('replace swaps the top screen', () => {
    const state = run([
      { type: 'SWITCH_TAB', tab: 'market' },
      { type: 'PUSH', name: 'ListingForm' },
      { type: 'REPLACE', name: 'ListingDetails', params: { listingId: 'x' } },
    ]);
    expect(state.stacks.market.map((e) => e.name)).toEqual(['Market', 'ListingDetails']);
  });

  test('unknown tabs are ignored', () => {
    const state = createInitialNavState();
    expect(navReducer(state, { type: 'SWITCH_TAB', tab: 'services' })).toBe(state);
    expect(navReducer(state, { type: 'SWITCH_TAB', tab: 'home' })).toBe(state);
  });
});

describe('route registry', () => {
  test('bottom navigation has six tabs: Feed, Activities, Events, Shops, Market, Meet', () => {
    expect(TAB_ITEMS.map((t) => t.label)).toEqual(['Feed', 'Activities', 'Events', 'Shops', 'Market', 'Meet']);
    TAB_ITEMS.forEach((t) => expect(t.icon).toBeTruthy());
    expect(TAB_ITEMS.map((t) => t.id)).toEqual(TABS);
  });

  test('the tab bar only lists routes that exist', () => {
    TAB_BAR_ROUTES.forEach((name) => expect(ROUTES[name]).toBeDefined());
    Object.values(TAB_ROOTS).forEach((name) => expect(TAB_BAR_ROUTES.has(name)).toBe(true));
  });

  test('every tab root and every route resolves to a component', () => {
    Object.values(TAB_ROOTS).forEach((name) => expect(ROUTES[name]).toBeDefined());
    Object.entries(ROUTES).forEach(([name, component]) => {
      expect({ name, type: typeof component }).toEqual({ name, type: 'function' });
    });
  });

  test('breadcrumb labels only name routes that exist', () => {
    Object.keys(ROUTE_LABELS).forEach((name) => expect(ROUTES[name]).toBeDefined());
    expect(routeLabel('Market')).toBe('Market');
    expect(routeLabel('NoSuchRoute')).toBe('Back');
  });

  test('the old Home, Explore, Community, BuySell and Activities routes are gone', () => {
    ['Home', 'Explore', 'Community', 'BuySell', 'Activities'].forEach((name) => expect(ROUTES[name]).toBeUndefined());
  });

  test('no route belongs to a Services module', () => {
    expect(Object.keys(ROUTES).filter((name) => /service/i.test(name))).toEqual([]);
  });
});
