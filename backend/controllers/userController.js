import Connection from '../models/Connection.js';
import Referral from '../models/Referral.js';
import Review from '../models/Review.js';
import SavedItem from '../models/SavedItem.js';
import User from '../models/User.js';
import { deleteAccountData } from '../services/accountService.js';
import { badgeForCount } from '../services/referralService.js';
import { attachUsers, excludedUserIds, isBlockedBetween, userSummary } from '../services/userService.js';
import { badRequest, notFound } from '../utils/httpError.js';
import { connectionBetween, presentPeople, statusOf } from './connectionController.js';

const reputationOf = async (userId) => {
  const reviews = await Review.find({ targetType: 'user', targetId: userId }).select('rating').lean();
  const average = reviews.length ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length : 0;
  return { average: Math.round(average * 10) / 10, count: reviews.length };
};

const findOther = async (req) => {
  const user = await User.findById(req.params.id).select('-password -otp -otpExpires');
  if (!user || (await isBlockedBetween(req.user, user._id))) {
    throw notFound('Person');
  }
  return user;
};

const ids = (list) => (list || []).map(String);

const referralBadgeOf = async (userId) => {
  const badge = badgeForCount(await Referral.countDocuments({ referrerId: userId, status: 'successful' }));
  return badge ? { id: badge.id, name: badge.name } : null;
};

// @desc    A neighbour's public profile with reputation and your connection status
// @route   GET /api/users/:id
// @access  Public
export const getUserProfile = async (req, res) => {
  const user = await User.findById(req.params.id).select('-password -otp -otpExpires');
  if (!user || (req.user && (await isBlockedBetween(req.user, user._id)) && !ids(req.user.blockedUsers).includes(String(user._id)))) {
    // People who blocked you are invisible. People you blocked stay viewable so you can unblock them.
    throw notFound('Person');
  }
  const [person] = await presentPeople([user], req.user);
  const isMe = !!req.user && String(req.user._id) === String(user._id);
  const connection = req.user && !isMe ? await connectionBetween(req.user._id, user._id) : null;
  res.json({
    ...person,
    connectionStatus: statusOf(connection, req.user?._id),
    reputation: await reputationOf(user._id),
    isMe,
    isBlocked: !!req.user && ids(req.user.blockedUsers).includes(String(user._id)),
    isHidden: !!req.user && ids(req.user.hiddenProfiles).includes(String(user._id)),
    // Their highest Refer & Grow badge, shown on the profile.
    referralBadge: await referralBadgeOf(user._id),
  });
};

// @desc    Reviews of a neighbour, newest first
// @route   GET /api/users/:id/reviews
// @access  Public
export const getUserReviews = async (req, res) => {
  const user = await findOther(req);
  const excluded = await excludedUserIds(req.user);
  const reviews = await Review.find({
    targetType: 'user',
    targetId: user._id,
    ...(excluded.length ? { authorId: { $nin: excluded } } : {}),
  }).sort({ createdAt: -1 });
  res.json({
    items: await attachUsers(reviews.map((r) => r.toJSON()), 'authorId', 'author'),
    reputation: await reputationOf(user._id),
  });
};

// @desc    Review a neighbour you have dealt with. Reviewing again replaces it.
// @route   POST /api/users/:id/reviews
// @access  Private
export const addUserReview = async (req, res) => {
  const user = await findOther(req);
  if (String(user._id) === String(req.user._id)) {
    throw badRequest('You cannot review yourself');
  }
  const review = await Review.findOneAndUpdate(
    { targetType: 'user', targetId: user._id, authorId: req.user._id },
    { rating: Number(req.body.rating), text: req.body.text || '' },
    { returnDocument: 'after', upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );
  res.status(201).json(review.toJSON());
};

// @desc    People you blocked (Settings > Privacy)
// @route   GET /api/users/me/blocked
// @access  Private
export const getBlocked = async (req, res) => {
  const users = await User.find({ _id: { $in: req.user.blockedUsers } }).select('fullName profilePicUrl localityId showLocality');
  res.json({ items: users.map(userSummary) });
};

// @desc    Block someone. Also removes any connection or request with them and
//          takes their profile out of your Saved.
// @route   POST /api/users/:id/block
// @access  Private
export const blockUser = async (req, res) => {
  const other = await User.findById(req.params.id).select('_id');
  if (!other || String(other._id) === String(req.user._id)) {
    throw notFound('Person');
  }
  await Promise.all([
    User.updateOne({ _id: req.user._id }, { $addToSet: { blockedUsers: other._id } }),
    Connection.deleteMany({
      $or: [
        { fromUserId: req.user._id, toUserId: other._id },
        { fromUserId: other._id, toUserId: req.user._id },
      ],
    }),
    SavedItem.deleteMany({ userId: req.user._id, kind: 'profile', targetId: other._id }),
  ]);
  res.json({ userId: String(other._id), isBlocked: true });
};

// @desc    Unblock someone
// @route   DELETE /api/users/:id/block
// @access  Private
export const unblockUser = async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $pull: { blockedUsers: req.params.id } });
  res.json({ userId: req.params.id, isBlocked: false });
};

// @desc    Profiles you hid from Meet suggestions
// @route   GET /api/users/me/hidden
// @access  Private
export const getHidden = async (req, res) => {
  const users = await User.find({ _id: { $in: req.user.hiddenProfiles } }).select('fullName profilePicUrl localityId showLocality');
  res.json({ items: users.map(userSummary) });
};

// @desc    Hide someone from your Meet suggestions (they are not told)
// @route   POST /api/users/:id/hide
// @access  Private
export const hideUser = async (req, res) => {
  const other = await User.findById(req.params.id).select('_id');
  if (!other || String(other._id) === String(req.user._id)) {
    throw notFound('Person');
  }
  await User.updateOne({ _id: req.user._id }, { $addToSet: { hiddenProfiles: other._id } });
  res.json({ userId: String(other._id), isHidden: true });
};

// @desc    Show someone in your suggestions again
// @route   DELETE /api/users/:id/hide
// @access  Private
export const unhideUser = async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $pull: { hiddenProfiles: req.params.id } });
  res.json({ userId: req.params.id, isHidden: false });
};

// @desc    Delete your account and everything you posted (Settings > Delete account).
//          The app asks the user to type DELETE; the same word is required here.
// @route   DELETE /api/users/me
// @access  Private
export const deleteAccount = async (req, res) => {
  if (String(req.body?.confirm || '').trim().toUpperCase() !== 'DELETE') {
    throw badRequest('Type DELETE to confirm');
  }
  await deleteAccountData(req.user._id);
  res.json({ message: 'Your account and everything you posted have been deleted.' });
};
