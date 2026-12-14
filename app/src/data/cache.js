import { INTERESTS } from './catalog';
import { setState } from './store';

// Helpers that fold API responses into the client cache (store.js).

const USER_DEFAULTS = {
  displayName: 'Neighbour',
  avatarUri: null,
  bio: '',
  interests: [],
  localityId: null,
  publicDetails: '',
  visibility: 'everyone',
  connectionPreference: 'open',
  showLocality: true,
  joinedAt: null,
};

// Content arrives with small user cards under these keys.
const USER_CARD_KEYS = ['seller', 'author', 'organiser', 'owner', 'otherUser', 'user'];

const definedOnly = (obj) => Object.fromEntries(Object.entries(obj).filter(([, value]) => value !== undefined));

const knownInterests = (ids) => (Array.isArray(ids) ? ids.filter((id) => INTERESTS.some((i) => i.id === id)) : undefined);

// Merges `items` into `list` by id. Existing entries keep fields the new
// copy does not carry (a list item has fewer fields than a detail response).
export const upsert = (list, items) => {
  const incoming = (items || []).filter((item) => item && item.id);
  if (incoming.length === 0) {
    return list;
  }
  const byId = new Map(incoming.map((item) => [item.id, item]));
  const out = list.map((existing) => (byId.has(existing.id) ? { ...existing, ...byId.get(existing.id) } : existing));
  const known = new Set(list.map((item) => item.id));
  byId.forEach((item, id) => {
    if (!known.has(id)) {
      out.push(item);
    }
  });
  return out;
};

// A server user (card or public profile) in the app's UserProfile shape.
export const toProfile = (person) => {
  const out = definedOnly({
    id: String(person.id),
    displayName: person.displayName,
    avatarUri: person.avatarUri,
    bio: person.bio,
    interests: knownInterests(person.interests),
    localityId: person.localityId,
    publicDetails: person.publicDetails,
    visibility: person.visibility,
    connectionPreference: person.connectionPreference,
    showLocality: person.showLocality,
    joinedAt: person.joinedAt,
    sharedInterests: person.sharedInterests,
    // Highest Refer & Grow badge, from GET /users/:id.
    referralBadge: person.referralBadge,
  });
  return out;
};

// The signed-in account (/auth/me, /auth/profile) as a UserProfile.
export const accountToProfile = (account) =>
  definedOnly({
    id: String(account._id || account.id),
    displayName: account.fullName || 'You',
    avatarUri: account.profilePicUrl || null,
    bio: account.bio,
    interests: knownInterests(account.interests),
    localityId: account.localityId || undefined,
    city: account.city,
    state: account.state,
    publicDetails: account.publicDetails,
    visibility: account.visibility,
    connectionPreference: account.connectionPreference,
    showLocality: account.showLocality,
    joinedAt: account.joinedAt,
  });

export const mergeUsers = (users, people) => {
  const incoming = (people || []).filter((p) => p && p.id).map(toProfile);
  if (incoming.length === 0) {
    return users;
  }
  const known = new Set(users.map((u) => u.id));
  return upsert(
    users,
    incoming.map((p) => (known.has(p.id) ? p : { ...USER_DEFAULTS, ...p })),
  );
};

const cardsOf = (items) =>
  (items || []).flatMap((item) => USER_CARD_KEYS.map((key) => item?.[key]).filter((card) => card && card.id));

// state with `items` merged into `state[key]` and their user cards cached.
export const withEntities = (state, key, items) => ({
  ...state,
  [key]: upsert(state[key], items),
  users: mergeUsers(state.users, cardsOf(items)),
});

export const saveEntities = (key, items) => setState((s) => withEntities(s, key, items));

export const removeEntity = (key, id) => setState((s) => ({ ...s, [key]: s[key].filter((item) => item.id !== id) }));

// Detail responses say whether the viewer saved the item.
export const withSavedFlag = (state, kind, targetId, saved) => {
  if (saved === undefined) {
    return state;
  }
  const has = state.saved.some((item) => item.kind === kind && item.targetId === targetId);
  if (saved === has) {
    return state;
  }
  return {
    ...state,
    saved: saved
      ? [{ id: `sv_${kind}_${targetId}`, userId: state.currentUserId, kind, targetId, createdAt: Date.now() }, ...state.saved]
      : state.saved.filter((item) => !(item.kind === kind && item.targetId === targetId)),
  };
};

// The server reports connection status per person ('none' | 'outgoing' |
// 'incoming' | 'connected'). The cache keeps it as one connection row.
export const withConnectionStatus = (state, userId, status) => {
  const me = state.currentUserId;
  if (!me || !userId || status === undefined) {
    return state;
  }
  const others = state.connections.filter(
    (c) => !((c.fromUserId === me && c.toUserId === userId) || (c.toUserId === me && c.fromUserId === userId)),
  );
  const base = { id: `cn_${userId}`, createdAt: Date.now() };
  const row =
    status === 'connected'
      ? { ...base, fromUserId: me, toUserId: userId, status: 'accepted' }
      : status === 'outgoing'
        ? { ...base, fromUserId: me, toUserId: userId, status: 'pending' }
        : status === 'incoming'
          ? { ...base, fromUserId: userId, toUserId: me, status: 'pending' }
          : null;
  return { ...state, connections: row ? [...others, row] : others };
};

// People from Meet, search or a profile: cache the profile and the status.
export const withPeople = (state, people) =>
  (people || []).reduce(
    (s, person) => withConnectionStatus(s, String(person.id), person.connectionStatus),
    { ...state, users: mergeUsers(state.users, people) },
  );

// ---- Areas nearby ----------------------------------------------------------
// Browse lists (Feed, Groups, Activities, Shops, Reuse) show only the localities the
// server said are within 15 km of the selected area (state.nearbyLocalityIds,
// from the last browse response). Items cached from a profile, a group or a
// saved list elsewhere stay out of them. Until the server has said, all show.

export const inNearbyArea = (state, item) => !state.nearbyLocalityIds || state.nearbyLocalityIds.includes(item.localityId);

// Takes `localityIds` from a browse response, when it has them.
export const saveNearbyArea = (data) => {
  if (Array.isArray(data?.localityIds)) {
    setState((s) => ({ ...s, nearbyLocalityIds: data.localityIds }));
  }
};
