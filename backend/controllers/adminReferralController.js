import mongoose from 'mongoose';
import { REFERRAL_STATUSES } from '../config/catalog.js';
import Admin from '../models/Admin.js';
import Referral from '../models/Referral.js';
import User from '../models/User.js';
import { logAction, readReason } from '../services/moderationService.js';
import { REVIEWABLE, reviewReferral } from '../services/referralService.js';
import { badRequest, notFound } from '../utils/httpError.js';
import { paged, pagination } from '../utils/query.js';

// Refer & Grow in the admin panel: referrals held as suspicious wait here
// for an admin to approve (it counts) or reject (it does not; the two stay
// friends).

// Times as epoch milliseconds, as the panel's other lists send them.
const ms = (date) => (date ? new Date(date).getTime() : null);

const person = (user) =>
  user
    ? { id: String(user._id), name: user.fullName || 'Unnamed', email: user.email || '', suspended: !!user.suspendedAt, joinedAt: ms(user.createdAt) }
    : null;

const presentReferrals = async (referrals) => {
  const userIds = referrals.flatMap((r) => [r.referrerId, r.referredId]).map(String);
  const adminIds = referrals.map((r) => r.reviewedBy && String(r.reviewedBy)).filter(Boolean);
  const [users, admins] = await Promise.all([
    User.find({ _id: { $in: [...new Set(userIds)] } }).select('fullName email suspendedAt createdAt').lean(),
    adminIds.length ? Admin.find({ _id: { $in: [...new Set(adminIds)] } }).select('name').lean() : [],
  ]);
  const userById = new Map(users.map((u) => [String(u._id), u]));
  const adminById = new Map(admins.map((a) => [String(a._id), a]));
  return referrals.map((r) => ({
    id: String(r._id),
    status: r.status,
    code: r.code,
    holdReason: r.holdReason || '',
    referrer: person(userById.get(String(r.referrerId))),
    referred: person(userById.get(String(r.referredId))),
    createdAt: ms(r.createdAt),
    qualifiedAt: ms(r.qualifiedAt),
    successfulAt: ms(r.successfulAt),
    reviewedAt: ms(r.reviewedAt),
    reviewNote: r.reviewNote || '',
    reviewer: r.reviewedBy ? adminById.get(String(r.reviewedBy))?.name || 'An admin' : null,
  }));
};

const labelOf = (row) => `${row.referrer?.name || 'Someone'} invited ${row.referred?.name || 'someone'}`;

// @desc    Referrals by status (held first by default), oldest first in the
//          held queue, newest first otherwise. Also the count of each status.
// @route   GET /api/admin/referrals?status=held|pending|successful|rejected|all&page
// @access  Admin
export const listReferrals = async (req, res) => {
  const status = req.query.status === 'all' || REFERRAL_STATUSES.includes(req.query.status) ? req.query.status : 'held';
  const filter = status === 'all' ? {} : { status };
  const page = pagination(req.query);
  const [docs, total, counts] = await Promise.all([
    Referral.find(filter)
      .sort({ [status === 'held' ? 'qualifiedAt' : 'createdAt']: status === 'held' ? 1 : -1 })
      .skip(page.skip)
      .limit(page.limit)
      .lean(),
    Referral.countDocuments(filter),
    Referral.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);
  const byStatus = Object.fromEntries(REFERRAL_STATUSES.map((s) => [s, 0]));
  counts.forEach((c) => {
    byStatus[c._id] = c.count;
  });
  res.json({ ...paged(await presentReferrals(docs), total, page), counts: { ...byStatus, all: Object.values(byStatus).reduce((a, b) => a + b, 0) } });
};

// @desc    Approve (it counts) or reject (it does not) a referral. Rejecting
//          needs a reason, kept in the activity log.
// @route   PATCH /api/admin/referrals/:id   { decision: 'approve' | 'reject', reason? }
// @access  Admin
export const reviewReferralDecision = async (req, res) => {
  const { decision } = req.body || {};
  if (!REVIEWABLE[decision]) {
    throw badRequest('Choose approve or reject.');
  }
  const referral = mongoose.isValidObjectId(req.params.id) ? await Referral.findById(req.params.id) : null;
  if (!referral) {
    throw notFound('Referral');
  }
  if (!REVIEWABLE[decision].includes(referral.status)) {
    throw badRequest(`A ${referral.status} referral cannot be ${decision === 'approve' ? 'approved' : 'rejected'}.`);
  }
  const reason = decision === 'reject' ? readReason(req.body) : String(req.body.reason || '').trim().slice(0, 300);
  await reviewReferral(referral, req.admin, decision, reason);
  const [row] = await presentReferrals([referral.toObject()]);
  await logAction(req.admin, {
    action: decision === 'approve' ? 'approve_referral' : 'reject_referral',
    kind: 'referrals',
    targetId: referral._id,
    label: labelOf(row),
    reason,
  });
  res.json(row);
};
