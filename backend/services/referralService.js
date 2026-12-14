import crypto from 'node:crypto';
import { REFERRAL_BADGES, TIME_ZONE } from '../config/catalog.js';
import Activity from '../models/Activity.js';
import Comment from '../models/Comment.js';
import Connection from '../models/Connection.js';
import Listing from '../models/Listing.js';
import Post from '../models/Post.js';
import Referral from '../models/Referral.js';
import Review from '../models/Review.js';
import Rsvp from '../models/Rsvp.js';
import Shop from '../models/Shop.js';
import User from '../models/User.js';
import { DAY } from '../utils/time.js';
import { notify } from './notificationService.js';
import { displayName, isBlockedBetween, userSummary } from './userService.js';

// Refer & Grow. Each person has an invite code to share. Someone who signs up
// with it becomes their friend straight away (sharing the code is the
// invitation) and the referral is "pending". It becomes "successful" once the
// new member has completed their profile and done something on Nukkd; an
// install or a sign-up alone earns nothing. Successful referrals earn badges
// (recognition only, never money or credits) and a place on the monthly
// leaderboard for those who agreed to appear on it. Ones that look suspicious
// are "held" for an admin to approve or reject.

// ---- Codes -------------------------------------------------------------------

// No 0/O or 1/I/L, so a code read aloud or typed from a screenshot still works.
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;

// An account that did not enter a code at sign-up can still enter one this
// long after joining. Later, a code someone shared once cannot be used to
// become their friend.
export const REDEEM_WINDOW_DAYS = 7;

export const INVITE_BASE_URL = 'https://nukkd.rehabiphy.com/';

// What people type: any case, spaces or dashes ("ab3-k9q").
export const normalizeReferralCode = (input) =>
  String(input || '')
    .toUpperCase()
    .replace(/[\s-]/g, '');

export const isReferralCode = (code) =>
  code.length === CODE_LENGTH && [...code].every((char) => CODE_ALPHABET.includes(char));

export const generateReferralCode = (randomBytes = crypto.randomBytes) =>
  [...randomBytes(CODE_LENGTH)].map((byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length]).join('');

export const inviteLink = (code) => `${INVITE_BASE_URL}?ref=${encodeURIComponent(code)}#download`;

// Whether `user` may still enter someone's code: once, in their first days.
export const canRedeem = (user, now = Date.now()) =>
  !user.referredBy &&
  !!user.createdAt &&
  now - new Date(user.createdAt).getTime() <= REDEEM_WINDOW_DAYS * DAY;

// The person a code belongs to, if it is a live account. Null otherwise.
export const findReferrer = async (input) => {
  const code = normalizeReferralCode(input);
  if (!isReferralCode(code)) {
    return null;
  }
  return User.findOne({ referralCode: code, isVerified: true, suspendedAt: null });
};

// The user's code, made the first time they ask for it.
export const ensureReferralCode = async (user) => {
  if (user.referralCode) {
    return user.referralCode;
  }
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = generateReferralCode();
    try {
      // Only if they still have none: two requests at once keep the first code.
      const updated = await User.findOneAndUpdate(
        { _id: user._id, referralCode: null },
        { $set: { referralCode: code } },
        { returnDocument: 'after' },
      ).select('referralCode');
      const saved = updated?.referralCode || (await User.findById(user._id).select('referralCode'))?.referralCode;
      if (saved) {
        user.referralCode = saved;
        return saved;
      }
    } catch (error) {
      // Another account has this code already: try another.
      if (error?.code !== 11000) {
        throw error;
      }
    }
  }
  throw new Error('Could not create an invite code. Please try again.');
};

// ---- Joining with a code ------------------------------------------------------

const referralTarget = { route: 'ReferAndGrow', params: {} };

