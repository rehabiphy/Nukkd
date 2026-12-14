import User from '../models/User.js';
import {
  canRedeem,
  findReferrer,
  getLeaderboard,
  isMonthKey,
  monthKeyOf,
  previousMonthKey,
  referralSummary,
  startReferral,
} from '../services/referralService.js';
import { isBlockedBetween } from '../services/userService.js';
import { badRequest, conflict, forbidden } from '../utils/httpError.js';
import { presentPeople } from './connectionController.js';

// @desc    Refer & Grow: your code and link, how your referrals are doing,
//          your badges and whether you appear on the leaderboard
// @route   GET /api/referrals/me
// @access  Private
export const getMyReferrals = async (req, res) => {
  res.json(await referralSummary(req.user));
};

// @desc    Enter a friend's invite code after signing up (new accounts only).
//          Answers the new friend's card.
// @route   POST /api/referrals/redeem   { code }
// @access  Private
export const redeemCode = async (req, res) => {
  if (!canRedeem(req.user)) {
    throw forbidden(
      req.user.referredBy ? 'You have already joined with an invite code.' : 'Invite codes can only be entered in your first week on Nukkd.',
    );
  }
  const invalid = () => badRequest('This invite code is not valid.', { code: 'This invite code is not valid.' });
  const referrer = await findReferrer(req.body?.code);
  if (!referrer) {
    throw invalid();
  }
  if (String(referrer._id) === String(req.user._id)) {
    throw badRequest('You cannot use your own invite code.', { code: 'You cannot use your own invite code.' });
  }
  if (await isBlockedBetween(req.user, referrer._id)) {
    throw invalid();
  }
  // Only if no code was used in the meantime: one person refers each member.
  const claimed = await User.updateOne({ _id: req.user._id, referredBy: null }, { referredBy: referrer._id });
  if (!claimed.modifiedCount) {
    throw forbidden('You have already joined with an invite code.');
  }
  req.user.referredBy = referrer._id;
  if (!(await startReferral(req.user))) {
    throw conflict('Could not add this friend. Please try again.');
  }
  const [person] = await presentPeople([referrer], req.user);
  res.json(person);
};

// @desc    Agree, or stop agreeing, to appear on the leaderboard
// @route   PUT /api/referrals/leaderboard-consent   { optIn }
// @access  Private
export const setLeaderboardConsent = async (req, res) => {
  if (typeof req.body?.optIn !== 'boolean') {
    throw badRequest('Say whether to show you on the leaderboard.');
  }
  await User.updateOne({ _id: req.user._id }, { leaderboardOptIn: req.body.optIn });
  res.json({ leaderboardOptIn: req.body.optIn });
};

// @desc    The month's top referrers who agreed to appear, and where you stand.
//          month: this month or last (YYYY-MM); scope: city (default when
//          you have one) | all
// @route   GET /api/referrals/leaderboard?month&scope
// @access  Private
export const leaderboard = async (req, res) => {
  const current = monthKeyOf();
  const month = req.query.month || current;
  if (!isMonthKey(month) || ![current, previousMonthKey(current)].includes(month)) {
    throw badRequest('Choose this month or last month.');
  }
  res.json(await getLeaderboard(req.user, { month, scope: req.query.scope }));
};
