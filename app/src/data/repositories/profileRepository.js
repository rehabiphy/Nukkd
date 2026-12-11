import { api } from '../../api/apiClient';
import { accountToProfile, mergeUsers, upsert, withConnectionStatus, withEntities } from '../cache';
import { PILOT_LOCALITIES } from '../catalog';
import { getState, setState } from '../store';

const getUser = (state, userId) => state.users.find((u) => u.id === userId) || null;

// App field names -> the names PUT /auth/profile takes.
const toAccountFields = (patch) => {
  const body = {};
  if (patch.displayName !== undefined) body.fullName = patch.displayName;
  if (patch.avatarUri !== undefined) body.profilePicUrl = patch.avatarUri;
  ['bio', 'publicDetails', 'interests', 'localityId', 'city', 'state', 'area', 'visibility', 'connectionPreference', 'showLocality'].forEach((key) => {
    if (patch[key] !== undefined) body[key] = patch[key];
  });
  return body;
};

// Moves the app to another area, however it changed (the locality list, or
// Profile > Your location). Lists cover the new area and 15 km around it and
// reload for it (their screens watch selectedLocalityId); until they do they
// show only that area, and Meet and Search start afresh.
const withSelectedArea = (s, localityId) =>
  !localityId || localityId === s.selectedLocalityId
    ? s
    : { ...s, selectedLocalityId: localityId, nearbyLocalityIds: [localityId], discoverIds: [], searchResults: {} };

const patchUser = (userId, patch) =>
  setState((s) => ({ ...s, users: s.users.map((u) => (u.id === userId ? { ...u, ...patch } : u)) }));

const userReviews = (state, userId) =>
  state.reviews.filter((r) => r.targetType === 'user' && r.targetId === userId).sort((a, b) => b.createdAt - a.createdAt);

export const profileRepository = {
  me: (state) => getUser(state, state.currentUserId),
  getUser,
  isMe: (state, userId) => !!state.currentUserId && userId === state.currentUserId,
  isSignedIn: (state) => !!state.currentUserId,

  locality: (state, localityId) => state.localities.find((l) => l.id === localityId) || null,
  localityName: (state, localityId) => state.localities.find((l) => l.id === localityId)?.name || 'Nearby',
  // The area the app shows. Before one is known: the user's city, or a prompt.
  selectedLocality: (state) => {
    const found = state.localities.find((l) => l.id === state.selectedLocalityId);
    if (found) {
      return found;
    }
    const me = getUser(state, state.currentUserId);
    return { id: state.selectedLocalityId || null, name: me?.city || 'Choose your area', city: me?.city || '', live: true };
  },

  // Caches the signed-in account: who "me" is, their profile, locality and
  // notification settings. Takes a /auth/me or /auth/profile response.
  signIn: (account) => {
    const profile = accountToProfile(account);
    setState((s) => ({
      ...withSelectedArea(s, account.localityId),
      currentUserId: profile.id,
      // The account's own area, which may be a neighbourhood not listed yet.
      localities: account.locality ? upsert(s.localities, [account.locality]) : s.localities,
      users: mergeUsers(s.users, [profile]),
      notificationPrefs: account.notificationPrefs ? { ...s.notificationPrefs, ...account.notificationPrefs } : s.notificationPrefs,
    }));
    return profile;
  },

  loadMe: async () => {
    const account = await api.get('/auth/me');
    profileRepository.signIn(account);
    return account;
  },

  // Saves profile fields to the account. The change shows at once and is
  // undone if the server refuses it. Returns the updated account.
  update: async (patch) => {
    const state = getState();
    const meId = state.currentUserId;
    const before = getUser(state, meId);
    if (meId) {
      patchUser(meId, patch);
    }
    try {
      const account = await api.put('/auth/profile', toAccountFields(patch));
      profileRepository.signIn(account);
      return account;
    } catch (error) {
      if (meId && before) {
        patchUser(meId, before);
      }
      throw error;
    }
  },

  // Saves account fields as PUT /auth/profile names them (fullName, dob,
  // gender, interests, localityId...). Used after onboarding.
  saveAccount: async (fields) => {
    const account = await api.put('/auth/profile', fields);
    profileRepository.signIn(account);
    return account;
  },

  loadLocalities: async () => {
    const { items } = await api.get('/localities');
    // Keep the local photo for each known locality.
    const art = new Map(PILOT_LOCALITIES.map((l) => [l.id, l.imageUri]));
    const localities = items.map((l) => ({ ...l, imageUri: l.imageUri || art.get(l.id) || null }));
    if (localities.length) {
      setState((s) => ({ ...s, localities }));
    }
    return localities;
  },

  // Changes the neighbourhood the app shows. Saved to the account when
  // signed in; undone if the server refuses (e.g. not live yet).
  setSelectedLocality: async (localityId) => {
    const state = getState();
    const previous = state.selectedLocalityId;
    const previousArea = { nearbyLocalityIds: state.nearbyLocalityIds, discoverIds: state.discoverIds, searchResults: state.searchResults };
    setState((s) => withSelectedArea(s, localityId));
    if (!state.currentUserId) {
      return;
    }
    try {
      await api.put('/localities/mine', { localityId });
      patchUser(state.currentUserId, { localityId });
    } catch (error) {
      setState((s) => ({ ...s, selectedLocalityId: previous, ...previousArea }));
      throw error;
    }
  },

  // A neighbour's public profile, reputation and how you relate to them.
  loadUser: async (userId) => {
    const person = await api.get(`/users/${userId}`);
    setState((s) => {
      let next = { ...s, users: mergeUsers(s.users, [person]) };
      if (!person.isMe) {
        next = withConnectionStatus(next, person.id, person.connectionStatus);
      }
      const blocked = next.blockedUserIds.filter((id) => id !== person.id);
      const hidden = next.hiddenProfileIds.filter((id) => id !== person.id);
      return {
        ...next,
        reputations: { ...next.reputations, [person.id]: person.reputation },
        blockedUserIds: person.isBlocked ? [...blocked, person.id] : blocked,
        hiddenProfileIds: person.isHidden ? [...hidden, person.id] : hidden,
      };
    });
    return person;
  },

  loadReviews: async (userId) => {
    const { items, reputation } = await api.get(`/users/${userId}/reviews`);
    setState((s) => {
      const others = s.reviews.filter((r) => !(r.targetType === 'user' && r.targetId === userId));
      return {
        ...withEntities({ ...s, reviews: others }, 'reviews', items),
        reputations: { ...s.reputations, [userId]: reputation },
      };
    });
    return items;
  },

  addReview: async (userId, { rating, text }) => {
    const review = await api.post(`/users/${userId}/reviews`, { rating, text: text.trim() });
    setState((s) => ({ ...s, reviews: upsert(s.reviews.filter((r) => !(r.targetType === 'user' && r.targetId === userId && r.authorId === review.authorId)), [review]) }));
    await profileRepository.loadReviews(userId).catch(() => {});
    return review;
  },

  // Removes the account and everything in it. The caller signs out.
  // Resolves to the server's confirmation message.
  deleteAccount: async () => {
    const data = await api.delete('/users/me', { confirm: 'DELETE' });
    return data?.message || 'Your account has been deleted.';
  },

  reviewsFor: userReviews,

  reputation: (state, userId) => {
    if (state.reputations[userId]) {
      return state.reputations[userId];
    }
    const reviews = userReviews(state, userId);
    const average = reviews.length ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length : 0;
    return { average, count: reviews.length };
  },
};
