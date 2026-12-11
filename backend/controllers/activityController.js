import mongoose from 'mongoose';
import { GAME_CATEGORIES } from '../config/catalog.js';
import Activity from '../models/Activity.js';
import Rsvp from '../models/Rsvp.js';
import SavedItem from '../models/SavedItem.js';
import { storeImage } from '../services/imageService.js';
import { localityForPlace } from './localityController.js';
import { notify } from '../services/notificationService.js';
import { attachUsers, displayName, excludedUserIds } from '../services/userService.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/httpError.js';
import { flag, paged, pagination, textMatch } from '../utils/query.js';
import { browseArea } from '../services/localityService.js';
import { DAY, localParts, toDate } from '../utils/time.js';

const isGame = (activity) => GAME_CATEGORIES.includes(activity.category);

// { activityId: goingCount } in one aggregation.
const goingCounts = async (ids) => {
  const rows = await Rsvp.aggregate([
    { $match: { activityId: { $in: ids.map((id) => new mongoose.Types.ObjectId(String(id))) }, status: 'going' } },
    { $group: { _id: '$activityId', count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), r.count]));
};

// Activities as the app shows them: spots left, whether you're going, and the organiser.
export const presentActivities = async (docs, viewer) => {
  const ids = docs.map((d) => d._id);
  const [counts, mine] = await Promise.all([
    goingCounts(ids),
    viewer ? Rsvp.find({ activityId: { $in: ids }, userId: viewer._id, status: 'going' }).select('activityId').lean() : [],
  ]);
  const goingIds = new Set(mine.map((r) => String(r.activityId)));
  const items = docs.map((doc) => {
    const goingCount = counts.get(String(doc._id)) || 0;
    return {
      ...doc.toJSON(),
      kind: isGame(doc) ? 'game' : 'event',
      goingCount,
      spotsLeft: Math.max(0, doc.capacity - goingCount),
      isFull: goingCount >= doc.capacity,
      isGoing: goingIds.has(String(doc._id)),
      isOrganiser: !!viewer && String(doc.organiserId) === String(viewer._id),
    };
  });
  return attachUsers(items, 'organiserId', 'organiser');
};

// "today", "week" or "weekend", evaluated in the neighbourhood's time zone.
const whenFilter = (when, now) => {
  if (when === 'week') {
    return (a) => a.startAt.getTime() <= now.getTime() + 7 * DAY;
  }
  if (when === 'today') {
    const today = localParts(now).dateKey;
    return (a) => localParts(a.startAt).dateKey === today;
  }
  if (when === 'weekend') {
    return (a) => [0, 6].includes(localParts(a.startAt).day);
  }
  return null;
};

const findActivity = async (id) => {
  const activity = await Activity.findById(id);
  if (!activity) {
    throw notFound('Activity');
  }
  return activity;
};

const ownActivity = async (req) => {
  const activity = await findActivity(req.params.id);
  if (String(activity.organiserId) !== String(req.user._id)) {
    throw forbidden('Only the organiser can change this');
  }
  return activity;
};

const activityFields = async (body, user) => {
  const fields = {};
  ['title', 'description', 'category', 'venue', 'localityId', 'registrationRequirements'].forEach((key) => {
    if (body[key] !== undefined) {
      fields[key] = typeof body[key] === 'string' ? body[key].trim() : body[key];
    }
  });
  if (body.startAt !== undefined) fields.startAt = toDate(body.startAt);
  if (body.endAt !== undefined) fields.endAt = toDate(body.endAt);
  if (body.capacity !== undefined) fields.capacity = Number(body.capacity);
  if (body.fee !== undefined) fields.fee = Number(body.fee || 0);
  if (body.coverUri !== undefined) {
    fields.coverUri = await storeImage(body.coverUri, 'activities', `activity_${user._id}`);
  }
  if (body.place !== undefined) {
    fields.place = toPlace(body.place);
    // A picked place decides the locality; a typed venue keeps the one chosen.
    if (fields.place) {
      const locality = await localityForPlace({ ...fields.place, areaNames: textList(body.place.areaNames) }, { create: true });
      fields.localityId = locality ? locality._id : null;
      if (locality) {
        fields.place.area = locality.name;
      }
    }
  }
  return fields;
};

const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const textList = (value) => (Array.isArray(value) ? value.slice(0, 6).map((v) => text(v, 80)).filter(Boolean) : []);
const coordinate = (value, max) => (Number.isFinite(Number(value)) && Math.abs(Number(value)) <= max && value !== null && value !== '' ? Number(value) : null);

