import { api } from '../../api/apiClient';
import { matchesQuery } from '../../core/utils/format';
import { inNearbyArea, saveEntities, saveNearbyArea, withEntities, withSavedFlag } from '../cache';
import { getState, setState } from '../store';

const SORTERS = {
  newest: (a, b) => b.createdAt - a.createdAt,
  price_low: (a, b) => a.price - b.price,
  price_high: (a, b) => b.price - a.price,
};

const toBody = (input) => ({
  title: input.title.trim(),
  description: input.description.trim(),
  price: Number(input.price),
  category: input.category,
  subcategory: input.subcategory || '',
  condition: input.condition,
  images: input.images || [],
  localityId: input.localityId || undefined,
  negotiable: !!input.negotiable,
  ...(input.status ? { status: input.status } : {}),
});

const save = (listing) => {
  saveEntities('listings', [listing]);
  return listing;
};

export const listingsRepository = {
  // Public browse over the cached listings: drafts and sold items are hidden,
  // as are blocked sellers. load() fills the cache from the server.
  query: (state, filters = {}) => {
    const { query, category, conditions = [], minPrice, maxPrice, negotiableOnly, sort = 'newest' } = filters;
    return state.listings
      .filter((l) => l.status === 'active' || l.status === 'reserved')
      .filter((l) => !state.blockedUserIds.includes(l.sellerId))
      .filter((l) => inNearbyArea(state, l))
      .filter((l) => !category || l.category === category)
      .filter((l) => conditions.length === 0 || conditions.includes(l.condition))
      .filter((l) => minPrice == null || minPrice === '' || l.price >= Number(minPrice))
      .filter((l) => maxPrice == null || maxPrice === '' || l.price <= Number(maxPrice))
      .filter((l) => !negotiableOnly || l.negotiable)
      .filter((l) => matchesQuery(query, l.title, l.description, l.subcategory))
      .sort(SORTERS[sort] || SORTERS.newest);
  },

  getById: (state, id) => state.listings.find((l) => l.id === id) || null,

  bySeller: (state, sellerId, { includeAll = false } = {}) =>
    state.listings
      .filter((l) => l.sellerId === sellerId && (includeAll || l.status === 'active' || l.status === 'reserved'))
      .sort(SORTERS.newest),

  mine: (state) => (state.currentUserId ? listingsRepository.bySeller(state, state.currentUserId, { includeAll: true }) : []),

  load: async (filters = {}) => {
    const data = await api.get('/listings', {
      q: filters.query,
      category: filters.category,
      conditions: filters.conditions,
      minPrice: filters.minPrice,
      maxPrice: filters.maxPrice,
      negotiable: filters.negotiableOnly,
      sort: filters.sort,
      sellerId: filters.sellerId,
      // Browsing covers the selected area and 15 km around it.
      localityId: filters.sellerId ? undefined : getState().selectedLocalityId || undefined,
      limit: 50,
    });
    saveEntities('listings', data.items);
    if (!filters.sellerId) {
      saveNearbyArea(data);
    }
    return data;
  },

  loadMine: async () => {
    const { items } = await api.get('/listings/mine');
    saveEntities('listings', items);
    return items;
  },

  loadOne: async (id) => {
    const listing = await api.get(`/listings/${id}`);
    setState((s) => withSavedFlag(withEntities(s, 'listings', [listing]), 'listing', listing.id, listing.saved));
    return listing;
  },

  create: async (input) => save(await api.post('/listings', toBody(input))),

  update: async (id, input) => save(await api.put(`/listings/${id}`, toBody(input))),

  setStatus: async (id, status) => save(await api.patch(`/listings/${id}/status`, { status })),

  remove: async (id) => {
    await api.delete(`/listings/${id}`);
    setState((s) => ({
      ...s,
      listings: s.listings.filter((l) => l.id !== id),
      saved: s.saved.filter((item) => !(item.kind === 'listing' && item.targetId === id)),
    }));
  },
};
