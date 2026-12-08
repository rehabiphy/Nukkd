// Pure navigation state: one back stack per bottom tab, so switching tabs
// preserves where the user was. Kept free of React so it can be unit tested.

export const TABS = ['feed', 'play', 'events', 'shops', 'market', 'meet'];

export const HOME_TAB = 'feed';

export const TAB_ROOTS = {
  feed: 'Feed',
  play: 'Play',
  events: 'Events',
  shops: 'Shops',
  market: 'Market',
  meet: 'MeetLocals',
};

let entryCounter = 0;
const entry = (name, params = {}) => {
  entryCounter += 1;
  return { key: `${name}-${entryCounter}`, name, params };
};

export const createInitialNavState = () => ({
  tab: HOME_TAB,
  stacks: TABS.reduce((acc, tab) => ({ ...acc, [tab]: [entry(TAB_ROOTS[tab])] }), {}),
  visited: { [HOME_TAB]: true },
});

const withStack = (state, stack) => ({ ...state, stacks: { ...state.stacks, [state.tab]: stack } });

export const navReducer = (state, action) => {
  const stack = state.stacks[state.tab];
  switch (action.type) {
    case 'PUSH':
      return withStack(state, [...stack, entry(action.name, action.params)]);
    case 'REPLACE':
      return withStack(state, [...stack.slice(0, -1), entry(action.name, action.params)]);
    case 'POP': {
      if (stack.length > 1) {
        return withStack(state, stack.slice(0, -1));
      }
      // At the root of a secondary tab, Android back returns to the Feed.
      return state.tab === HOME_TAB ? state : { ...state, tab: HOME_TAB };
    }
    case 'POP_TO_ROOT':
      return stack.length > 1 ? withStack(state, stack.slice(0, 1)) : state;
    case 'SWITCH_TAB': {
      if (!TABS.includes(action.tab)) {
        return state;
      }
      if (action.tab === state.tab) {
        return stack.length > 1 ? withStack(state, stack.slice(0, 1)) : state;
      }
      return { ...state, tab: action.tab, visited: { ...state.visited, [action.tab]: true } };
    }
    case 'RESET':
      return createInitialNavState();
    default:
      return state;
  }
};

export const canGoBack = (state) => state.stacks[state.tab].length > 1 || state.tab !== HOME_TAB;

export const currentEntry = (state) => {
  const stack = state.stacks[state.tab];
  return stack[stack.length - 1];
};
