import Connection from '../models/Connection.js';
import User from '../models/User.js';
import { notify } from '../services/notificationService.js';
import { displayName, excludedUserIds, isBlockedBetween, publicProfile, sharedInterests } from '../services/userService.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/httpError.js';
import { list, pageOf, pagination, textMatch } from '../utils/query.js';
import { nearbyLocalityIds } from '../services/localityService.js';

// The live (not declined) connection between the viewer and another user.
export const connectionBetween = (meId, otherId) =>
  Connection.findOne({
    status: { $ne: 'declined' },
    $or: [
      { fromUserId: meId, toUserId: otherId },
      { fromUserId: otherId, toUserId: meId },
    ],
  });

// 'none' | 'outgoing' | 'incoming' | 'connected', as the app names them.
export const statusOf = (connection, meId) => {
  if (!connection) {
    return 'none';
  }
  if (connection.status === 'accepted') {
    return 'connected';
  }
  return String(connection.fromUserId) === String(meId) ? 'outgoing' : 'incoming';
};

// Every connection status between the viewer and `userIds`, in one query.
export const statusesFor = async (viewer, userIds) => {
  if (!viewer || userIds.length === 0) {
    return new Map();
  }
  const rows = await Connection.find({
    status: { $ne: 'declined' },
    $or: [
      { fromUserId: viewer._id, toUserId: { $in: userIds } },
      { toUserId: viewer._id, fromUserId: { $in: userIds } },
    ],
  }).lean();
  const map = new Map();
  rows.forEach((c) => {
    const other = String(c.fromUserId) === String(viewer._id) ? c.toUserId : c.fromUserId;
    map.set(String(other), statusOf(c, viewer._id));
  });
  return map;
};

// A profile card for Meet: shared interests and connection status included.
export const presentPeople = async (users, viewer) => {
  const statuses = await statusesFor(viewer, users.map((u) => u._id));
  return users.map((user) => ({
    ...publicProfile(user),
    sharedInterests: sharedInterests(viewer, user),
    connectionStatus: statuses.get(String(user._id)) || 'none',
  }));
};

// Consent-based discovery: only people who chose to be found, and locality-only
// profiles only when browsing their locality. Used by Meet and by search.
export const discoverPeople = async (viewer, { q, interestIds = [], localityId } = {}) => {
  const excluded = await excludedUserIds(viewer);
  const hidden = (viewer?.hiddenProfiles || []).map(String);
  const browsing = localityId || viewer?.localityId;
  // People within 15 km; "my locality only" profiles only in their own
  // neighbourhood.
  const nearby = browsing ? { localityId: { $in: await nearbyLocalityIds(browsing) } } : {};
  const filter = {
    _id: { $nin: [...excluded, ...hidden, ...(viewer ? [String(viewer._id)] : [])] },
    isVerified: true,
    visibility: { $ne: 'hidden' },
    $and: [{ $or: [{ visibility: 'everyone', ...nearby }, { visibility: 'locality', localityId: browsing }] }],
    ...textMatch(q, ['fullName', 'bio']),
  };
  if (interestIds.length) filter.interests = { $in: interestIds };
  const users = await User.find(filter).select('-password -otp -otpExpires').limit(200);
  const people = await presentPeople(users, viewer);
  return people.sort((a, b) => b.sharedInterests.length - a.sharedInterests.length);
};

// @desc    Suggested locals for Meet, most shared interests first
// @route   GET /api/connections/discover?q&interestIds&localityId&page&limit
// @access  Private
export const discover = async (req, res) => {
  const people = await discoverPeople(req.user, {
    q: req.query.q,
    interestIds: list(req.query.interestIds),
    localityId: req.query.localityId,
  });
  res.json(pageOf(people, pagination(req.query)));
};