// Makes the new member and the person who invited them friends, records the
// referral (pending) and tells the inviter. Call once the account is
// verified, with user.referredBy set. Never throws: a failed referral must not
// fail the sign-up. Resolves to true when they are friends.
export const startReferral = async (newUser) => {
  if (!newUser?.referredBy || String(newUser.referredBy) === String(newUser._id)) {
    return false;
  }
  try {
    const referrer = await User.findById(newUser.referredBy);
    if (!referrer || referrer.suspendedAt || (await isBlockedBetween(newUser, referrer._id))) {
      return false;
    }
    const pair = [
      { fromUserId: referrer._id, toUserId: newUser._id },
      { fromUserId: newUser._id, toUserId: referrer._id },
    ];
    const existing = await Connection.findOne({ status: { $ne: 'declined' }, $or: pair });
    if (existing && existing.status !== 'accepted') {
      existing.status = 'accepted';
      await existing.save();
    } else if (!existing) {
      await Connection.create({ ...pair[0], status: 'accepted' });
    }
    // One referral per new member, whoever's code came first.
    const created = await Referral.findOneAndUpdate(
      { referredId: newUser._id },
      { $setOnInsert: { referrerId: referrer._id, code: referrer.referralCode || '', status: 'pending' } },
      { upsert: true, returnDocument: 'before' },
    ).catch((error) => (error?.code === 11000 ? true : Promise.reject(error)));
    if (!created) {
      await notify(
        referrer._id,
        {
          type: 'referral',
          title: `${displayName(newUser)} joined Nukkd with your invite`,
          body: 'You are now friends. It becomes a successful referral once they complete their profile and get active.',
          target: { route: 'PublicProfile', params: { userId: String(newUser._id) } },
        },
        newUser._id,
      );
    }
    // Someone entering a code late may already be active.
    await checkReferral(newUser._id);
    return true;
  } catch (error) {
    console.error('Referral failed:', error.message);
    return false;
  }
};

// ---- When a referral counts -----------------------------------------------------

export const MIN_INTERESTS = 3;

// Name, at least 3 interests and where they live: what onboarding asks for.
export const isProfileComplete = (user) => {
  const interests = user.knownInterests ? user.knownInterests() : user.interests || [];
  return String(user.fullName || '').trim().length >= 2 && interests.length >= MIN_INTERESTS && !!(user.city || user.localityId);
};

// Something a neighbour would notice: a post, a comment, a listing, a game or
// event hosted or joined, a review, or a shop. Joining a group or messaging
// the person who invited them is one tap, so it does not count.
export const hasMeaningfulActivity = async (userId) => {
  const found = await Promise.all([
    Post.exists({ authorId: userId, moderationStatus: { $ne: 'removed' } }),
    Comment.exists({ authorId: userId }),
    Listing.exists({ sellerId: userId }),
    Activity.exists({ organiserId: userId }),
    Rsvp.exists({ userId, status: 'going' }),
    Review.exists({ authorId: userId }),
    Shop.exists({ ownerId: userId }),
  ]);
  return found.some(Boolean);
};

// More successful referrals than this in a day are checked by an admin.
export const DAILY_REFERRAL_LIMIT = 5;

// Why a referral that has just qualified should wait for an admin, or ''.
export const holdReasonFor = ({ sharedDevice = false, recentSuccesses = 0 } = {}) => {
  if (sharedDevice) {
    return 'Signed in on the same phone as the person who invited them.';
  }
  if (recentSuccesses >= DAILY_REFERRAL_LIMIT) {
    return `More than ${DAILY_REFERRAL_LIMIT} referrals became active in one day.`;
  }
  return '';
};

const tokensOf = (user) => new Set((user?.pushTokens || []).map((t) => t.token));

// Tells the inviter it counts, and about a badge they just reached.
export const announceSuccess = async (referral) => {
  const [referred, successes] = await Promise.all([
    User.findById(referral.referredId).select('fullName'),
    Referral.countDocuments({ referrerId: referral.referrerId, status: 'successful' }),
  ]);
  await notify(referral.referrerId, {
    type: 'referral',
    title: `${displayName(referred)} is active on Nukkd`,
    body: `Your referral counts. You have ${successes} successful ${successes === 1 ? 'referral' : 'referrals'}.`,
    target: referralTarget,
  });
  const badge = REFERRAL_BADGES.find((b) => b.threshold === successes);
  if (badge) {
    await notify(referral.referrerId, {
      type: 'referral',
      title: `You earned the ${badge.name} badge`,
      body: `${badge.threshold} ${badge.threshold === 1 ? 'neighbour' : 'neighbours'} joined Nukkd with your invite. Thank you for growing your neighbourhood.`,
      target: referralTarget,
    });
  }
};

// Moves a pending referral on when its member qualifies. Safe to call often:
// it does nothing until then, and only one call moves it.
// Resolves to the referral's status, or null when there is none pending.
export const checkReferral = async (referredId, now = new Date()) => {
  const referral = await Referral.findOne({ referredId, status: 'pending' });
  if (!referral) {
    return null;
  }
  const member = await User.findById(referredId).select('+pushTokens');
  if (!member || member.suspendedAt || !isProfileComplete(member) || !(await hasMeaningfulActivity(member._id))) {
    return 'pending';
  }
  const [referrer, recentSuccesses] = await Promise.all([
    User.findById(referral.referrerId).select('+pushTokens'),
    Referral.countDocuments({
      referrerId: referral.referrerId,
      status: { $in: ['successful', 'held'] },
      qualifiedAt: { $gte: new Date(now.getTime() - DAY) },
    }),
  ]);
  const theirs = tokensOf(referrer);
  const sharedDevice = [...tokensOf(member)].some((token) => theirs.has(token));
  const holdReason = holdReasonFor({ sharedDevice, recentSuccesses });
  const update = holdReason
    ? { status: 'held', qualifiedAt: now, holdReason }
    : { status: 'successful', qualifiedAt: now, successfulAt: now };
  const moved = await Referral.findOneAndUpdate({ _id: referral._id, status: 'pending' }, { $set: update }, { returnDocument: 'after' });
  if (!moved) {
    return (await Referral.findById(referral._id).select('status'))?.status || null;
  }
  if (moved.status === 'successful') {
    await announceSuccess(moved);
  }
  return moved.status;
};