// A venue picked from Google Maps (GET /localities/places/:placeId), or null.
const toPlace = (place) => {
  if (!place || typeof place !== 'object') {
    return null;
  }
  const placeId = text(place.placeId, 300);
  if (!placeId) {
    throw badRequest('Choose the venue from the list', { venue: 'Choose the venue from the list' });
  }
  return {
    placeId,
    name: text(place.name, 120),
    address: text(place.address, 300),
    area: text(place.area, 80),
    city: text(place.city, 80),
    state: text(place.state, 80),
    lat: coordinate(place.lat, 90),
    lng: coordinate(place.lng, 180),
  };
};

// @desc    Upcoming public games and events, soonest first, within 15 km of
//          localityId or of your own area (see browseArea).
//          kind=game for the Activities tab, kind=event for the Events tab.
// @route   GET /api/activities?kind&category&when&free&paid&q&localityId&organiserId&page&limit
// @access  Public
export const getActivities = async (req, res) => {
  const { kind, category, when, q, organiserId } = req.query;
  const now = new Date();
  const excluded = await excludedUserIds(req.user);
  const filter = {
    visibility: 'public',
    endAt: { $gte: now },
    ...(excluded.length ? { organiserId: { $nin: excluded } } : {}),
    ...textMatch(q, ['title', 'description', 'venue']),
  };
  if (kind === 'game') filter.category = { $in: GAME_CATEGORIES };
  if (kind === 'event') filter.category = { $nin: GAME_CATEGORIES };
  if (category) filter.category = category;
  if (flag(req.query.free)) filter.fee = 0;
  if (flag(req.query.paid)) filter.fee = { $gt: 0 };
  const area = await browseArea(req, { ofOne: !!organiserId });
  Object.assign(filter, area.filter);
  if (organiserId) filter.organiserId = excluded.includes(String(organiserId)) ? null : organiserId;

  const page = pagination(req.query);
  const byWhen = whenFilter(when, now);
  let docs;
  let total;
  if (byWhen) {
    // Day-of-week and calendar-day rules depend on the time zone, so they run here.
    const all = (await Activity.find(filter).sort({ startAt: 1 })).filter(byWhen);
    total = all.length;
    docs = all.slice(page.skip, page.skip + page.limit);
  } else {
    [docs, total] = await Promise.all([
      Activity.find(filter).sort({ startAt: 1 }).skip(page.skip).limit(page.limit),
      Activity.countDocuments(filter),
    ]);
  }
  res.json({ ...paged(await presentActivities(docs, req.user), total, page), ...area.response });
};

// @desc    What you're hosting and attending (My games)
// @route   GET /api/activities/mine
// @access  Private
export const getMyActivities = async (req, res) => {
  const going = await Rsvp.find({ userId: req.user._id, status: 'going' }).select('activityId').lean();
  const [hosting, attending] = await Promise.all([
    Activity.find({ organiserId: req.user._id }).sort({ startAt: 1 }),
    Activity.find({ _id: { $in: going.map((r) => r.activityId) }, organiserId: { $ne: req.user._id } }).sort({ startAt: 1 }),
  ]);
  res.json({
    hosting: await presentActivities(hosting, req.user),
    attending: await presentActivities(attending, req.user),
  });
};

// @desc    One activity
// @route   GET /api/activities/:id
// @access  Public
export const getActivity = async (req, res) => {
  const activity = await findActivity(req.params.id);
  if ((await excludedUserIds(req.user)).includes(String(activity.organiserId))) {
    throw notFound('Activity');
  }
  const [item] = await presentActivities([activity], req.user);
  const saved = req.user ? !!(await SavedItem.exists({ userId: req.user._id, kind: 'activity', targetId: activity._id })) : false;
  res.json({ ...item, saved, hasEnded: activity.endAt < new Date() });
};

// @desc    Who's going
// @route   GET /api/activities/:id/participants
// @access  Public
export const getParticipants = async (req, res) => {
  const activity = await findActivity(req.params.id);
  const excluded = await excludedUserIds(req.user);
  const rsvps = await Rsvp.find({ activityId: activity._id, status: 'going' }).sort({ createdAt: 1 }).lean();
  const items = rsvps
    .filter((r) => !excluded.includes(String(r.userId)))
    .map((r) => ({ userId: String(r.userId), joinedAt: r.createdAt.getTime() }));
  const [organiser] = await attachUsers([{ organiserId: String(activity.organiserId) }], 'organiserId', 'user');
  res.json({ organiser: organiser.user, capacity: activity.capacity, items: await attachUsers(items, 'userId', 'user') });
};

