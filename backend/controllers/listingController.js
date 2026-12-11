import { LISTING_SORTS, LISTING_STATUSES } from '../config/catalog.js';
import Listing from '../models/Listing.js';
import SavedItem from '../models/SavedItem.js';
import { storeImages } from '../services/imageService.js';
import { attachUsers, excludedUserIds } from '../services/userService.js';
import { badRequest, forbidden, notFound } from '../utils/httpError.js';
import { flag, list, paged, pagination, textMatch, toNumber } from '../utils/query.js';
import { browseArea, homeLocalityId } from '../services/localityService.js';

const SORTS = {
  newest: { createdAt: -1 },
  price_low: { price: 1, createdAt: -1 },
  price_high: { price: -1, createdAt: -1 },
};

const withSeller = async (docs) => attachUsers(docs.map((d) => d.toJSON()), 'sellerId', 'seller');

const ownListing = async (req) => {
  const listing = await Listing.findById(req.params.id);
  if (!listing) {
    throw notFound('Listing');
  }
  if (String(listing.sellerId) !== String(req.user._id)) {
    throw forbidden('Only the seller can change this listing');
  }
  return listing;
};

const listingFields = async (body, user) => {
  const fields = {};
  ['title', 'description', 'category', 'subcategory', 'condition', 'localityId'].forEach((key) => {
    if (body[key] !== undefined) {
      fields[key] = typeof body[key] === 'string' ? body[key].trim() : body[key];
    }
  });
  if (body.price !== undefined) {
    fields.price = Number(body.price);
  }
  if (body.negotiable !== undefined) {
    fields.negotiable = !!body.negotiable;
  }
  if (body.images !== undefined) {
    if (!Array.isArray(body.images)) {
      throw badRequest('images must be a list');
    }
    fields.images = await storeImages(body.images, 'listings', `listing_${user._id}`);
  }
  return fields;
};

// @desc    Market browse: active and reserved listings, newest first by
//          default, within 15 km of localityId or of your own area (see browseArea)
// @route   GET /api/listings?q&category&conditions&minPrice&maxPrice&negotiable&sort&localityId&sellerId&page&limit
// @access  Public
export const getListings = async (req, res) => {
  const { q, category, sellerId, sort } = req.query;
  const excluded = await excludedUserIds(req.user);
  const filter = {
    status: { $in: ['active', 'reserved'] },
    ...(excluded.length ? { sellerId: { $nin: excluded } } : {}),
    ...textMatch(q, ['title', 'description', 'subcategory']),
  };
  if (category) filter.category = category;
  const area = await browseArea(req, { ofOne: !!sellerId });
  Object.assign(filter, area.filter);
  if (sellerId) filter.sellerId = excluded.includes(String(sellerId)) ? null : sellerId;
  const conditions = list(req.query.conditions);
  if (conditions.length) filter.condition = { $in: conditions };
  const minPrice = toNumber(req.query.minPrice);
  const maxPrice = toNumber(req.query.maxPrice);
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.price = {
      ...(minPrice !== undefined ? { $gte: minPrice } : {}),
      ...(maxPrice !== undefined ? { $lte: maxPrice } : {}),
    };
  }
  if (flag(req.query.negotiable)) filter.negotiable = true;

  const page = pagination(req.query);
  const order = SORTS[LISTING_SORTS.includes(sort) ? sort : 'newest'];
  const [docs, total] = await Promise.all([
    Listing.find(filter).sort(order).skip(page.skip).limit(page.limit),
    Listing.countDocuments(filter),
  ]);
  res.json({ ...paged(await withSeller(docs), total, page), ...area.response });
};

// @desc    The signed-in user's listings in every status (My listings)
// @route   GET /api/listings/mine?status
// @access  Private
export const getMyListings = async (req, res) => {
  const filter = { sellerId: req.user._id };
  if (LISTING_STATUSES.includes(req.query.status)) filter.status = req.query.status;
  const docs = await Listing.find(filter).sort({ createdAt: -1 });
  res.json({ items: docs.map((d) => d.toJSON()) });
};

// @desc    One listing. Drafts and sold items are visible to their seller only.
// @route   GET /api/listings/:id
// @access  Public
export const getListing = async (req, res) => {
  const listing = await Listing.findById(req.params.id);
  const isSeller = listing && req.user && String(listing.sellerId) === String(req.user._id);
  if (!listing || (!isSeller && !['active', 'reserved'].includes(listing.status))) {
    throw notFound('Listing');
  }
  if (!isSeller && (await excludedUserIds(req.user)).includes(String(listing.sellerId))) {
    throw notFound('Listing');
  }
  const [item] = await withSeller([listing]);
  const saved = req.user ? !!(await SavedItem.exists({ userId: req.user._id, kind: 'listing', targetId: listing._id })) : false;
  res.json({ ...item, saved, isMine: !!isSeller });
};

// @desc    Post a listing (Sell an item)
// @route   POST /api/listings
// @access  Private
export const createListing = async (req, res) => {
  const fields = await listingFields(req.body, req.user);
  const status = req.body.status === 'draft' ? 'draft' : 'active';
  const listing = await Listing.create({
    ...fields,
    localityId: fields.localityId || homeLocalityId(req.user),
    sellerId: req.user._id,
    status,
  });
  res.status(201).json(listing.toJSON());
};

// @desc    Edit a listing
// @route   PUT /api/listings/:id
// @access  Private (seller)
export const updateListing = async (req, res) => {
  const listing = await ownListing(req);
  listing.set(await listingFields(req.body, req.user));
  await listing.save();
  res.json(listing.toJSON());
};

// @desc    Mark a listing active, reserved or sold
// @route   PATCH /api/listings/:id/status
// @access  Private (seller)
export const setListingStatus = async (req, res) => {
  if (!LISTING_STATUSES.includes(req.body.status)) {
    throw badRequest(`status must be one of ${LISTING_STATUSES.join(', ')}`);
  }
  const listing = await ownListing(req);
  listing.status = req.body.status;
  await listing.save();
  res.json(listing.toJSON());
};

// @desc    Delete a listing; also removes it from everyone's Saved
// @route   DELETE /api/listings/:id
// @access  Private (seller)
export const deleteListing = async (req, res) => {
  const listing = await ownListing(req);
  await Promise.all([listing.deleteOne(), SavedItem.deleteMany({ kind: 'listing', targetId: listing._id })]);
  res.json({ message: 'Listing deleted', id: String(listing._id) });
};
