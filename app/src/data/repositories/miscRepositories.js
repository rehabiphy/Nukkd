import { api } from '../../api/apiClient';
import { matchesQuery } from '../../core/utils/format';
import { inNearbyArea, withEntities, withPeople } from '../cache';
import { getState, setState } from '../store';
import { activitiesRepository } from './activitiesRepository';
import { communityRepository } from './communityRepository';
import { connectionsRepository } from './connectionsRepository';
import { listingsRepository } from './listingsRepository';

// ---- Notifications ---------------------------------------------------------

const setUnread = (s, key, value) => ({ ...s, unread: { ...s.unread, [key]: Math.max(0, value) } });

export const notificationsRepository = {
  list: (state) => [...state.notifications].sort((a, b) => b.createdAt - a.createdAt),
  unreadCount: (state) => state.unread.notifications,

  load: async () => {
    const { items, unreadCount } = await api.get('/notifications', { limit: 50 });
    setState((s) => setUnread({ ...s, notifications: items }, 'notifications', unreadCount));
    return items;
  },

  loadUnreadCount: async () => {
    const { unreadCount } = await api.get('/notifications/unread-count');
    setState((s) => setUnread(s, 'notifications', unreadCount));
    return unreadCount;
  },

  // Quiet: opening a notification should never fail loudly.
  markRead: async (id) => {
    const target = getState().notifications.find((n) => n.id === id);
    if (!target || target.read) {
      return;
    }
    setState((s) =>
      setUnread(
        { ...s, notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) },
        'notifications',
        s.unread.notifications - 1,
      ),
    );
    try {
      await api.patch(`/notifications/${id}/read`);
    } catch (error) {
      // Left for the next refresh.
    }
  },

  markAllRead: async () => {
    await api.post('/notifications/read-all');
    setState((s) => setUnread({ ...s, notifications: s.notifications.map((n) => ({ ...n, read: true })) }, 'notifications', 0));
  },

  prefs: (state) => state.notificationPrefs,

  loadPrefs: async () => {
    const prefs = await api.get('/notifications/preferences');
    setState((s) => ({ ...s, notificationPrefs: { ...s.notificationPrefs, ...prefs } }));
    return prefs;
  },

  // Flips the switch at once; undone if the server refuses.
  setPref: async (key, value) => {
    const previous = getState().notificationPrefs[key];
    setState((s) => ({ ...s, notificationPrefs: { ...s.notificationPrefs, [key]: value } }));
    try {
      const prefs = await api.put('/notifications/preferences', { [key]: value });
      setState((s) => ({ ...s, notificationPrefs: { ...s.notificationPrefs, ...prefs } }));
    } catch (error) {
      setState((s) => ({ ...s, notificationPrefs: { ...s.notificationPrefs, [key]: previous } }));
      throw error;
    }
  },
};

// ---- Saved -----------------------------------------------------------------

export const SAVED_KINDS = ['listing', 'shop', 'post', 'activity', 'profile'];

const RESOLVERS = {
  listing: (state, id) => listingsRepository.getById(state, id),
  shop: (state, id) => state.shops.find((s) => s.id === id) || null,
  post: (state, id) => communityRepository.getPost(state, id),
  activity: (state, id) => activitiesRepository.getById(state, id),
  profile: (state, id) => state.users.find((u) => u.id === id) || null,
};

const CACHE_KEYS = { listing: 'listings', shop: 'shops', post: 'posts', activity: 'activities' };

const savedEntry = (state, kind, targetId, createdAt = Date.now()) => ({
  id: `sv_${kind}_${targetId}`,
  userId: state.currentUserId,
  kind,
  targetId,
  createdAt,
});

const withSaved = (state, kind, targetId, saved) => {
  const rest = state.saved.filter((item) => !(item.kind === kind && item.targetId === targetId));
  return { ...state, saved: saved ? [savedEntry(state, kind, targetId), ...rest] : rest };
};