// @desc    Post a game or create an event
// @route   POST /api/activities
// @access  Private
export const createActivity = async (req, res) => {
  const fields = await activityFields(req.body, req.user);
  if (fields.startAt && fields.startAt < new Date()) {
    throw badRequest('Choose a time in the future', { startAt: 'Choose a time in the future' });
  }
  const activity = await Activity.create({
    // Without a picked place or chosen locality, the organiser's own.
    ...(fields.place ? {} : { localityId: req.user.localityId || null }),
    ...fields,
    organiserId: req.user._id,
    visibility: 'public',
  });
  const [item] = await presentActivities([activity], req.user);
  res.status(201).json(item);
};

// @desc    Edit an activity. Capacity cannot drop below the people already going.
// @route   PUT /api/activities/:id
// @access  Private (organiser)
export const updateActivity = async (req, res) => {
  const activity = await ownActivity(req);
  const fields = await activityFields(req.body, req.user);
  if (fields.capacity !== undefined) {
    const going = await Rsvp.countDocuments({ activityId: activity._id, status: 'going' });
    if (fields.capacity < going) {
      throw badRequest(`${going} people are already going. Capacity cannot be lower.`, { capacity: `At least ${going}` });
    }
  }
  activity.set(fields);
  await activity.save();
  const [item] = await presentActivities([activity], req.user);
  res.json(item);
};

// @desc    Cancel an activity and tell everyone going
// @route   POST /api/activities/:id/cancel
// @access  Private (organiser)
export const cancelActivity = async (req, res) => {
  const activity = await ownActivity(req);
  activity.visibility = 'cancelled';
  await activity.save();
  const going = await Rsvp.find({ activityId: activity._id, status: 'going' }).select('userId').lean();
  await Promise.all(
    going.map((r) =>
      notify(
        r.userId,
        {
          type: 'activity',
          title: `${activity.title} was cancelled`,
          body: 'The organiser cancelled it.',
          target: { route: 'ActivityDetails', params: { activityId: String(activity._id) } },
        },
        req.user._id,
      ),
    ),
  );
  const [item] = await presentActivities([activity], req.user);
  res.json(item);
};

// @desc    Join a game or say you're going to an event
// @route   POST /api/activities/:id/rsvp
// @access  Private
export const rsvp = async (req, res) => {
  const activity = await findActivity(req.params.id);
  if (activity.visibility !== 'public' || activity.endAt < new Date()) {
    throw badRequest('This activity is no longer available.');
  }
  if (String(activity.organiserId) === String(req.user._id)) {
    throw badRequest('You are the organiser.');
  }
  if ((await excludedUserIds(req.user)).includes(String(activity.organiserId))) {
    throw notFound('Activity');
  }
  const existing = await Rsvp.findOne({ activityId: activity._id, userId: req.user._id });
  if (existing?.status !== 'going') {
    if ((await Rsvp.countDocuments({ activityId: activity._id, status: 'going' })) >= activity.capacity) {
      throw conflict('This activity is full.');
    }
    await Rsvp.findOneAndUpdate(
      { activityId: activity._id, userId: req.user._id },
      { status: 'going' },
      { upsert: true, returnDocument: 'after' },
    );
    // Two people can take the last spot at once; the later one is undone.
    const going = await Rsvp.find({ activityId: activity._id, status: 'going' }).sort({ updatedAt: 1 }).select('userId').lean();
    const position = going.findIndex((r) => String(r.userId) === String(req.user._id));
    if (position >= activity.capacity) {
      await Rsvp.updateOne({ activityId: activity._id, userId: req.user._id }, { status: 'cancelled' });
      throw conflict('This activity is full.');
    }
    await notify(
      activity.organiserId,
      {
        type: 'activity',
        title: `${displayName(req.user)} is going to ${activity.title}`,
        target: { route: 'ActivityParticipants', params: { activityId: String(activity._id) } },
      },
      req.user._id,
    );
  }
  const [item] = await presentActivities([activity], req.user);
  res.json(item);
};

// @desc    Can't make it: give up your place
// @route   DELETE /api/activities/:id/rsvp
// @access  Private
export const cancelRsvp = async (req, res) => {
  const activity = await findActivity(req.params.id);
  await Rsvp.updateOne({ activityId: activity._id, userId: req.user._id, status: 'going' }, { status: 'cancelled' });
  const [item] = await presentActivities([activity], req.user);
  res.json(item);
};
