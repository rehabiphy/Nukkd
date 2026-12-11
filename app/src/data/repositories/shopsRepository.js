import { api } from '../../api/apiClient';
import { matchesQuery } from '../../core/utils/format';
import { fromDays, isOpenAt, weeklyHoursOf } from '../../core/utils/hours';
import { inNearbyArea, saveEntities, saveNearbyArea, upsert, withEntities, withSavedFlag } from '../cache';
import { getState, setState } from '../store';

const shopReviews = (state, shopId) =>
  state.reviews.filter((r) => r.targetType === 'shop' && r.targetId === shopId).sort((a, b) => b.createdAt - a.createdAt);

// The server sends { average, count } with each shop. Reviews loaded on this
// device are the fallback.
const rating = (state, shopId) => {
  const shop = state.shops.find((s) => s.id === shopId);
  if (shop?.rating) {
    return shop.rating;
  }
  const reviews = shopReviews(state, shopId);
  const average = reviews.length ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length : 0;
  return { average, count: reviews.length };
};

// The server works out "open now" in the neighbourhood's time zone.
const isOpenNow = (shop, now = new Date()) => {
  if (typeof shop.openNow === 'boolean') {
    return shop.openNow;
  }
  const ranges = weeklyHoursOf(shop);
  return ranges.length > 0 && isOpenAt(ranges, now.getDay(), now.getHours() * 60 + now.getMinutes());
};

const toBody = (input) => ({
  name: input.name.trim(),
  description: input.description.trim(),
  category: input.category,
  address: input.address.trim(),
  localityId: input.localityId || undefined,
  ...(input.days ? { weeklyHours: fromDays(input.days) } : {}),
  inAppMessages: !!input.inAppMessages,
  ...(input.photos !== undefined ? { photos: input.photos } : {}),
});

export const MAX_SHOP_PHOTOS = 10;
export const MAX_REVIEW_PHOTOS = 3;