export const savedRepository = {
  isSaved: (state, kind, targetId) => state.saved.some((item) => item.kind === kind && item.targetId === targetId),

  // Saves or unsaves at once; undone if the server refuses. Resolves to
  // true when the item is saved afterwards.
  toggle: async (kind, targetId) => {
    const wasSaved = savedRepository.isSaved(getState(), kind, targetId);
    setState((s) => withSaved(s, kind, targetId, !wasSaved));
    try {
      if (wasSaved) {
        await api.delete(`/saved/${kind}/${targetId}`);
      } else {
        await api.post('/saved', { kind, targetId });
      }
      return !wasSaved;
    } catch (error) {
      setState((s) => withSaved(s, kind, targetId, wasSaved));
      throw error;
    }
  },

  // Saved entities of one kind, most recently saved first. Deleted targets are skipped.
  list: (state, kind) =>
    state.saved
      .filter((item) => item.kind === kind)
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((item) => RESOLVERS[kind](state, item.targetId))
      .filter(Boolean)
      .filter((entity) => !state.blockedUserIds.includes(entity.sellerId || entity.ownerId || entity.authorId || entity.organiserId || entity.id)),

  count: (state, kind) => savedRepository.list(state, kind).length,

  load: async (kind) => {
    const { items } = await api.get('/saved', { kind });
    const now = Date.now();
    setState((s) => {
      const next = kind === 'profile' ? withPeople(s, items) : withEntities(s, CACHE_KEYS[kind], items);
      // Server order is most recent first.
      const entries = items.map((item, index) => savedEntry(next, kind, String(item.id), now - index));
      return { ...next, saved: [...next.saved.filter((item) => item.kind !== kind), ...entries] };
    });
    return items;
  },

  loadAll: () => Promise.all(SAVED_KINDS.map((kind) => savedRepository.load(kind))),
};

// ---- Reports and blocking --------------------------------------------------

export const moderationRepository = {
  // Resolves to the server's confirmation message.
  report: async ({ targetType, targetId, reason, details = '' }) => {
    const result = await api.post('/reports', { targetType, targetId, reason, details: details.trim() });
    return result.message;
  },

  isBlocked: (state, userId) => state.blockedUserIds.includes(userId),
  blockedUsers: (state) => state.blockedUserIds.map((id) => state.users.find((u) => u.id === id)).filter(Boolean),

  loadBlocked: async () => {
    const { items } = await api.get('/users/me/blocked');
    setState((s) => ({ ...withPeople(s, items), blockedUserIds: items.map((u) => String(u.id)) }));
    return items;
  },

  // Blocking also drops any connection or pending request with that person.
  blockUser: async (userId) => {
    await api.post(`/users/${userId}/block`);
    setState((s) =>
      s.blockedUserIds.includes(userId)
        ? s
        : {
            ...s,
            blockedUserIds: [...s.blockedUserIds, userId],
            connections: s.connections.filter((c) => c.fromUserId !== userId && c.toUserId !== userId),
            saved: s.saved.filter((item) => !(item.kind === 'profile' && item.targetId === userId)),
          },
    );
  },

  unblockUser: async (userId) => {
    await api.delete(`/users/${userId}/block`);
    setState((s) => ({ ...s, blockedUserIds: s.blockedUserIds.filter((id) => id !== userId) }));
  },
};

// ---- Search ----------------------------------------------------------------

export const SEARCH_MODULES = [
  { id: 'all', label: 'All' },
  { id: 'community', label: 'Feed' },
  { id: 'activities', label: 'Activities' },
  { id: 'shops', label: 'Shops' },
  { id: 'buysell', label: 'Reuse' },
  { id: 'meetlocals', label: 'People' },
];

const MAX_RECENT = 6;
const GROUPS = ['buysell', 'shops', 'community', 'activities', 'meetlocals'];
const GROUP_CACHE = { buysell: 'listings', shops: 'shops', community: 'posts', activities: 'activities' };
const searchKey = (query, module) => `${module}|${query.trim().toLowerCase()}`;

const emptyResults = () => ({ buysell: [], shops: [], community: [], activities: [], meetlocals: [], total: 0 });

