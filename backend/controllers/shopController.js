import mongoose from 'mongoose';
import { MAX_REVIEW_PHOTOS, MAX_SHOP_PHOTOS, SHOP_SORTS } from '../config/catalog.js';
import Review from '../models/Review.js';
import SavedItem from '../models/SavedItem.js';
import Shop from '../models/Shop.js';
import ShopProduct from '../models/ShopProduct.js';
import { storeImage, storeImages } from '../services/imageService.js';
import { notify } from '../services/notificationService.js';
import { attachUsers, excludedUserIds } from '../services/userService.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/httpError.js';
import { flag, pageOf, pagination, textMatch } from '../utils/query.js';
import { browseArea, homeLocalityId } from '../services/localityService.js';
import { isOpenAt, normaliseWeeklyHours, weeklyHoursOf } from '../utils/hours.js';
import { localParts } from '../utils/time.js';

// "Open now", using the weekly hours in the neighbourhood's time zone.
export const isOpenNow = (shop, now = new Date()) => {
  const ranges = weeklyHoursOf(shop);
  if (!ranges.length) {
    return false;
  }
  const { day, minutes } = localParts(now);
  return isOpenAt(ranges, day, minutes);
};

// { shopId: { average, count } } for the given shops, in one aggregation.
export const ratingsFor = async (shopIds) => {
  const rows = await Review.aggregate([
    { $match: { targetType: 'shop', targetId: { $in: shopIds.map((id) => new mongoose.Types.ObjectId(String(id))) } } },
    { $group: { _id: '$targetId', average: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), { average: Math.round(r.average * 10) / 10, count: r.count }]));
};

// Shops as the app shows them: with rating and open-now status.
export const presentShops = async (docs) => {
  const ratings = await ratingsFor(docs.map((d) => d._id));
  const now = new Date();
  return docs.map((doc) => ({
    ...doc.toJSON(),
    rating: ratings.get(String(doc._id)) || { average: 0, count: 0 },
    openNow: isOpenNow(doc, now),
  }));
};

const ownShop = async (req, shopId) => {
  const shop = await Shop.findById(shopId);
  if (!shop) {
    throw notFound('Shop');
  }
  if (String(shop.ownerId) !== String(req.user._id)) {
    throw forbidden('Only the shop owner can change this shop');
  }
  return shop;
};

// A list of photos from the request: hosted URLs to keep and base64 to upload.
const photoList = (value, max, field) => {
  if (!Array.isArray(value)) {
    throw badRequest(`${field} must be a list`, { [field]: 'Send the photos as a list.' });
  }
  const photos = value.filter((p) => typeof p === 'string' && p);
  if (photos.length > max) {
    throw badRequest(`Add up to ${max} photos`, { [field]: `Add up to ${max} photos.` });
  }
  return photos;
};

const shopFields = async (body, user) => {
  const fields = {};
  ['name', 'description', 'category', 'address', 'localityId'].forEach((key) => {
    if (body[key] !== undefined) {
      fields[key] = typeof body[key] === 'string' ? body[key].trim() : body[key];
    }
  });
  // Older app versions send opening hours as one free-text line.
  if (body.hoursText !== undefined) {
    fields.hours = body.hoursText.trim() ? [{ label: 'Opening hours', value: body.hoursText.trim() }] : [];
  } else if (Array.isArray(body.hours)) {
    fields.hours = body.hours.map((h) => ({ label: String(h.label || ''), value: String(h.value || '') }));
  }
  if (body.weeklyHours !== undefined) {
    // Weekly hours replace the older free text and single range.
    fields.weeklyHours = normaliseWeeklyHours(body.weeklyHours);
    fields.hours = [];
    fields.openDays = [];
  } else if (Array.isArray(body.openDays)) {
    fields.openDays = body.openDays.map(Number).filter((d) => d >= 0 && d <= 6);
  }
  if (body.opensAt !== undefined) fields.opensAt = Number(body.opensAt);
  if (body.closesAt !== undefined) fields.closesAt = Number(body.closesAt);
  if (body.inAppMessages !== undefined || body.showPhone !== undefined) {
    fields.contactPreferences = {
      inAppMessages: body.inAppMessages !== undefined ? !!body.inAppMessages : true,
      showPhone: !!body.showPhone,
    };
  }
  if (body.photos !== undefined) {
    // The gallery replaces the cover: the first photo is the cover.
    const photos = photoList(body.photos, MAX_SHOP_PHOTOS, 'photos');
    fields.photos = await storeImages(photos, 'shops', `shop_${user._id}`);
    fields.coverUri = fields.photos[0] || null;
  } else if (body.coverUri !== undefined) {
    fields.coverUri = await storeImage(body.coverUri, 'shops', `shop_${user._id}`);
    fields.photos = fields.coverUri ? [fields.coverUri] : [];
  }
  return fields;
};

