import { SHOP_VERIFICATION } from '../config/catalog.js';
import Admin from '../models/Admin.js';
import Locality from '../models/Locality.js';
import Shop from '../models/Shop.js';
import ShopProduct from '../models/ShopProduct.js';
import User from '../models/User.js';
import { createLoginLimiter, reviewDecision, signAdminToken, verificationNotice } from '../services/adminService.js';
import { logAction } from '../services/moderationService.js';
import { notify } from '../services/notificationService.js';
import { displayName } from '../services/userService.js';
import { HttpError, badRequest, notFound } from '../utils/httpError.js';
import { paged, pagination, textMatch } from '../utils/query.js';

const loginLimiter = createLoginLimiter();

const adminCard = (admin) => ({ id: String(admin._id), email: admin.email, name: admin.name });

// @desc    Sign in to the admin panel
// @route   POST /api/admin/auth/login
// @access  Public
export const login = async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!email || !password) {
    throw badRequest('Enter your email and password');
  }
  const key = `${req.ip}|${email}`;
  const wait = loginLimiter.blockedFor(key);
  if (wait) {
    throw new HttpError(429, `Too many attempts. Try again in ${wait} minute${wait === 1 ? '' : 's'}.`);
  }
  const admin = await Admin.findOne({ email });
  if (!admin || !admin.active || !(await admin.matchPassword(password))) {
    loginLimiter.fail(key);
    throw new HttpError(401, 'Wrong email or password');
  }
  loginLimiter.succeed(key);
  admin.lastLoginAt = new Date();
  await admin.save();
  res.json({ token: signAdminToken(admin), admin: adminCard(admin) });
};

// @desc    The signed-in admin
// @route   GET /api/admin/auth/me
// @access  Admin
export const me = async (req, res) => {
  res.json(adminCard(req.admin));
};

// @desc    How many shops are in each verification state
// @route   GET /api/admin/stats
// @access  Admin
export const getStats = async (req, res) => {
  const rows = await Shop.aggregate([{ $group: { _id: '$verification', count: { $sum: 1 } } }]);
  const shops = Object.fromEntries(SHOP_VERIFICATION.map((status) => [status, 0]));
  rows.forEach((row) => {
    shops[row._id] = row.count;
  });
  shops.total = rows.reduce((sum, row) => sum + row.count, 0);
  res.json({ shops });
};

// Shops with what a reviewer needs to decide: the owner's contact details,
// the neighbourhood's name and the size of the catalogue.
const presentForReview = async (shops) => {
  const ownerIds = shops.map((s) => s.ownerId);
  const localityIds = [...new Set(shops.map((s) => s.localityId))];
  const [owners, localities, productCounts] = await Promise.all([
    User.find({ _id: { $in: ownerIds } }).select('fullName email phone profilePicUrl createdAt').lean(),
    Locality.find({ _id: { $in: localityIds } }).select('name city').lean(),
    ShopProduct.aggregate([{ $match: { shopId: { $in: shops.map((s) => s._id) } } }, { $group: { _id: '$shopId', count: { $sum: 1 } } }]),
  ]);
  const ownerById = new Map(owners.map((u) => [String(u._id), u]));
  const localityById = new Map(localities.map((l) => [l._id, l]));
  const countById = new Map(productCounts.map((row) => [String(row._id), row.count]));
  return shops.map((shop) => {
    const owner = ownerById.get(String(shop.ownerId));
    const locality = localityById.get(shop.localityId);
    return {
      ...shop.toJSON(),
      localityName: locality ? `${locality.name}, ${locality.city}` : shop.localityId,
      productCount: countById.get(String(shop._id)) || 0,
      owner: owner
        ? {
            id: String(owner._id),
            name: displayName(owner),
            email: owner.email || null,
            phone: owner.phone || null,
            avatarUri: owner.profilePicUrl || null,
            joinedAt: owner.createdAt ? owner.createdAt.getTime() : null,
          }
        : null,
    };
  });
};

// @desc    Shops for review. Pending shops come oldest first, so the ones
//          waiting longest are reviewed first; other lists come newest first.
// @route   GET /api/admin/shops?status=pending&q&page&limit
// @access  Admin
export const listShops = async (req, res) => {
  const status = req.query.status === 'all' ? null : req.query.status || 'pending';
  if (status && !SHOP_VERIFICATION.includes(status)) {
    throw badRequest('Unknown status');
  }
  const filter = { ...(status ? { verification: status } : {}), ...textMatch(req.query.q, ['name', 'address', 'description']) };
  const pageInfo = pagination(req.query);
  const sort = status === 'pending' ? { updatedAt: 1 } : { updatedAt: -1 };
  const [shops, total] = await Promise.all([
    Shop.find(filter).sort(sort).skip(pageInfo.skip).limit(pageInfo.limit),
    Shop.countDocuments(filter),
  ]);
  res.json(paged(await presentForReview(shops), total, pageInfo));
};

// @desc    One shop with its catalogue, for review
// @route   GET /api/admin/shops/:id
// @access  Admin
export const getShop = async (req, res) => {
  const shop = await Shop.findById(req.params.id);
  if (!shop) {
    throw notFound('Shop');
  }
  const [[item], products, reviewer] = await Promise.all([
    presentForReview([shop]),
    ShopProduct.find({ shopId: shop._id }).sort({ createdAt: 1 }),
    shop.reviewedBy ? Admin.findById(shop.reviewedBy).select('name email') : null,
  ]);
  res.json({ ...item, products: products.map((p) => p.toJSON()), reviewedBy: reviewer ? adminCard(reviewer) : null });
};

// @desc    Verify a shop, or reject it with a reason. The owner is notified.
// @route   PATCH /api/admin/shops/:id/verification   { status: 'verified' | 'rejected', note }
// @access  Admin
export const reviewShop = async (req, res) => {
  const decision = reviewDecision(req.body);
  const shop = await Shop.findById(req.params.id);
  if (!shop) {
    throw notFound('Shop');
  }
  const changed = shop.verification !== decision.verification || shop.verificationNote !== decision.verificationNote;
  shop.set({
    ...decision,
    verifiedAt: decision.verification === 'verified' ? shop.verifiedAt || new Date() : null,
    reviewedBy: req.admin._id,
  });
  await shop.save();
  if (changed) {
    notify(shop.ownerId, verificationNotice(shop));
    logAction(req.admin, {
      action: decision.verification === 'verified' ? 'verify_shop' : 'reject_shop',
      kind: 'shops',
      targetId: shop._id,
      label: shop.name,
      reason: decision.verificationNote,
    });
  }
  const [item] = await presentForReview([shop]);
  res.json({ ...item, reviewedBy: adminCard(req.admin) });
};