// @desc    Friends and requests (Meet > Friends)
// @route   GET /api/connections
// @access  Private
export const getConnections = async (req, res) => {
  const me = String(req.user._id);
  const excluded = await excludedUserIds(req.user);
  const rows = (
    await Connection.find({
      status: { $in: ['pending', 'accepted'] },
      $or: [{ fromUserId: req.user._id }, { toUserId: req.user._id }],
    })
      .sort({ updatedAt: -1 })
      .lean()
  ).filter((c) => !excluded.includes(String(c.fromUserId)) && !excluded.includes(String(c.toUserId)));
  const other = (c) => (String(c.fromUserId) === me ? String(c.toUserId) : String(c.fromUserId));
  const users = await User.find({ _id: { $in: rows.map(other) } }).select('-password -otp -otpExpires');
  const people = new Map((await presentPeople(users, req.user)).map((p) => [p.id, p]));
  const pick = (predicate) => rows.filter(predicate).map((c) => people.get(other(c))).filter(Boolean);
  res.json({
    incoming: pick((c) => c.status === 'pending' && String(c.toUserId) === me),
    outgoing: pick((c) => c.status === 'pending' && String(c.fromUserId) === me),
    connected: pick((c) => c.status === 'accepted'),
  });
};

// @desc    Send a friend request. Respects the other person's preference.
// @route   POST /api/connections/:userId
// @access  Private
export const sendRequest = async (req, res) => {
  const other = await User.findById(req.params.userId);
  if (!other || String(other._id) === String(req.user._id) || (await isBlockedBetween(req.user, other._id))) {
    throw notFound('Person');
  }
  const existing = await connectionBetween(req.user._id, other._id);
  if (existing) {
    // They already asked you: sending back accepts it.
    if (existing.status === 'pending' && String(existing.toUserId) === String(req.user._id)) {
      existing.status = 'accepted';
      await existing.save();
      return res.json({ userId: String(other._id), connectionStatus: 'connected' });
    }
    throw conflict('A request already exists.');
  }
  const name = displayName(other);
  if (other.connectionPreference === 'closed') {
    throw forbidden(`${name} is not accepting connection requests.`);
  }
  if (other.connectionPreference === 'shared_interests' && sharedInterests(req.user, other).length === 0) {
    throw forbidden(`${name} only accepts requests from people with a shared interest.`);
  }
  await Connection.create({ fromUserId: req.user._id, toUserId: other._id });
  await notify(
    other._id,
    {
      type: 'connection',
      title: `${displayName(req.user)} wants to connect`,
      target: { route: 'PublicProfile', params: { userId: String(req.user._id) } },
    },
    req.user._id,
  );
  res.status(201).json({ userId: String(other._id), connectionStatus: 'outgoing' });
};

const respond = (accept) => async (req, res) => {
  const request = await Connection.findOne({ fromUserId: req.params.userId, toUserId: req.user._id, status: 'pending' });
  if (!request) {
    throw notFound('Request');
  }
  request.status = accept ? 'accepted' : 'declined';
  await request.save();
  if (accept) {
    await notify(
      request.fromUserId,
      {
        type: 'connection',
        title: `${displayName(req.user)} accepted your request`,
        target: { route: 'PublicProfile', params: { userId: String(req.user._id) } },
      },
      req.user._id,
    );
  }
  res.json({ userId: req.params.userId, connectionStatus: accept ? 'connected' : 'none' });
};

// @desc    Accept a request
// @route   POST /api/connections/:userId/accept
// @access  Private
export const acceptRequest = respond(true);

// @desc    Decline a request. The sender is not told.
// @route   POST /api/connections/:userId/decline
// @access  Private
export const declineRequest = respond(false);

// @desc    Cancel your request, or remove a friend
// @route   DELETE /api/connections/:userId
// @access  Private
export const removeConnection = async (req, res) => {
  const connection = await connectionBetween(req.user._id, req.params.userId);
  if (!connection) {
    throw badRequest('You are not connected with this person.');
  }
  await connection.deleteOne();
  res.json({ userId: req.params.userId, connectionStatus: 'none' });
};