// @desc    Shops browse, within 15 km of localityId or of your own area (see browseArea)
// @route   GET /api/shops?q&category&openNow&verified&sort&localityId&ownerId&page&limit
// @access  Public
export const getShops = async (req, res) => {
  const { q, category, ownerId } = req.query;
  const excluded = await excludedUserIds(req.user);
  const filter = {
    ...(excluded.length ? { ownerId: { $nin: excluded } } : {}),
    ...textMatch(q, ['name', 'description']),
  };
  if (category) filter.category = category;
  const area = await browseArea(req, { ofOne: !!ownerId });
  Object.assign(filter, area.filter);
  if (ownerId) filter.ownerId = excluded.includes(String(ownerId)) ? null : ownerId;
  if (flag(req.query.verified)) filter.verification = 'verified';

  // Searching also finds shops that stock a matching item.
  if (q && String(q).trim()) {
    const productShopIds = await ShopProduct.distinct('shopId', textMatch(q, ['name']));
    if (productShopIds.length) {
      filter.$or = [...(filter.$or || []), { _id: { $in: productShopIds } }];
    }
  }

  let shops = await presentShops(await Shop.find(filter));
  if (flag(req.query.openNow)) {
    shops = shops.filter((s) => s.openNow);
  }
  const sort = SHOP_SORTS.includes(req.query.sort) ? req.query.sort : 'rating';
  const sorters = {
    rating: (a, b) => b.rating.average - a.rating.average || b.rating.count - a.rating.count,
    name: (a, b) => a.name.localeCompare(b.name),
    newest: (a, b) => b.createdAt - a.createdAt,
  };
  shops.sort(sorters[sort]);
  res.json({ ...pageOf(shops, pagination(req.query)), ...area.response });
};

// @desc    The signed-in user's shop, or null (My shop)
// @route   GET /api/shops/mine
// @access  Private
export const getMyShop = async (req, res) => {
  const shop = await Shop.findOne({ ownerId: req.user._id });
  if (!shop) {
    return res.json(null);
  }
  const [item] = await presentShops([shop]);
  res.json(item);
};

// @desc    One shop with its owner
// @route   GET /api/shops/:id
// @access  Public
export const getShop = async (req, res) => {
  const shop = await Shop.findById(req.params.id);
  if (!shop || (await excludedUserIds(req.user)).includes(String(shop.ownerId))) {
    throw notFound('Shop');
  }
  const [presented] = await presentShops([shop]);
  const [item] = await attachUsers([presented], 'ownerId', 'owner');
  const saved = req.user ? !!(await SavedItem.exists({ userId: req.user._id, kind: 'shop', targetId: shop._id })) : false;
  res.json({ ...item, saved, isMine: !!req.user && String(shop.ownerId) === String(req.user._id) });
};

// @desc    Register your shop. New shops start "pending" verification.
// @route   POST /api/shops
// @access  Private
export const createShop = async (req, res) => {
  if (await Shop.exists({ ownerId: req.user._id })) {
    throw conflict('You already have a shop. Edit it from My shop.');
  }
  const shop = await Shop.create({
    localityId: homeLocalityId(req.user),
    ...(await shopFields(req.body, req.user)),
    ownerId: req.user._id,
    verification: 'pending',
  });
  const [item] = await presentShops([shop]);
  res.status(201).json(item);
};

// @desc    Edit shop details. A rejected shop goes back to "pending"; the
//          admin's note stays until they review it again.
// @route   PUT /api/shops/:id
// @access  Private (owner)
export const updateShop = async (req, res) => {
  const shop = await ownShop(req, req.params.id);
  shop.set(await shopFields(req.body, req.user));
  // Fixing a rejected shop sends it back to the admins for another look.
  if (shop.verification === 'rejected') {
    shop.verification = 'pending';
  }
  await shop.save();
  const [item] = await presentShops([shop]);
  res.json(item);
};

