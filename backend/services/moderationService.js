import mongoose from 'mongoose';
import {
  ACTIVITY_CATEGORIES,
  GAME_CATEGORIES,
  INTERESTS,
  LISTING_CATEGORIES,
  LISTING_STATUSES,
  MODERATION_STATUSES,
  POST_TYPES,
  SHOP_CATEGORIES,
  SHOP_VERIFICATION,
} from '../config/catalog.js';
import Activity from '../models/Activity.js';
import AdminAction from '../models/AdminAction.js';
import Comment from '../models/Comment.js';
import Group from '../models/Group.js';
import Listing from '../models/Listing.js';
import Locality from '../models/Locality.js';
import Post from '../models/Post.js';
import Report from '../models/Report.js';
import Review from '../models/Review.js';
import Rsvp from '../models/Rsvp.js';
import SavedItem from '../models/SavedItem.js';
import Shop from '../models/Shop.js';
import ShopProduct from '../models/ShopProduct.js';
import User from '../models/User.js';
import { badRequest, notFound } from '../utils/httpError.js';
import { textMatch } from '../utils/query.js';
import { notify } from './notificationService.js';
import { displayName } from './userService.js';

// Everything the admin panel can see, filter and remove. Each kind says
// where it lives, who owns it, what reports call it, how its filters map to
// a query and how a row in the panel shows it.

const MIN_REASON = 5;
const MAX_REASON = 300;

// The reason an admin gives for removing or suspending. The owner sees it.
export const readReason = (body = {}) => {
  const reason = String(body.reason || '').trim();
  if (reason.length < MIN_REASON) {
    throw badRequest('Give a reason', { reason: `Say why (at least ${MIN_REASON} characters). The owner sees it.` });
  }
  if (reason.length > MAX_REASON) {
    throw badRequest('The reason is too long', { reason: `Keep it under ${MAX_REASON} characters.` });
  }
  return reason;
};

const isId = (id) => mongoose.isValidObjectId(String(id));
const snippet = (text, max = 90) => {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
};
const toMs = (date) => (date ? new Date(date).getTime() : null);

// "2026-12-01" -> start of that day; with endOfDay, its last millisecond.
export const dayBound = (value, endOfDay = false) => {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
    return null;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return endOfDay ? new Date(date.getTime() + 24 * 60 * 60 * 1000 - 1) : date;
};

export const dateRange = (from, to, field = 'createdAt') => {
  const start = dayBound(from);
  const end = dayBound(to, true);
  if (!start && !end) {
    return {};
  }
  return { [field]: { ...(start ? { $gte: start } : {}), ...(end ? { $lte: end } : {}) } };
};

const oneOf = (value, allowed) => (allowed.includes(value) ? value : null);

// ---- Kinds -----------------------------------------------------------------

const POST_LABELS = {
  discussion: 'Update',
  announcement: 'Alert',
  question: 'Question',
  recommendation: 'Tip',
  poll: 'Poll',
  image: 'Photo',
};

