import mongoose from 'mongoose';
import { REPORT_REASONS, REPORT_STATUSES, REPORT_TARGET_TYPES } from '../config/catalog.js';
import Activity from '../models/Activity.js';
import Admin from '../models/Admin.js';
import AdminAction from '../models/AdminAction.js';
import Comment from '../models/Comment.js';
import Conversation from '../models/Conversation.js';
import Group from '../models/Group.js';
import Listing from '../models/Listing.js';
import Post from '../models/Post.js';
import Referral from '../models/Referral.js';
import Report from '../models/Report.js';
import Rsvp from '../models/Rsvp.js';
import Shop from '../models/Shop.js';
import ShopProduct from '../models/ShopProduct.js';
import User from '../models/User.js';
import { deleteAccountData } from '../services/accountService.js';
import {
  KINDS,
  KIND_FOR_REPORT,
  dateRange,
  findItem,
  kindConfig,
  listFilter,
  listSort,
  logAction,
  ownerCard,
  presentRows,
  readReason,
  removeItem,
  resolveReports,
  restorePost,
} from '../services/moderationService.js';
import { forgetSuspendedUsers } from '../services/userService.js';
import { badRequest, notFound } from '../utils/httpError.js';
import { paged, pagination, textMatch } from '../utils/query.js';

const isId = (id) => mongoose.isValidObjectId(String(id));
const adminName = (admin) => (admin ? { id: String(admin._id), name: admin.name, email: admin.email } : null);

// ---- Overview --------------------------------------------------------------

// @desc    Counts for the dashboard and the sidebar badges, and the latest
//          admin actions
// @route   GET /api/admin/overview
// @access  Admin
export const getOverview = async (req, res) => {
  const now = new Date();
  const [
    openReports,
    reportsByType,
    pendingShops,
    users,
    suspended,
    posts,
    removedPosts,
    comments,
    listings,
    shops,
    activities,
    upcoming,
    groups,
    heldReferrals,
    recent,
  ] = await Promise.all([
    Report.countDocuments({ status: 'open' }),
    Report.aggregate([{ $match: { status: 'open' } }, { $group: { _id: '$targetType', count: { $sum: 1 } } }]),
    Shop.countDocuments({ verification: 'pending' }),
    User.countDocuments(),
    User.countDocuments({ suspendedAt: { $ne: null } }),
    Post.countDocuments(),
    Post.countDocuments({ moderationStatus: 'removed' }),
    Comment.countDocuments(),
    Listing.countDocuments(),
    Shop.countDocuments(),
    Activity.countDocuments(),
    Activity.countDocuments({ visibility: 'public', endAt: { $gte: now } }),
    Group.countDocuments(),
    Referral.countDocuments({ status: 'held' }),
    presentActions(await AdminAction.find().sort({ createdAt: -1 }).limit(10)),
  ]);
  res.json({
    reports: { open: openReports, byType: Object.fromEntries(reportsByType.map((r) => [r._id, r.count])) },
    shops: { total: shops, pending: pendingShops },
    users: { total: users, suspended },
    posts: { total: posts, removed: removedPosts },
    comments: { total: comments },
    listings: { total: listings },
    activities: { total: activities, upcoming },
    groups: { total: groups },
    referrals: { held: heldReferrals },
    recentActions: recent,
  });
};

// ---- Content ---------------------------------------------------------------

// @desc    Any kind of content, filtered. Common filters: q, city, localityId,
//          from, to (YYYY-MM-DD), ownerId, reported (only items with open
//          reports), sort (newest | oldest). Each kind adds its own: status,
//          type, category, groupId, postId (see services/moderationService.js).
// @route   GET /api/admin/content/:kind   kind: posts | comments | listings | shops | activities | groups | users
// @access  Admin
export const listContent = async (req, res) => {
  const { kind } = req.params;
  const config = kindConfig(kind);
  const filter = await listFilter(kind, req.query);
  const page = pagination(req.query);
  const [docs, total] = await Promise.all([
    config.model.find(filter).select(config.select || '').sort(listSort(req.query.sort)).skip(page.skip).limit(page.limit),
    config.model.countDocuments(filter),
  ]);
  res.json(paged(await presentRows(kind, docs), total, page));
};

