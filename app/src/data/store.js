import { useSyncExternalStore } from 'react';
import { DEFAULT_NOTIFICATION_PREFS, PILOT_LOCALITIES } from './catalog';

// Client-side cache of what the API returned. Repositories fill it from the
// server and update it after each change; screens read it through repository
// selectors. Nothing is persisted: it is refilled from the API on start.

// No area until the account (or the person) picks one: the app never assumes
// a neighbourhood the user is not in.
export const DEFAULT_LOCALITY_ID = null;

export const createEmptyState = () => ({
  currentUserId: null,
  selectedLocalityId: DEFAULT_LOCALITY_ID,
  // The localities browse lists cover (the selected one and those within
  // 15 km), from the last Feed, Groups, Activities, Shops or Reuse load.
  // null until the server has said. See inNearbyArea in cache.js.
  nearbyLocalityIds: null,
  localities: PILOT_LOCALITIES,
  users: [],
  listings: [],
  shops: [],
  shopProducts: [],
  reviews: [],
  // { [userId]: { average, count } } from GET /users/:id
  reputations: {},
  posts: [],
  comments: [],
  groups: [],
  groupMembers: [],
  activities: [],
  // { [activityId]: userId[] } from GET /activities/:id/participants
  participants: {},
  // { hosting: id[], attending: id[] } from GET /activities/mine
  myActivities: { hosting: [], attending: [] },
  // Rows built from the connection status the server reports for each person.
  connections: [],
  // Refer & Grow from GET /referrals/me: code, link, stats, badges, referrals.
  referrals: null,
  // { [`${month}|${scope}`]: leaderboard } from GET /referrals/leaderboard
  leaderboards: {},
  // People ids from the last GET /connections/discover, in server order.
  discoverIds: [],
  conversations: [],
  messages: [],
  notifications: [],
  unread: { messages: 0, notifications: 0 },
  saved: [],
  blockedUserIds: [],
  hiddenProfileIds: [],
  recentSearches: [],
  // { [`${module}|${q}`]: results } from GET /search
  searchResults: {},
  suggestions: {},
  notificationPrefs: { ...DEFAULT_NOTIFICATION_PREFS },
});

let state = createEmptyState();
const listeners = new Set();
let idCounter = 0;

export const getState = () => state;

export const setState = (updater) => {
  const next = typeof updater === 'function' ? updater(state) : updater;
  if (next !== state) {
    state = next;
    listeners.forEach((listener) => listener());
  }
};

export const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// Clears the cache (sign-out). Tests pass a fixture to start from.
export const resetStore = (seed = createEmptyState()) => {
  idCounter = 0;
  setState(seed);
};

// Temporary ids for optimistic items before the server answers.
export const makeId = (prefix) => {
  idCounter += 1;
  return `${prefix}_tmp_${idCounter}`;
};

// Screens re-render on any cache change. That is fine at this scale.
export const useAppState = () => useSyncExternalStore(subscribe, getState, getState);