// @desc    A shop's catalogue
// @route   GET /api/shops/:id/products
// @access  Public
export const getShopProducts = async (req, res) => {
  const products = await ShopProduct.find({ shopId: req.params.id }).sort({ createdAt: 1 });
  res.json({ items: products.map((p) => p.toJSON()) });
};

// @desc    One catalogue item with its shop
// @route   GET /api/shops/products/:productId
// @access  Public
export const getShopProduct = async (req, res) => {
  const product = await ShopProduct.findById(req.params.productId);
  if (!product) {
    throw notFound('Item');
  }
  const shop = await Shop.findById(product.shopId);
  const [presented] = shop ? await presentShops([shop]) : [null];
  res.json({ ...product.toJSON(), shop: presented });
};

// @desc    Add a catalogue item
// @route   POST /api/shops/:id/products
// @access  Private (owner)
export const addShopProduct = async (req, res) => {
  const shop = await ownShop(req, req.params.id);
  const product = await ShopProduct.create({
    shopId: shop._id,
    name: req.body.name,
    description: req.body.description || '',
    price: req.body.price,
    unit: req.body.unit || 'each',
    inStock: req.body.inStock !== undefined ? !!req.body.inStock : true,
    imageUri: await storeImage(req.body.imageUri, 'shops', `product_${shop._id}`),
  });
  res.status(201).json(product.toJSON());
};

// @desc    Edit a catalogue item, or toggle it in and out of stock
// @route   PATCH /api/shops/products/:productId
// @access  Private (owner)
export const updateShopProduct = async (req, res) => {
  const product = await ShopProduct.findById(req.params.productId);
  if (!product) {
    throw notFound('Item');
  }
  await ownShop(req, product.shopId);
  ['name', 'description', 'unit'].forEach((key) => {
    if (req.body[key] !== undefined) product[key] = String(req.body[key]).trim();
  });
  if (req.body.price !== undefined) product.price = Number(req.body.price);
  if (req.body.inStock !== undefined) product.inStock = !!req.body.inStock;
  if (req.body.imageUri !== undefined) {
    product.imageUri = await storeImage(req.body.imageUri, 'shops', `product_${product.shopId}`);
  }
  await product.save();
  res.json(product.toJSON());
};

// @desc    Remove a catalogue item
// @route   DELETE /api/shops/products/:productId
// @access  Private (owner)
export const deleteShopProduct = async (req, res) => {
  const product = await ShopProduct.findById(req.params.productId);
  if (!product) {
    throw notFound('Item');
  }
  await ownShop(req, product.shopId);
  await product.deleteOne();
  res.json({ message: 'Item removed', id: String(product._id) });
};

// @desc    A shop's reviews, newest first
// @route   GET /api/shops/:id/reviews
// @access  Public
export const getShopReviews = async (req, res) => {
  const excluded = await excludedUserIds(req.user);
  const reviews = await Review.find({
    targetType: 'shop',
    targetId: req.params.id,
    ...(excluded.length ? { authorId: { $nin: excluded } } : {}),
  }).sort({ createdAt: -1 });
  const ratings = await ratingsFor([req.params.id]);
  res.json({
    items: await attachUsers(reviews.map((r) => r.toJSON()), 'authorId', 'author'),
    rating: ratings.get(String(req.params.id)) || { average: 0, count: 0 },
  });
};

// @desc    Review a shop. Reviewing again replaces your earlier review.
// @route   POST /api/shops/:id/reviews
// @access  Private
export const addShopReview = async (req, res) => {
  const shop = await Shop.findById(req.params.id);
  if (!shop) {
    throw notFound('Shop');
  }
  if (String(shop.ownerId) === String(req.user._id)) {
    throw badRequest('You cannot review your own shop');
  }
  const update = { rating: Number(req.body.rating), text: req.body.text || '' };
  // Sent photos replace the review's photos; leaving them out keeps them.
  if (req.body.images !== undefined) {
    update.images = await storeImages(photoList(req.body.images, MAX_REVIEW_PHOTOS, 'images'), 'reviews', `review_${req.user._id}`);
  }
  const review = await Review.findOneAndUpdate(
    { targetType: 'shop', targetId: shop._id, authorId: req.user._id },
    update,
    { returnDocument: 'after', upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );
  await notify(
    shop.ownerId,
    {
      type: 'shop',
      title: `New ${review.rating}-star review for ${shop.name}`,
      body: review.text,
      target: { route: 'ShopReviews', params: { shopId: String(shop._id) } },
    },
    req.user._id,
  );
  res.status(201).json(review.toJSON());
};