// The inviter's pending referrals, checked when they open Refer & Grow.
export const checkPendingFor = async (referrerId) => {
  const pending = await Referral.find({ referrerId, status: 'pending' }).select('referredId').limit(50).lean();
  for (const { referredId } of pending) {
    await checkReferral(referredId);
  }
};

// ---- Badges -------------------------------------------------------------------

// Every badge, earned or not, from the times successful referrals counted
// (oldest first). Also the next one to aim for.
export const badgesFor = (successTimes = []) => {
  const times = [...successTimes].map((t) => new Date(t).getTime()).sort((a, b) => a - b);
  const badges = REFERRAL_BADGES.map((badge) => ({
    ...badge,
    earned: times.length >= badge.threshold,
    earnedAt: times.length >= badge.threshold ? times[badge.threshold - 1] : null,
  }));
  const next = REFERRAL_BADGES.find((badge) => times.length < badge.threshold);
  return {
    badges,
    current: [...badges].reverse().find((b) => b.earned) || null,
    next: next ? { ...next, remaining: next.threshold - times.length } : null,
  };
};

// The highest badge for `count` successful referrals, or null.
export const badgeForCount = (count) => [...REFERRAL_BADGES].reverse().find((b) => count >= b.threshold) || null;

// ---- Your Refer & Grow page -------------------------------------------------------

// Where a referral stands, as the inviter sees it.
const stepOf = (referral, member) => {
  if (referral.status !== 'pending') {
    return referral.status;
  }
  return member && isProfileComplete(member) ? 'activity' : 'profile';
};

export const referralSummary = async (user) => {
  const code = await ensureReferralCode(user);
  await checkPendingFor(user._id);
  const referrals = await Referral.find({ referrerId: user._id }).sort({ createdAt: -1 }).lean();
  const members = await User.find({ _id: { $in: referrals.map((r) => r.referredId) } }).select(
    'fullName profilePicUrl localityId showLocality interests city',
  );
  const byId = new Map(members.map((m) => [String(m._id), m]));
  const successful = referrals.filter((r) => r.status === 'successful');
  const count = (status) => referrals.filter((r) => r.status === status).length;
  return {
    code,
    link: inviteLink(code),
    canRedeem: canRedeem(user),
    leaderboardOptIn: !!user.leaderboardOptIn,
    stats: {
      invited: referrals.length,
      successful: successful.length,
      pending: count('pending') + count('held'),
      held: count('held'),
    },
    ...badgesFor(successful.map((r) => r.successfulAt)),
    referrals: referrals
      .filter((r) => byId.has(String(r.referredId)))
      .map((r) => ({
        id: String(r._id),
        user: userSummary(byId.get(String(r.referredId))),
        status: r.status,
        step: stepOf(r, byId.get(String(r.referredId))),
        joinedAt: new Date(r.createdAt).getTime(),
        successfulAt: r.successfulAt ? new Date(r.successfulAt).getTime() : null,
      })),
  };
};

// ---- Monthly leaderboard ------------------------------------------------------------

// How far `timeZone` is ahead of UTC at `date`, in milliseconds.
export const zoneOffset = (date, timeZone = TIME_ZONE) => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((p) => [p.type, Number(p.value)]),
  );
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
};

// "2026-12" for a date, in the neighbourhood's time zone.
export const monthKeyOf = (date = new Date(), timeZone = TIME_ZONE) => {
  const local = new Date(date.getTime() + zoneOffset(date, timeZone));
  return `${local.getUTCFullYear()}-${String(local.getUTCMonth() + 1).padStart(2, '0')}`;
};

export const isMonthKey = (key) => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(key || ''));

