import { SEARCH_MODULES } from '../config/catalog.js';
import Activity from '../models/Activity.js';
import Group from '../models/Group.js';
import Listing from '../models/Listing.js';
import Post from '../models/Post.js';
import Shop from '../models/Shop.js';
import ShopProduct from '../models/ShopProduct.js';
import User from '../models/User.js';
import { browseArea } from '../services/localityService.js';
import { attachUsers, excludedUserIds } from '../services/userService.js';
import { escapeRegex, textMatch } from '../utils/query.js';
import { presentActivities } from './activityController.js';
import { discoverPeople } from './connectionController.js';
import { presentPosts } from './postController.js';
import { presentShops } from './shopController.js';

const PER_MODULE = 20;
const MAX_RECENT = 6;

const notBy = (field, excluded) => (excluded.length ? { [field]: { $nin: excluded } } : {});

// @desc    Search everything within 15 km of localityId or of your own area
//          (see browseArea). Result groups match the app's Search screen:
//          { buysell, shops, community, activities, meetlocals, total }.
// @route   GET /api/search?q&module&localityId
// @access  Public
export const search = async (req, res) => {
  const q = String(req.query.q || '').trim();
  const module = SEARCH_MODULES.includes(req.query.module) ? req.query.module : 'all';
  const empty = { buysell: [], shops: [], community: [], activities: [], meetlocals: [], total: 0 };
  if (!q) {
    return res.json(empty);
  }
  const wants = (id) => module === 'all' || module === id;
  const [excluded, area] = await Promise.all([excludedUserIds(req.user), browseArea(req)]);

  const findListings = async () => {
    const docs = await Listing.find({
      status: { $in: ['active', 'reserved'] },
      ...notBy('sellerId', excluded),
      ...area.filter,
      ...textMatch(q, ['title', 'description', 'subcategory']),
    })
      .sort({ createdAt: -1 })
      .limit(PER_MODULE);
    return attachUsers(docs.map((d) => d.toJSON()), 'sellerId', 'seller');
  };

  const findShops = async () => {
    const productShopIds = await ShopProduct.distinct('shopId', textMatch(q, ['name']));
    const docs = await Shop.find({
      ...notBy('ownerId', excluded),
      ...area.filter,
      $or: [...textMatch(q, ['name', 'description']).$or, { _id: { $in: productShopIds } }],
    }).limit(PER_MODULE);
    return presentShops(docs);
  };

  const findPosts = async () => {
    const docs = await Post.find({
      moderationStatus: { $ne: 'removed' },
      ...notBy('authorId', excluded),
      ...area.filter,
      ...textMatch(q, ['text']),
    })
      .sort({ createdAt: -1 })
      .limit(PER_MODULE);
    return presentPosts(docs, req.user, excluded);
  };

  const findActivities = async () => {
    const docs = await Activity.find({
      visibility: 'public',
      endAt: { $gte: new Date() },
      ...notBy('organiserId', excluded),
      ...area.filter,
      ...textMatch(q, ['title', 'description', 'venue']),
    })
      .sort({ startAt: 1 })
      .limit(PER_MODULE);
    return presentActivities(docs, req.user);
  };

  // Guests can't browse people: Meet needs an account.
  const findPeople = async () => (req.user ? (await discoverPeople(req.user, { q, localityId: req.query.localityId })).slice(0, PER_MODULE) : []);

  const [buysell, shops, community, activities, meetlocals] = await Promise.all([
    wants('buysell') ? findListings() : [],
    wants('shops') ? findShops() : [],
    wants('community') ? findPosts() : [],
    wants('activities') ? findActivities() : [],
    wants('meetlocals') ? findPeople() : [],
  ]);

  if (req.user) {
    const recent = [q, ...(req.user.recentSearches || []).filter((s) => s.toLowerCase() !== q.toLowerCase())].slice(0, MAX_RECENT);
    await User.updateOne({ _id: req.user._id }, { recentSearches: recent });
  }

  res.json({
    buysell,
    shops,
    community,
    activities,
    meetlocals,
    total: buysell.length + shops.length + community.length + activities.length + meetlocals.length,
  });
};

// @desc    Up to 5 title suggestions while typing (2+ characters)
// @route   GET /api/search/suggestions?q
// @access  Public
export const suggestions = async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) {
    return res.json({ items: [] });
  }
  const pattern = new RegExp(escapeRegex(q), 'i');
  const [listings, shops, activities, groups] = await Promise.all([
    Listing.find({ status: 'active', title: pattern }).select('title').limit(5).lean(),
    Shop.find({ name: pattern }).select('name').limit(5).lean(),
    Activity.find({ visibility: 'public', endAt: { $gte: new Date() }, title: pattern }).select('title').limit(5).lean(),
    Group.find({ name: pattern }).select('name').limit(5).lean(),
  ]);
  const titles = [...listings.map((l) => l.title), ...shops.map((s) => s.name), ...activities.map((a) => a.title), ...groups.map((g) => g.name)];
  res.json({ items: [...new Set(titles)].slice(0, 5) });
};

// @desc    Your recent searches
// @route   GET /api/search/recent
// @access  Private
export const getRecent = async (req, res) => {
  res.json({ items: req.user.recentSearches || [] });
};

// @desc    Clear recent searches
// @route   DELETE /api/search/recent
// @access  Private
export const clearRecent = async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { recentSearches: [] });
  res.json({ items: [] });
};