// Reports, newest first, with who sent them and who resolved them.
const presentReports = async (reports, { withTarget = true } = {}) => {
  const reporterIds = [...new Set(reports.map((r) => String(r.reporterId)))];
  const adminIds = [...new Set(reports.map((r) => r.resolvedBy && String(r.resolvedBy)).filter(Boolean))];
  const [reporters, admins] = await Promise.all([
    User.find({ _id: { $in: reporterIds } }).select('fullName email phone profilePicUrl suspendedAt').lean(),
    adminIds.length ? Admin.find({ _id: { $in: adminIds } }).select('name email').lean() : [],
  ]);
  const reporterById = new Map(reporters.map((u) => [String(u._id), u]));
  const adminById = new Map(admins.map((a) => [String(a._id), a]));

  // The reported things, loaded once per kind.
  const targets = new Map();
  const openCounts = new Map();
  if (withTarget) {
    const byType = new Map();
    reports.forEach((r) => byType.set(r.targetType, [...(byType.get(r.targetType) || []), r.targetId]));
    await Promise.all(
      [...byType.entries()].map(async ([type, ids]) => {
        const valid = [...new Set(ids)].filter(isId);
        if (type === 'conversation') {
          const chats = await Conversation.find({ _id: { $in: valid } }).lean();
          const people = await User.find({ _id: { $in: chats.flatMap((c) => c.memberIds) } })
            .select('fullName email phone profilePicUrl suspendedAt')
            .lean();
          const personById = new Map(people.map((u) => [String(u._id), u]));
          chats.forEach((chat) =>
            targets.set(`${type}:${chat._id}`, {
              id: String(chat._id),
              kind: 'conversation',
              title: 'Private chat',
              members: chat.memberIds.map((id) => ownerCard(personById.get(String(id)))).filter(Boolean),
            }),
          );
        } else if (KIND_FOR_REPORT[type]) {
          const kind = KIND_FOR_REPORT[type];
          const config = KINDS[kind];
          const docs = await config.model.find({ _id: { $in: valid } }).select(config.select || '');
          (await presentRows(kind, docs)).forEach((row) => targets.set(`${type}:${row.id}`, row));
        }
        const counts = await Report.aggregate([
          { $match: { targetType: type, targetId: { $in: [...new Set(ids)] }, status: 'open' } },
          { $group: { _id: '$targetId', count: { $sum: 1 } } },
        ]);
        counts.forEach((c) => openCounts.set(`${type}:${c._id}`, c.count));
      }),
    );
  }

  return reports.map((r) => {
    const key = `${r.targetType}:${r.targetId}`;
    return {
      id: String(r._id),
      targetType: r.targetType,
      targetId: r.targetId,
      targetKind: KIND_FOR_REPORT[r.targetType] || r.targetType,
      reason: r.reason,
      details: r.details || '',
      status: r.status,
      action: r.action || null,
      adminNote: r.adminNote || '',
      createdAt: r.createdAt ? new Date(r.createdAt).getTime() : null,
      resolvedAt: r.resolvedAt ? new Date(r.resolvedAt).getTime() : null,
      resolvedBy: r.resolvedBy ? adminName(adminById.get(String(r.resolvedBy))) : null,
      reporter: ownerCard(reporterById.get(String(r.reporterId))),
      ...(withTarget ? { target: targets.get(key) || null, openCount: openCounts.get(key) || 0 } : {}),
    };
  });
};

// What else the panel shows for one item, by kind.
const DETAILS = {
  posts: async (post) => {
    const [comments, group, removedBy] = await Promise.all([
      Comment.find({ postId: post._id }).sort({ createdAt: 1 }).limit(100),
      post.groupId ? Group.findById(post.groupId).select('name').lean() : null,
      post.removedBy ? Admin.findById(post.removedBy).select('name email').lean() : null,
    ]);
    return {
      postType: post.type,
      pollOptions: post.pollOptions || null,
      likeCount: (post.likedBy || []).length,
      group: group ? { id: String(group._id), name: group.name } : null,
      removedAt: post.removedAt ? post.removedAt.getTime() : null,
      removedReason: post.removedReason || '',
      removedBy: adminName(removedBy),
      comments: await presentRows('comments', comments),
    };
  },
  comments: async (comment) => {
    const post = await Post.findById(comment.postId);
    return { post: post ? (await presentRows('posts', [post]))[0] : null };
  },
  listings: async (listing) => ({
    images: listing.images || [],
    price: listing.price,
    condition: listing.condition,
    negotiable: !!listing.negotiable,
  }),
  shops: async (shop) => ({
    photos: shop.photos?.length ? shop.photos : shop.coverUri ? [shop.coverUri] : [],
    address: shop.address,
    verificationNote: shop.verificationNote || '',
    productCount: await ShopProduct.countDocuments({ shopId: shop._id }),
  }),
  activities: async (activity) => ({
    startAt: activity.startAt?.getTime() || null,
    endAt: activity.endAt?.getTime() || null,
    venue: activity.place?.name || activity.venue || '',
    address: activity.place?.address || '',
    capacity: activity.capacity,
    fee: activity.fee,
    goingCount: await Rsvp.countDocuments({ activityId: activity._id, status: 'going' }),
  }),
  groups: async (group) => {
    const posts = await Post.find({ groupId: group._id }).sort({ createdAt: -1 }).limit(20);
    return { memberCount: (group.members || []).length, posts: await presentRows('posts', posts) };
  },
  users: async (user) => {
    const id = user._id;
    const [posts, comments, listings, shops, activities, groups, reportsAgainst, reportsMade] = await Promise.all([
      Post.countDocuments({ authorId: id }),
      Comment.countDocuments({ authorId: id }),
      Listing.countDocuments({ sellerId: id }),
      Shop.countDocuments({ ownerId: id }),
      Activity.countDocuments({ organiserId: id }),
      Group.countDocuments({ createdBy: id }),
      Report.countDocuments({ targetType: 'user', targetId: String(id) }),
      Report.countDocuments({ reporterId: id }),
    ]);
    return {
      account: {
        email: user.email || null,
        phone: user.phone || null,
        city: user.city || '',
        state: user.state || '',
        signIn: user.authProvider,
        verified: !!user.isVerified,
        joinedAt: user.createdAt?.getTime() || null,
        suspendedAt: user.suspendedAt?.getTime() || null,
        suspendedReason: user.suspendedReason || '',
      },
      counts: { posts, comments, listings, shops, activities, groups, reportsAgainst, reportsMade },
    };
  },
};