const patchProduct = (id, patch) =>
  setState((s) => ({ ...s, shopProducts: s.shopProducts.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));

export const shopsRepository = {
  query: (state, filters = {}) => {
    const { query, category, openNow, verifiedOnly, sort = 'rating' } = filters;
    const sorters = {
      rating: (a, b) => rating(state, b.id).average - rating(state, a.id).average,
      name: (a, b) => a.name.localeCompare(b.name),
      newest: (a, b) => b.createdAt - a.createdAt,
    };
    return state.shops
      .filter((s) => !state.blockedUserIds.includes(s.ownerId))
      .filter((s) => inNearbyArea(state, s))
      .filter((s) => !category || s.category === category)
      .filter((s) => !openNow || isOpenNow(s))
      .filter((s) => !verifiedOnly || s.verification === 'verified')
      .filter(
        (s) =>
          matchesQuery(query, s.name, s.description) ||
          state.shopProducts.some((p) => p.shopId === s.id && matchesQuery(query, p.name)),
      )
      .sort(sorters[sort] || sorters.rating);
  },

  getById: (state, id) => state.shops.find((s) => s.id === id) || null,
  mine: (state) => (state.currentUserId ? state.shops.find((s) => s.ownerId === state.currentUserId) || null : null),
  products: (state, shopId) => state.shopProducts.filter((p) => p.shopId === shopId),
  productById: (state, id) => state.shopProducts.find((p) => p.id === id) || null,
  reviews: shopReviews,
  rating,
  isOpenNow,

  load: async (filters = {}) => {
    const data = await api.get('/shops', {
      q: filters.query,
      category: filters.category,
      openNow: filters.openNow,
      verified: filters.verifiedOnly,
      sort: filters.sort,
      ownerId: filters.ownerId,
      // Browsing covers the selected area and 15 km around it.
      localityId: filters.ownerId ? undefined : getState().selectedLocalityId || undefined,
      limit: 50,
    });
    saveEntities('shops', data.items);
    if (!filters.ownerId) {
      saveNearbyArea(data);
    }
    return data;
  },

  loadOne: async (id) => {
    const shop = await api.get(`/shops/${id}`);
    setState((s) => withSavedFlag(withEntities(s, 'shops', [shop]), 'shop', shop.id, shop.saved));
    return shop;
  },

  loadMine: async () => {
    const shop = await api.get('/shops/mine');
    if (shop) {
      saveEntities('shops', [shop]);
    }
    return shop;
  },

  loadProducts: async (shopId) => {
    const { items } = await api.get(`/shops/${shopId}/products`);
    setState((s) => ({ ...s, shopProducts: upsert(s.shopProducts.filter((p) => p.shopId !== shopId), items) }));
    return items;
  },

  loadProduct: async (productId) => {
    const product = await api.get(`/shops/products/${productId}`);
    const { shop, ...item } = product;
    setState((s) => {
      const next = { ...s, shopProducts: upsert(s.shopProducts, [item]) };
      return shop ? withEntities(next, 'shops', [shop]) : next;
    });
    return product;
  },

  loadReviews: async (shopId) => {
    const { items, rating: summary } = await api.get(`/shops/${shopId}/reviews`);
    setState((s) => {
      const others = s.reviews.filter((r) => !(r.targetType === 'shop' && r.targetId === shopId));
      const next = withEntities({ ...s, reviews: others }, 'reviews', items);
      return { ...next, shops: next.shops.map((shop) => (shop.id === shopId ? { ...shop, rating: summary } : shop)) };
    });
    return items;
  },

  register: async (input) => {
    const shop = await api.post('/shops', toBody(input));
    saveEntities('shops', [shop]);
    return shop;
  },

  // The shop's gallery. Shops from before galleries only have a cover photo.
  photos: (shop) => (shop?.photos?.length ? shop.photos : shop?.coverUri ? [shop.coverUri] : []),

  // Replaces the gallery and saves at once (My shop > Photos). The first
  // photo becomes the cover.
  setPhotos: async (id, photos) => {
    const shop = await api.put(`/shops/${id}`, { photos });
    saveEntities('shops', [shop]);
    return shop;
  },

  update: async (id, input) => {
    const shop = await api.put(`/shops/${id}`, toBody(input));
    saveEntities('shops', [shop]);
    return shop;
  },

  addProduct: async (shopId, input) => {
    const product = await api.post(`/shops/${shopId}/products`, {
      name: input.name.trim(),
      description: (input.description || '').trim(),
      price: Number(input.price),
      unit: (input.unit || 'each').trim(),
      ...(input.imageUri ? { imageUri: input.imageUri } : {}),
    });
    setState((s) => ({ ...s, shopProducts: upsert(s.shopProducts, [product]) }));
    return product;
  },

  // Shows the change at once; undone if the server refuses.
  toggleStock: async (productId) => {
    const product = getState().shopProducts.find((p) => p.id === productId);
    if (!product) {
      return null;
    }
    const inStock = !product.inStock;
    patchProduct(productId, { inStock });
    try {
      const saved = await api.patch(`/shops/products/${productId}`, { inStock });
      patchProduct(productId, saved);
      return saved;
    } catch (error) {
      patchProduct(productId, { inStock: product.inStock });
      throw error;
    }
  },

  removeProduct: async (productId) => {
    await api.delete(`/shops/products/${productId}`);
    setState((s) => ({ ...s, shopProducts: s.shopProducts.filter((p) => p.id !== productId) }));
  },

  // Reviewing again replaces your earlier review.
  addReview: async (shopId, { rating: stars, text, images = [] }) => {
    const review = await api.post(`/shops/${shopId}/reviews`, { rating: stars, text: text.trim(), images });
    setState((s) => ({
      ...s,
      reviews: upsert(
        s.reviews.filter((r) => !(r.targetType === 'shop' && r.targetId === shopId && r.authorId === review.authorId)),
        [review],
      ),
    }));
    await shopsRepository.loadReviews(shopId).catch(() => {});
    return review;
  },
};