// What is already on this device, shown while the server answers.
const localSearch = (state, q, wants) => {
  const results = {
    buysell: wants('buysell') ? listingsRepository.query(state, { query: q }) : [],
    shops: wants('shops')
      ? state.shops.filter(
          (s) =>
            !state.blockedUserIds.includes(s.ownerId) &&
            inNearbyArea(state, s) &&
            (matchesQuery(q, s.name, s.description) || state.shopProducts.some((p) => p.shopId === s.id && matchesQuery(q, p.name))),
        )
      : [],
    community: wants('community') ? communityRepository.feed(state, { query: q }) : [],
    activities: wants('activities') ? activitiesRepository.query(state, { query: q }) : [],
    meetlocals: wants('meetlocals') ? connectionsRepository.discover(state, { query: q }) : [],
  };
  return { ...results, total: GROUPS.reduce((sum, group) => sum + results[group].length, 0) };
};

export const searchRepository = {
  search: (state, { query, module = 'all' } = {}) => {
    const q = (query || '').trim();
    const wants = (id) => module === 'all' || module === id;
    if (!q) {
      return emptyResults();
    }
    const ids = state.searchResults[searchKey(q, module)];
    if (!ids) {
      return localSearch(state, q, wants);
    }
    const resolve = {
      buysell: (id) => listingsRepository.getById(state, id),
      shops: (id) => state.shops.find((s) => s.id === id),
      community: (id) => communityRepository.getPost(state, id),
      activities: (id) => activitiesRepository.getById(state, id),
      meetlocals: (id) => state.users.find((u) => u.id === id),
    };
    const results = Object.fromEntries(GROUPS.map((group) => [group, (ids[group] || []).map(resolve[group]).filter(Boolean)]));
    return { ...results, total: GROUPS.reduce((sum, group) => sum + results[group].length, 0) };
  },

  load: async ({ query, module = 'all' } = {}) => {
    const q = (query || '').trim();
    if (!q) {
      return emptyResults();
    }
    const data = await api.get('/search', { q, module, localityId: getState().selectedLocalityId || undefined });
    setState((s) => {
      let next = withPeople(s, data.meetlocals);
      Object.entries(GROUP_CACHE).forEach(([group, key]) => {
        next = withEntities(next, key, data[group]);
      });
      const ids = Object.fromEntries(GROUPS.map((group) => [group, (data[group] || []).map((item) => String(item.id))]));
      return { ...next, searchResults: { ...next.searchResults, [searchKey(q, module)]: ids } };
    });
    return data;
  },

  suggestions: (state, query) => {
    const q = (query || '').trim().toLowerCase();
    if (q.length < 2) {
      return [];
    }
    if (state.suggestions[q]) {
      return state.suggestions[q];
    }
    const pool = [
      ...state.listings.filter((l) => l.status === 'active').map((l) => l.title),
      ...state.shops.map((s) => s.name),
      ...state.activities.filter((a) => a.visibility === 'public').map((a) => a.title),
      ...state.groups.map((g) => g.name),
    ];
    return [...new Set(pool.filter((title) => title.toLowerCase().includes(q)))].slice(0, 5);
  },

  loadSuggestions: async (query) => {
    const q = (query || '').trim().toLowerCase();
    if (q.length < 2) {
      return [];
    }
    const { items } = await api.get('/search/suggestions', { q });
    setState((s) => ({ ...s, suggestions: { ...s.suggestions, [q]: items } }));
    return items;
  },

  recent: (state) => state.recentSearches,

  loadRecent: async () => {
    const { items } = await api.get('/search/recent');
    setState((s) => ({ ...s, recentSearches: items }));
    return items;
  },

  // The server records searches itself; this keeps the list current here.
  addRecent: (query) => {
    const q = (query || '').trim();
    if (!q) {
      return;
    }
    setState((s) => ({
      ...s,
      recentSearches: [q, ...s.recentSearches.filter((item) => item.toLowerCase() !== q.toLowerCase())].slice(0, MAX_RECENT),
    }));
  },

  clearRecent: async () => {
    const previous = getState().recentSearches;
    setState((s) => ({ ...s, recentSearches: [] }));
    if (!getState().currentUserId) {
      return;
    }
    try {
      await api.delete('/search/recent');
    } catch (error) {
      setState((s) => ({ ...s, recentSearches: previous }));
      throw error;
    }
  },
};