// @desc    One item: its row, the kind's details and every report about it
// @route   GET /api/admin/content/:kind/:id
// @access  Admin
export const getContent = async (req, res) => {
  const { kind, id } = req.params;
  const config = kindConfig(kind);
  const doc = await findItem(kind, id);
  const [[row], details, reports] = await Promise.all([
    presentRows(kind, [doc]),
    DETAILS[kind](doc),
    Report.find({ targetType: config.reportType, targetId: String(doc._id) }).sort({ createdAt: -1 }).limit(50).lean(),
  ]);
  res.json({ ...row, details, reports: await presentReports(reports, { withTarget: false }) });
};

// @desc    Remove an item, with a reason the owner is told. Posts are hidden
//          (and can be restored); everything else is deleted. Open reports
//          about it are closed.
// @route   DELETE /api/admin/content/:kind/:id   { reason }
// @access  Admin
export const removeContent = async (req, res) => {
  const reason = readReason(req.body);
  res.json(await removeItem(req.params.kind, req.params.id, { admin: req.admin, reason }));
};

// @desc    Put a removed post back
// @route   POST /api/admin/content/posts/:id/restore
// @access  Admin
export const restoreContent = async (req, res) => {
  res.json(await restorePost(req.params.id, { admin: req.admin }));
};

// ---- Users -----------------------------------------------------------------

// @desc    Suspend an account: it cannot sign in, and everything it posted is
//          hidden from everyone until it is restored. Closes reports about it,
//          and with reportId (suspending from a report about their post,
//          listing...) the reports about that thing too.
// @route   POST /api/admin/users/:id/suspend   { reason, reportId? }
// @access  Admin
export const suspendUser = async (req, res) => {
  const reason = readReason(req.body);
  const user = await findItem('users', req.params.id);
  user.set({ suspendedAt: new Date(), suspendedReason: reason });
  await user.save();
  forgetSuspendedUsers();
  const [row] = await presentRows('users', [user]);
  const fromReport = req.body.reportId && isId(req.body.reportId) ? await Report.findById(req.body.reportId).lean() : null;
  await Promise.all([
    resolveReports('user', user._id, req.admin, 'suspended', reason),
    fromReport ? resolveReports(fromReport.targetType, fromReport.targetId, req.admin, 'suspended', reason) : null,
    logAction(req.admin, { action: 'suspend', kind: 'users', targetId: user._id, label: row.title, reason }),
  ]);
  res.json(row);
};

// @desc    Restore a suspended account
// @route   POST /api/admin/users/:id/unsuspend
// @access  Admin
export const unsuspendUser = async (req, res) => {
  const user = await findItem('users', req.params.id);
  user.set({ suspendedAt: null, suspendedReason: '' });
  await user.save();
  forgetSuspendedUsers();
  const [row] = await presentRows('users', [user]);
  await logAction(req.admin, { action: 'unsuspend', kind: 'users', targetId: user._id, label: row.title });
  res.json(row);
};

// @desc    Delete an account and everything it posted, for good. The admin
//          types DELETE to confirm, as people do in the app.
// @route   DELETE /api/admin/users/:id   { confirm: 'DELETE', reason }
// @access  Admin
export const deleteUser = async (req, res) => {
  if (String(req.body?.confirm || '').trim().toUpperCase() !== 'DELETE') {
    throw badRequest('Type DELETE to confirm', { confirm: 'Type DELETE to confirm.' });
  }
  const reason = readReason(req.body);
  const user = await findItem('users', req.params.id);
  const [row] = await presentRows('users', [user]);
  await deleteAccountData(user._id);
  forgetSuspendedUsers();
  await Promise.all([
    resolveReports('user', user._id, req.admin, 'deleted', reason),
    logAction(req.admin, { action: 'delete_user', kind: 'users', targetId: user._id, label: row.title, reason }),
  ]);
  res.json({ ...row, status: 'deleted', removed: true });
};

