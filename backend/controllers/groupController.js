import Group from '../models/Group.js';
import Post from '../models/Post.js';
import { storeImage } from '../services/imageService.js';
import { attachUsers, excludedUserIds } from '../services/userService.js';
import { badRequest, forbidden, notFound } from '../utils/httpError.js';
import { flag, list, paged, pagination, textMatch } from '../utils/query.js';
import { browseArea, homeLocalityId } from '../services/localityService.js';

const memberOf = (group, userId) => group.members.find((m) => String(m.userId) === String(userId)) || null;

// A group as lists show it: member count and the viewer's membership.
const presentGroup = (group, viewer) => {
  const me = viewer ? memberOf(group, viewer._id) : null;
  return {
    ...group.toJSON(),
    memberCount: group.members.length,
    isMember: !!me,
    isAdmin: me?.role === 'admin',
  };
};

const findGroup = async (id) => {
  const group = await Group.findById(id);
  if (!group) {
    throw notFound('Group');
  }
  return group;
};

// @desc    Interest groups within 15 km of localityId or of your own area
//          (see browseArea). Your own groups (mine) are listed wherever
//          they are, unless a localityId is sent.
// @route   GET /api/groups?q&interestIds&mine&localityId&page&limit
// @access  Public (mine needs sign-in)
export const getGroups = async (req, res) => {
  const filter = { ...textMatch(req.query.q, ['name', 'description']) };
  const interestIds = list(req.query.interestIds);
  if (interestIds.length) filter.interestId = { $in: interestIds };
  const mine = flag(req.query.mine);
  const area = await browseArea(req, { ofOne: mine });
  Object.assign(filter, area.filter);
  if (mine) {
    if (!req.user) {
      return res.json(paged([], 0, pagination(req.query)));
    }
    filter['members.userId'] = req.user._id;
  }
  // "Groups for your interests" (sharedOnly) in the app.
  if (flag(req.query.sharedOnly) && req.user) {
    filter.interestId = { $in: req.user.interests || [] };
  }
  const page = pagination(req.query);
  const [docs, total] = await Promise.all([
    Group.find(filter).sort({ createdAt: -1 }).skip(page.skip).limit(page.limit),
    Group.countDocuments(filter),
  ]);
  res.json({ ...paged(docs.map((g) => presentGroup(g, req.user)), total, page), ...area.response });
};

// @desc    One group
// @route   GET /api/groups/:id
// @access  Public
export const getGroup = async (req, res) => {
  const group = await findGroup(req.params.id);
  const postCount = await Post.countDocuments({ groupId: group._id, moderationStatus: { $ne: 'removed' } });
  res.json({ ...presentGroup(group, req.user), postCount });
};

// @desc    Members, admins first
// @route   GET /api/groups/:id/members
// @access  Public
export const getGroupMembers = async (req, res) => {
  const group = await findGroup(req.params.id);
  const excluded = await excludedUserIds(req.user);
  const members = group.members
    .filter((m) => !excluded.includes(String(m.userId)))
    .sort((a, b) => (a.role === b.role ? a.joinedAt - b.joinedAt : a.role === 'admin' ? -1 : 1))
    .map((m) => ({ userId: String(m.userId), role: m.role, joinedAt: m.joinedAt.getTime() }));
  res.json({ items: await attachUsers(members, 'userId', 'user') });
};

// @desc    Create a group; you become its admin
// @route   POST /api/groups
// @access  Private
export const createGroup = async (req, res) => {
  const group = await Group.create({
    name: req.body.name,
    description: req.body.description,
    interestId: req.body.interestId,
    // A group belongs to where its creator lives, so it reaches the people
    // around them; the app's localityId is not trusted (see createPost).
    localityId: homeLocalityId(req.user),
    coverUri: await storeImage(req.body.coverUri, 'groups', `group_${req.user._id}`),
    createdBy: req.user._id,
    members: [{ userId: req.user._id, role: 'admin' }],
  });
  res.status(201).json(presentGroup(group, req.user));
};

// @desc    Join a group
// @route   POST /api/groups/:id/join
// @access  Private
export const joinGroup = async (req, res) => {
  const group = await findGroup(req.params.id);
  if (!memberOf(group, req.user._id)) {
    group.members.push({ userId: req.user._id, role: 'member' });
    await group.save();
  }
  res.json(presentGroup(group, req.user));
};

// @desc    Leave a group. The last admin must hand over or be the last member.
// @route   DELETE /api/groups/:id/join
// @access  Private
export const leaveGroup = async (req, res) => {
  const group = await findGroup(req.params.id);
  const me = memberOf(group, req.user._id);
  if (me) {
    const admins = group.members.filter((m) => m.role === 'admin');
    if (me.role === 'admin' && admins.length === 1 && group.members.length > 1) {
      throw badRequest('You are the only admin. Make another member an admin before leaving.');
    }
    group.members = group.members.filter((m) => String(m.userId) !== String(req.user._id));
    await group.save();
  }
  res.json(presentGroup(group, req.user));
};

// @desc    Make a member an admin, or an admin a member
// @route   PATCH /api/groups/:id/members/:userId
// @access  Private (group admin)
export const setMemberRole = async (req, res) => {
  const group = await findGroup(req.params.id);
  if (memberOf(group, req.user._id)?.role !== 'admin') {
    throw forbidden('Only group admins can change roles');
  }
  if (!['admin', 'member'].includes(req.body.role)) {
    throw badRequest('role must be admin or member');
  }
  const member = memberOf(group, req.params.userId);
  if (!member) {
    throw notFound('Member');
  }
  if (req.body.role === 'member' && group.members.filter((m) => m.role === 'admin').length === 1 && member.role === 'admin') {
    throw badRequest('A group needs at least one admin');
  }
  member.role = req.body.role;
  await group.save();
  res.json({ userId: String(member.userId), role: member.role });
};
