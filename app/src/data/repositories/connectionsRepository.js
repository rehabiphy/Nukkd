import { api } from '../../api/apiClient';
import { matchesQuery } from '../../core/utils/format';
import { withConnectionStatus, withPeople } from '../cache';
import { getState, setState } from '../store';

const between = (state, userId) =>
  state.connections.find(
    (c) =>
      c.status !== 'declined' &&
      ((c.fromUserId === state.currentUserId && c.toUserId === userId) ||
        (c.toUserId === state.currentUserId && c.fromUserId === userId)),
  ) || null;

const sharedInterests = (state, userId) => {
  const me = state.users.find((u) => u.id === state.currentUserId);
  const other = state.users.find((u) => u.id === userId);
  if (!other) {
    return [];
  }
  if (!me) {
    return other.sharedInterests || [];
  }
  return (other.interests || []).filter((interest) => (me.interests || []).includes(interest));
};

// 'none' | 'outgoing' | 'incoming' | 'connected'
const statusWith = (state, userId) => {
  const connection = between(state, userId);
  if (!connection) {
    return 'none';
  }
  if (connection.status === 'accepted') {
    return 'connected';
  }
  return connection.fromUserId === state.currentUserId ? 'outgoing' : 'incoming';
};

// Every change answers { userId, connectionStatus }.
const applyStatus = (result) => {
  setState((s) => withConnectionStatus(s, String(result.userId), result.connectionStatus));
  return result.connectionStatus;
};

export const connectionsRepository = {
  sharedInterests,
  statusWith,

  // People the server suggested (consent-based: only those who chose to be
  // found), narrowed on this device as filters change.
  discover: (state, filters = {}) => {
    const { interestIds = [], query } = filters;
    const ids = new Set(state.discoverIds);
    return state.users
      .filter((u) => ids.has(u.id) && u.id !== state.currentUserId)
      .filter((u) => !state.blockedUserIds.includes(u.id) && !state.hiddenProfileIds.includes(u.id))
      .filter((u) => interestIds.length === 0 || interestIds.some((id) => (u.interests || []).includes(id)))
      .filter((u) => matchesQuery(query, u.displayName, u.bio))
      .sort((a, b) => sharedInterests(state, b.id).length - sharedInterests(state, a.id).length);
  },

  loadDiscover: async (filters = {}) => {
    const data = await api.get('/connections/discover', {
      q: filters.query,
      interestIds: filters.interestIds,
      localityId: getState().selectedLocalityId,
      limit: 50,
    });
    const ids = data.items.map((p) => String(p.id));
    setState((s) => {
      const next = withPeople(s, data.items);
      // Unfiltered results replace the list; filtered ones add to it.
      const replace = !filters.query && !(filters.interestIds || []).length;
      return { ...next, discoverIds: replace ? ids : [...new Set([...s.discoverIds, ...ids])] };
    });
    return data;
  },

  list: (state) => {
    const active = state.connections.filter(
      (c) => !state.blockedUserIds.includes(c.fromUserId) && !state.blockedUserIds.includes(c.toUserId),
    );
    const other = (c) => (c.fromUserId === state.currentUserId ? c.toUserId : c.fromUserId);
    return {
      incoming: active.filter((c) => c.status === 'pending' && c.toUserId === state.currentUserId).map((c) => c.fromUserId),
      outgoing: active.filter((c) => c.status === 'pending' && c.fromUserId === state.currentUserId).map((c) => c.toUserId),
      connected: active.filter((c) => c.status === 'accepted').map(other),
    };
  },

  loadList: async () => {
    const { incoming, outgoing, connected } = await api.get('/connections');
    setState((s) => {
      const me = s.currentUserId;
      // The server list is complete: start from it.
      const cleared = { ...s, connections: s.connections.filter((c) => c.fromUserId !== me && c.toUserId !== me) };
      return withPeople(cleared, [...incoming, ...outgoing, ...connected]);
    });
    return { incoming, outgoing, connected };
  },

  // Throws with the reason when the other person's preference does not allow it.
  sendRequest: async (userId) => applyStatus(await api.post(`/connections/${userId}`)),
  cancelRequest: async (userId) => applyStatus(await api.delete(`/connections/${userId}`)),
  removeConnection: async (userId) => applyStatus(await api.delete(`/connections/${userId}`)),
  accept: async (userId) => applyStatus(await api.post(`/connections/${userId}/accept`)),
  decline: async (userId) => applyStatus(await api.post(`/connections/${userId}/decline`)),

  isHidden: (state, userId) => state.hiddenProfileIds.includes(userId),

  hideProfile: async (userId) => {
    await api.post(`/users/${userId}/hide`);
    setState((s) => (s.hiddenProfileIds.includes(userId) ? s : { ...s, hiddenProfileIds: [...s.hiddenProfileIds, userId] }));
  },

  unhideProfile: async (userId) => {
    await api.delete(`/users/${userId}/hide`);
    setState((s) => ({ ...s, hiddenProfileIds: s.hiddenProfileIds.filter((id) => id !== userId) }));
  },

  loadHidden: async () => {
    const { items } = await api.get('/users/me/hidden');
    setState((s) => ({ ...withPeople(s, items), hiddenProfileIds: items.map((u) => String(u.id)) }));
    return items;
  },
};