// ---- Reports ---------------------------------------------------------------

// @desc    Reports. Open ones come oldest first (the queue); the rest newest
//          first. Filters: status (open | actioned | dismissed | all),
//          targetType, reason, q (in the details), from, to.
// @route   GET /api/admin/reports
// @access  Admin
export const listReports = async (req, res) => {
  const status = req.query.status === 'all' ? null : req.query.status || 'open';
  if (status && !REPORT_STATUSES.includes(status)) {
    throw badRequest('Unknown status');
  }
  const filter = {
    ...(status ? { status } : {}),
    ...(REPORT_TARGET_TYPES.includes(req.query.targetType) ? { targetType: req.query.targetType } : {}),
    ...(REPORT_REASONS.includes(req.query.reason) ? { reason: req.query.reason } : {}),
    ...textMatch(req.query.q, ['details', 'targetId']),
    ...dateRange(req.query.from, req.query.to),
  };
  const page = pagination(req.query);
  const sort = status === 'open' ? { createdAt: 1 } : { createdAt: -1 };
  const [reports, total] = await Promise.all([
    Report.find(filter).sort(sort).skip(page.skip).limit(page.limit).lean(),
    Report.countDocuments(filter),
  ]);
  res.json(paged(await presentReports(reports), total, page));
};

// @desc    One report, with the reported thing and every report about it
// @route   GET /api/admin/reports/:id
// @access  Admin
export const getReport = async (req, res) => {
  const report = isId(req.params.id) ? await Report.findById(req.params.id).lean() : null;
  if (!report) {
    throw notFound('Report');
  }
  const [item] = await presentReports([report]);
  const others = await Report.find({ targetType: report.targetType, targetId: report.targetId, _id: { $ne: report._id } })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  res.json({ ...item, otherReports: await presentReports(others, { withTarget: false }) });
};

// @desc    Dismiss a report (nothing wrong found), or open it again. With
//          allOnTarget, every open report about the same thing is dismissed.
// @route   PATCH /api/admin/reports/:id   { status: 'dismissed' | 'open', note, allOnTarget }
// @access  Admin
export const updateReport = async (req, res) => {
  const { status } = req.body || {};
  if (!['dismissed', 'open'].includes(status)) {
    throw badRequest('Choose dismiss or reopen');
  }
  const report = isId(req.params.id) ? await Report.findById(req.params.id) : null;
  if (!report) {
    throw notFound('Report');
  }
  const note = String(req.body.note || '').trim().slice(0, 300);
  const resolved =
    status === 'dismissed'
      ? { status, action: 'dismissed', adminNote: note, resolvedBy: req.admin._id, resolvedAt: new Date() }
      : { status, action: null, adminNote: '', resolvedBy: null, resolvedAt: null };
  if (status === 'dismissed' && req.body.allOnTarget) {
    await Report.updateMany({ targetType: report.targetType, targetId: report.targetId, status: 'open' }, { $set: resolved });
  }
  report.set(resolved);
  await report.save();
  await logAction(req.admin, {
    action: status === 'dismissed' ? 'dismiss_report' : 'reopen_report',
    kind: 'reports',
    targetId: report._id,
    label: `${report.targetType} reported for ${report.reason}`,
    reason: note,
  });
  const [item] = await presentReports([report.toObject()]);
  res.json(item);
};

// ---- Activity log ----------------------------------------------------------

async function presentActions(actions) {
  const admins = await Admin.find({ _id: { $in: [...new Set(actions.map((a) => String(a.adminId)))] } })
    .select('name email')
    .lean();
  const byId = new Map(admins.map((a) => [String(a._id), a]));
  return actions.map((a) => ({ ...a.toJSON(), admin: adminName(byId.get(String(a.adminId))) }));
}

// @desc    What admins did, newest first. Filters: kind, action, adminId, from, to.
// @route   GET /api/admin/actions
// @access  Admin
export const listActions = async (req, res) => {
  const filter = {
    ...(req.query.kind ? { kind: String(req.query.kind) } : {}),
    ...(req.query.action ? { action: String(req.query.action) } : {}),
    ...(req.query.adminId && isId(req.query.adminId) ? { adminId: req.query.adminId } : {}),
    ...dateRange(req.query.from, req.query.to),
  };
  const page = pagination(req.query);
  const [actions, total] = await Promise.all([
    AdminAction.find(filter).sort({ createdAt: -1 }).skip(page.skip).limit(page.limit),
    AdminAction.countDocuments(filter),
  ]);
  res.json(paged(await presentActions(actions), total, page));
};
