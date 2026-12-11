import { api } from '../../api/apiClient';
import { matchesQuery } from '../../core/utils/format';
import { isGameCategory } from '../catalog';
import { inNearbyArea, mergeUsers, saveEntities, saveNearbyArea, withEntities, withSavedFlag } from '../cache';
import { getState, setState } from '../store';

const DAY = 24 * 3600000;

const matchesWhen = (activity, when, now) => {
  if (!when || when === 'any') {
    return true;
  }
  if (when === 'week') {
    return activity.startAt <= now + 7 * DAY;
  }
  if (when === 'today') {
    return new Date(activity.startAt).toDateString() === new Date(now).toDateString();
  }
  const day = new Date(activity.startAt).getDay();
  return day === 0 || day === 6;
};

const toBody = (input) => ({
  title: input.title.trim(),
  description: input.description.trim(),
  category: input.category,
  startAt: input.startAt,
  endAt: input.endAt,
  venue: input.venue.trim(),
  // A place picked from Google Maps; the server sets the locality from it.
  place: input.place === undefined ? undefined : input.place,
  localityId: input.place ? undefined : input.localityId || undefined,
  capacity: Number(input.capacity),
  registrationRequirements: (input.registrationRequirements || '').trim(),
  fee: Number(input.fee || 0),
  coverUri: input.coverUri || null,
});

const save = (activity) => {
  saveEntities('activities', [activity]);
  return activity;
};

const byId = (state, id) => state.activities.find((a) => a.id === id) || null;

export const activitiesRepository = {
  // Upcoming public activities, soonest first. `kind` splits them between
  // the Play tab ("game") and the Events tab ("event").
  query: (state, filters = {}, now = Date.now()) => {
    const { query, category, when, freeOnly, paidOnly, kind, organiserId } = filters;
    return state.activities
      .filter((a) => a.visibility === 'public' && a.endAt >= now)
      // One organiser's games show wherever they are; browsing keeps to 15 km.
      .filter((a) => (organiserId ? a.organiserId === organiserId : inNearbyArea(state, a)))
      .filter((a) => !state.blockedUserIds.includes(a.organiserId))
      .filter((a) => !kind || (kind === 'game') === isGameCategory(a.category))
      .filter((a) => !category || a.category === category)
      .filter((a) => !freeOnly || a.fee === 0)
      .filter((a) => !paidOnly || a.fee > 0)
      .filter((a) => matchesWhen(a, when, now))
      .filter((a) => matchesQuery(query, a.title, a.description, a.venue))
      .sort((a, b) => a.startAt - b.startAt);
  },

  getById: byId,
  // Counts come from the server with each activity.
  goingCount: (state, activityId) => byId(state, activityId)?.goingCount || 0,
  participants: (state, activityId) => (state.participants[activityId] || []).filter((id) => !state.blockedUserIds.includes(id)),
  spotsLeft: (state, activity) => activity.spotsLeft ?? Math.max(0, activity.capacity - (activity.goingCount || 0)),
  isFull: (state, activity) => activity.isFull ?? (activity.goingCount || 0) >= activity.capacity,
  isGoing: (state, activityId) => !!byId(state, activityId)?.isGoing,
  isOrganiser: (state, activity) => !!state.currentUserId && activity.organiserId === state.currentUserId,

  mine: (state) => ({
    hosting: state.activities
      .filter((a) => state.currentUserId && a.organiserId === state.currentUserId)
      .sort((a, b) => a.startAt - b.startAt),
    attending: state.activities.filter((a) => a.organiserId !== state.currentUserId && a.isGoing).sort((a, b) => a.startAt - b.startAt),
  }),

  load: async (filters = {}) => {
    const data = await api.get('/activities', {
      kind: filters.kind,
      category: filters.category,
      when: filters.when && filters.when !== 'any' ? filters.when : undefined,
      free: filters.freeOnly,
      paid: filters.paidOnly,
      q: filters.query,
      organiserId: filters.organiserId,
      // Browsing covers the selected area and 15 km around it.
      localityId: filters.organiserId ? undefined : getState().selectedLocalityId || undefined,
      limit: 50,
    });
    saveEntities('activities', data.items);
    if (!filters.organiserId) {
      saveNearbyArea(data);
    }
    return data;
  },

  loadMine: async () => {
    const { hosting, attending } = await api.get('/activities/mine');
    saveEntities('activities', [...hosting, ...attending]);
    return { hosting, attending };
  },

  loadOne: async (id) => {
    const activity = await api.get(`/activities/${id}`);
    setState((s) => withSavedFlag(withEntities(s, 'activities', [activity]), 'activity', activity.id, activity.saved));
    return activity;
  },

  loadParticipants: async (activityId) => {
    const { items, organiser } = await api.get(`/activities/${activityId}/participants`);
    setState((s) => ({
      ...s,
      participants: { ...s.participants, [activityId]: items.map((p) => p.userId) },
      users: mergeUsers(s.users, [organiser, ...items.map((p) => p.user)].filter(Boolean)),
    }));
    return items;
  },

  // Join a game or RSVP to an event. Throws with the server's reason
  // ("This activity is full.") when it cannot be done.
  rsvp: async (activityId) => {
    const activity = save(await api.post(`/activities/${activityId}/rsvp`));
    activitiesRepository.loadParticipants(activityId).catch(() => {});
    return activity;
  },

  cancelRsvp: async (activityId) => {
    const activity = save(await api.delete(`/activities/${activityId}/rsvp`));
    activitiesRepository.loadParticipants(activityId).catch(() => {});
    return activity;
  },

  create: async (input) => save(await api.post('/activities', toBody(input))),

  update: async (id, input) => save(await api.put(`/activities/${id}`, toBody(input))),

  cancelActivity: async (id) => save(await api.post(`/activities/${id}/cancel`)),
};