// The month before "2026-01" is "2025-12".
export const previousMonthKey = (key) => {
  const [year, month] = key.split('-').map(Number);
  return month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, '0')}`;
};

// The first moment of the month and of the next one, in the time zone.
export const monthBounds = (key, timeZone = TIME_ZONE) => {
  const [year, month] = key.split('-').map(Number);
  const startOf = (y, m) => {
    const guess = new Date(Date.UTC(y, m - 1, 1));
    return new Date(guess.getTime() - zoneOffset(guess, timeZone));
  };
  return { start: startOf(year, month), end: month === 12 ? startOf(year + 1, 1) : startOf(year, month + 1) };
};

export const LEADERBOARD_SIZE = 50;
export const LEADERBOARD_SCOPES = ['city', 'all'];

const sameCity = (a, b) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

// Orders the month's counts: most referrals first, then whoever got there
// first. Only live accounts that agreed to appear are listed, and with
// scope 'city' only people in `city`. Also where the viewer stands.
//   rows: [{ referrerId, count, lastAt }]; people: Map of id -> user
export const rankLeaderboard = (rows, people, { viewerId, scope = 'all', city = '', limit = LEADERBOARD_SIZE } = {}) => {
  const ordered = [...rows].sort((a, b) => b.count - a.count || new Date(a.lastAt) - new Date(b.lastAt));
  const eligible = ordered.filter((row) => {
    const person = people.get(String(row.referrerId));
    return person && !person.suspendedAt && (scope !== 'city' || sameCity(person.city, city));
  });
  const shown = eligible.filter((row) => people.get(String(row.referrerId)).leaderboardOptIn);
  const mine = eligible.find((row) => String(row.referrerId) === String(viewerId));
  const myIndex = shown.findIndex((row) => String(row.referrerId) === String(viewerId));
  return {
    entries: shown.slice(0, limit).map((row, index) => ({ rank: index + 1, referrerId: String(row.referrerId), count: row.count })),
    me: { count: mine?.count || 0, rank: myIndex === -1 ? null : myIndex + 1 },
  };
};

export const getLeaderboard = async (viewer, { month, scope } = {}) => {
  const key = isMonthKey(month) ? month : monthKeyOf();
  const where = LEADERBOARD_SCOPES.includes(scope) ? scope : viewer.city ? 'city' : 'all';
  const { start, end } = monthBounds(key);
  const rows = await Referral.aggregate([
    { $match: { status: 'successful', successfulAt: { $gte: start, $lt: end } } },
    { $group: { _id: '$referrerId', count: { $sum: 1 }, lastAt: { $max: '$successfulAt' } } },
  ]);
  const people = await User.find({ _id: { $in: rows.map((r) => r._id) } }).select(
    'fullName profilePicUrl localityId showLocality city leaderboardOptIn suspendedAt',
  );
  const byId = new Map(people.map((p) => [String(p._id), p]));
  const { entries, me } = rankLeaderboard(
    rows.map((r) => ({ referrerId: r._id, count: r.count, lastAt: r.lastAt })),
    byId,
    { viewerId: viewer._id, scope: where, city: viewer.city },
  );
  // Each person's badge comes from all their successful referrals, not just this month's.
  const totals = await Referral.aggregate([
    { $match: { status: 'successful', referrerId: { $in: entries.map((e) => byId.get(e.referrerId)._id) } } },
    { $group: { _id: '$referrerId', count: { $sum: 1 } } },
  ]);
  const totalOf = new Map(totals.map((t) => [String(t._id), t.count]));
  const badgeCard = (count) => {
    const badge = badgeForCount(count);
    return badge ? { id: badge.id, name: badge.name } : null;
  };
  return {
    month: key,
    scope: where,
    city: where === 'city' ? viewer.city || '' : '',
    entries: entries.map((e) => ({
      rank: e.rank,
      user: userSummary(byId.get(e.referrerId)),
      count: e.count,
      badge: badgeCard(totalOf.get(e.referrerId) || 0),
      isMe: e.referrerId === String(viewer._id),
    })),
    me: { ...me, optIn: !!viewer.leaderboardOptIn },
  };
};

// ---- Admin review -----------------------------------------------------------------

// approve: held or rejected -> successful. reject: anything else -> rejected
// (the friendship stays; it just does not count).
export const REVIEWABLE = { approve: ['held', 'rejected'], reject: ['pending', 'held', 'successful'] };

export const reviewReferral = async (referral, admin, decision, note = '', now = new Date()) => {
  const wasSuccessful = referral.status === 'successful';
  referral.set({
    status: decision === 'approve' ? 'successful' : 'rejected',
    reviewedBy: admin._id,
    reviewedAt: now,
    reviewNote: note,
    ...(decision === 'approve' ? { successfulAt: now, qualifiedAt: referral.qualifiedAt || now } : {}),
  });
  await referral.save();
  if (decision === 'approve' && !wasSuccessful) {
    await announceSuccess(referral);
  }
  return referral;
};