export const KINDS = {
  posts: {
    label: 'Post',
    model: Post,
    reportType: 'post',
    owner: 'authorId',
    search: ['text'],
    filters: (q) => ({
      ...(oneOf(q.type, POST_TYPES) ? { type: q.type } : {}),
      ...(oneOf(q.status, MODERATION_STATUSES) ? { moderationStatus: q.status } : {}),
      ...(q.groupId && isId(q.groupId) ? { groupId: q.groupId } : {}),
    }),
    row: (doc) => ({
      title: snippet(doc.text),
      text: doc.text,
      imageUri: doc.imageUri || null,
      status: doc.moderationStatus,
      meta: [POST_LABELS[doc.type] || doc.type, `${(doc.likedBy || []).length} likes`, doc.groupId ? 'In a group' : null],
    }),
  },
  comments: {
    label: 'Comment',
    model: Comment,
    reportType: 'comment',
    owner: 'authorId',
    search: ['text'],
    noLocality: true,
    filters: (q) => ({ ...(q.postId && isId(q.postId) ? { postId: q.postId } : {}) }),
    row: (doc) => ({
      title: snippet(doc.text),
      text: doc.text,
      imageUri: null,
      status: 'visible',
      meta: [doc.parentId ? 'Reply' : 'Comment'],
    }),
  },
  listings: {
    label: 'Listing',
    model: Listing,
    reportType: 'listing',
    owner: 'sellerId',
    search: ['title', 'description', 'subcategory'],
    filters: (q) => ({
      ...(oneOf(q.status, LISTING_STATUSES) ? { status: q.status } : {}),
      ...(oneOf(q.category, LISTING_CATEGORIES) ? { category: q.category } : {}),
    }),
    row: (doc) => ({
      title: doc.title,
      text: doc.description,
      imageUri: doc.images?.[0] || null,
      status: doc.status,
      meta: [doc.category, `₹${Number(doc.price || 0).toLocaleString('en-IN')}`, doc.condition],
    }),
  },
  shops: {
    label: 'Shop',
    model: Shop,
    reportType: 'shop',
    owner: 'ownerId',
    search: ['name', 'description', 'address'],
    filters: (q) => ({
      ...(oneOf(q.status, SHOP_VERIFICATION) ? { verification: q.status } : {}),
      ...(oneOf(q.category, SHOP_CATEGORIES) ? { category: q.category } : {}),
    }),
    row: (doc) => ({
      title: doc.name,
      text: doc.description,
      imageUri: doc.coverUri || doc.photos?.[0] || null,
      status: doc.verification,
      meta: [doc.category, snippet(doc.address, 60)],
    }),
  },
  activities: {
    label: 'Activity',
    model: Activity,
    reportType: 'activity',
    owner: 'organiserId',
    search: ['title', 'description', 'venue', 'place.name'],
    filters: (q) => {
      const now = new Date();
      const filter = {};
      if (oneOf(q.category, ACTIVITY_CATEGORIES)) filter.category = q.category;
      if (q.type === 'game') filter.category = filter.category || { $in: GAME_CATEGORIES };
      if (q.type === 'event') filter.category = filter.category || { $nin: GAME_CATEGORIES };
      if (q.status === 'cancelled') filter.visibility = 'cancelled';
      if (q.status === 'upcoming') Object.assign(filter, { visibility: 'public', endAt: { $gte: now } });
      if (q.status === 'past') Object.assign(filter, { visibility: 'public', endAt: { $lt: now } });
      return filter;
    },
    row: (doc) => ({
      title: doc.title,
      text: doc.description,
      imageUri: doc.coverUri || null,
      status: doc.visibility === 'cancelled' ? 'cancelled' : doc.endAt < new Date() ? 'past' : 'upcoming',
      meta: [
        doc.category,
        doc.startAt ? new Date(doc.startAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : null,
        doc.place?.name || doc.venue || null,
      ],
    }),
  },
  groups: {
    label: 'Group',
    model: Group,
    reportType: 'group',
    owner: 'createdBy',
    search: ['name', 'description'],
    filters: (q) => ({ ...(oneOf(q.category, INTERESTS) ? { interestId: q.category } : {}) }),
    row: (doc) => ({
      title: doc.name,
      text: doc.description,
      imageUri: doc.coverUri || null,
      status: 'active',
      meta: [doc.interestId, `${(doc.members || []).length} members`],
    }),
  },
  users: {
    label: 'User',
    model: User,
    reportType: 'user',
    owner: '_id',
    search: ['fullName', 'email', 'phone', 'bio'],
    select: '-password -otp -otpExpires -pushTokens',
    filters: (q) => {
      if (q.status === 'suspended') return { suspendedAt: { $ne: null } };
      if (q.status === 'not_verified') return { suspendedAt: null, isVerified: false };
      if (q.status === 'active') return { suspendedAt: null, isVerified: true };
      return {};
    },
    row: (doc) => ({
      title: displayName(doc),
      text: doc.bio || '',
      imageUri: doc.profilePicUrl || null,
      status: doc.suspendedAt ? 'suspended' : doc.isVerified ? 'active' : 'not_verified',
      meta: [doc.email || null, doc.phone || null, doc.city || null],
    }),
  },
};

// Report target types the app sends -> panel kinds. A chat has no page of its
// own in the panel; its reports are handled through the people in it.
export const KIND_FOR_REPORT = Object.fromEntries(
  Object.entries(KINDS).map(([kind, config]) => [config.reportType, kind]),
);

export const kindConfig = (kind) => {
  const config = KINDS[kind];
  if (!config) {
    throw notFound('That kind of content');
  }
  return config;
};

// ---- Lists -----------------------------------------------------------------

// The Mongo filter for a panel list: the kind's own filters plus the common
// ones (q, localityId, from, to, ownerId, reported).
export const listFilter = async (kind, query = {}) => {
  const config = kindConfig(kind);
  const filter = { ...config.filters(query), ...dateRange(query.from, query.to) };
  const and = [];
  const search = textMatch(query.q, config.search);
  if (search.$or) {
    // An id pasted into the search finds that item.
    if (isId(query.q.trim())) search.$or.push({ _id: query.q.trim() });
    and.push(search);
  }
  if (query.ownerId && isId(query.ownerId) && config.owner !== '_id') {
    filter[config.owner] = query.ownerId;
  }
  if (!config.noLocality && query.localityId) {
    filter.localityId = String(query.localityId);
  }
  if (query.reported === 'true' || query.reported === '1') {
    const ids = await Report.distinct('targetId', { targetType: config.reportType, status: 'open' });
    filter._id = { $in: ids.filter(isId) };
  }
  if (and.length) filter.$and = and;
  return filter;
};

const SORTS = { newest: { createdAt: -1 }, oldest: { createdAt: 1 } };
export const listSort = (sort) => SORTS[sort] || SORTS.newest;

// Open reports per target id, for a page of rows.
const openReportCounts = async (reportType, ids) => {
  if (!reportType || !ids.length) {
    return new Map();
  }
  const rows = await Report.aggregate([
    { $match: { targetType: reportType, targetId: { $in: ids.map(String) }, status: 'open' } },
    { $group: { _id: '$targetId', count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [r._id, r.count]));
};

// Who owns each row: name and contact details, for the admin's eyes only.
export const ownerCard = (user) =>
  user
    ? {
        id: String(user._id),
        name: displayName(user),
        email: user.email || null,
        phone: user.phone || null,
        avatarUri: user.profilePicUrl || null,
        suspended: !!user.suspendedAt,
      }
    : null;

// Rows as the panel lists them: { id, kind, title, text, imageUri, status,
// meta, owner, localityName, createdAt, reportCount }.
export const presentRows = async (kind, docs) => {
  const config = kindConfig(kind);
  const ownerIds = config.owner === '_id' ? [] : [...new Set(docs.map((d) => String(d[config.owner])).filter(Boolean))];
  const localityIds = [...new Set(docs.map((d) => d.localityId).filter(Boolean))];
  const [owners, localities, reports] = await Promise.all([
    ownerIds.length ? User.find({ _id: { $in: ownerIds } }).select('fullName email phone profilePicUrl suspendedAt').lean() : [],
    localityIds.length ? Locality.find({ _id: { $in: localityIds } }).select('name city').lean() : [],
    openReportCounts(config.reportType, docs.map((d) => d._id)),
  ]);
  const ownerById = new Map(owners.map((u) => [String(u._id), u]));
  const localityById = new Map(localities.map((l) => [l._id, l]));
  return docs.map((doc) => {
    const locality = localityById.get(doc.localityId);
    const row = config.row(doc);
    return {
      id: String(doc._id),
      kind,
      ...row,
      meta: row.meta.filter(Boolean),
      owner: config.owner === '_id' ? ownerCard(doc) : ownerCard(ownerById.get(String(doc[config.owner]))),
      localityName: locality ? `${locality.name}, ${locality.city}` : doc.city || null,
      createdAt: toMs(doc.createdAt),
      reportCount: reports.get(String(doc._id)) || 0,
    };
  });
};

export const findItem = async (kind, id) => {
  const config = kindConfig(kind);
  const doc = isId(id) ? await config.model.findById(id).select(config.select || '') : null;
  if (!doc) {
    throw notFound(config.label);
  }
  return doc;
};

// ---- Actions ---------------------------------------------------------------

export const logAction = (admin, { action, kind, targetId, label = '', reason = '' }) =>
  AdminAction.create({
    adminId: admin._id,
    action,
    kind,
    targetId: String(targetId),
    label: snippet(label, 160),
    reason,
  }).catch((error) => console.error('Could not log the admin action:', error.message));

// Closes every open report about a target once an admin has acted on it.
export const resolveReports = (reportType, targetId, admin, action, note = '') =>
  reportType
    ? Report.updateMany(
        { targetType: reportType, targetId: String(targetId), status: 'open' },
        { $set: { status: 'actioned', action, adminNote: note, resolvedBy: admin._id, resolvedAt: new Date() } },
      )
    : null;

const tellOwner = (userId, what, reason) =>
  notify(userId, {
    type: 'moderation',
    title: `Your ${what} was removed`,
    body: `Nukkd's team removed it: ${reason}`,
    target: null,
  });

// What removing each kind does. Posts are hidden and can be restored; the
// rest are deleted with what hangs off them (saved items, RSVPs, products).
const REMOVERS = {
  posts: async (post, { admin, reason }) => {
    post.set({ moderationStatus: 'removed', removedAt: new Date(), removedReason: reason, removedBy: admin._id });
    await post.save();
    tellOwner(post.authorId, 'post', reason);
  },
  comments: async (comment, { reason }) => {
    await Comment.deleteMany({ $or: [{ _id: comment._id }, { parentId: comment._id }] });
    tellOwner(comment.authorId, 'comment', reason);
  },
  listings: async (listing, { reason }) => {
    await Promise.all([listing.deleteOne(), SavedItem.deleteMany({ kind: 'listing', targetId: listing._id })]);
    tellOwner(listing.sellerId, `listing "${snippet(listing.title, 40)}"`, reason);
  },
  shops: async (shop, { reason }) => {
    await Promise.all([
      shop.deleteOne(),
      ShopProduct.deleteMany({ shopId: shop._id }),
      Review.deleteMany({ targetType: 'shop', targetId: shop._id }),
      SavedItem.deleteMany({ kind: 'shop', targetId: shop._id }),
    ]);
    tellOwner(shop.ownerId, `shop "${snippet(shop.name, 40)}"`, reason);
  },
  activities: async (activity, { reason }) => {
    const going = await Rsvp.find({ activityId: activity._id, status: 'going' }).select('userId').lean();
    await Promise.all([
      activity.deleteOne(),
      Rsvp.deleteMany({ activityId: activity._id }),
      SavedItem.deleteMany({ kind: 'activity', targetId: activity._id }),
    ]);
    tellOwner(activity.organiserId, `activity "${snippet(activity.title, 40)}"`, reason);
    going.forEach((r) =>
      notify(r.userId, {
        type: 'activity',
        title: `${snippet(activity.title, 60)} was removed`,
        body: 'It was taken down by Nukkd’s team and will not take place on Nukkd.',
        target: null,
      }),
    );
  },
  groups: async (group, { admin, reason }) => {
    await Promise.all([
      group.deleteOne(),
      Post.updateMany(
        { groupId: group._id, moderationStatus: { $ne: 'removed' } },
        { $set: { moderationStatus: 'removed', removedAt: new Date(), removedReason: `Group removed: ${reason}`, removedBy: admin._id } },
      ),
    ]);
    tellOwner(group.createdBy, `group "${snippet(group.name, 40)}"`, reason);
  },
};

// Removes one item, closes its reports and logs it. Returns its last row.
export const removeItem = async (kind, id, { admin, reason }) => {
  if (kind === 'users') {
    throw badRequest('Suspend or delete the account instead');
  }
  const config = kindConfig(kind);
  const doc = await findItem(kind, id);
  if (kind === 'posts' && doc.moderationStatus === 'removed') {
    throw badRequest('This post is already removed');
  }
  const [row] = await presentRows(kind, [doc]);
  await REMOVERS[kind](doc, { admin, reason });
  await Promise.all([
    resolveReports(config.reportType, doc._id, admin, 'removed', reason),
    logAction(admin, { action: 'remove', kind, targetId: doc._id, label: row.title, reason }),
  ]);
  return { ...row, status: kind === 'posts' ? 'removed' : 'deleted', removed: true };
};

// Puts a removed post back.
export const restorePost = async (id, { admin }) => {
  const post = await findItem('posts', id);
  if (post.moderationStatus !== 'removed') {
    throw badRequest('This post is not removed');
  }
  post.set({ moderationStatus: 'visible', removedAt: null, removedReason: '', removedBy: null });
  await post.save();
  const [row] = await presentRows('posts', [post]);
  await logAction(admin, { action: 'restore', kind: 'posts', targetId: post._id, label: row.title });
  return row;
};
