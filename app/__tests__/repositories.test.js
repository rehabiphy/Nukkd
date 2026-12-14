import { MODULES } from '../src/core/modules';
import { required, minLength, numeric, validate } from '../src/core/utils/validation';
import { formatPrice } from '../src/core/utils/format';
import * as catalog from '../src/data/catalog';
import {
  SEARCH_MODULES,
  activitiesRepository,
  communityRepository,
  connectionsRepository,
  inboxRepository,
  inviteMessage,
  listingsRepository,
  moderationRepository,
  notificationsRepository,
  profileRepository,
  referralsRepository,
  savedRepository,
  searchRepository,
  shopsRepository,
} from '../src/data/repositories';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { describeError, setUnauthorizedHandler } from '../src/api/apiClient';
import { createSeedState } from '../src/data/mock';
import { getState, resetStore, setState } from '../src/data/store';
import { LISTING_RULES } from '../src/features/buysell/ListingFormScreen';
import { mockApi, offlineApi, serverError, stallApi } from '../test-utils/mockApi';

// Each test starts signed in as the sample user, with a cache as the server
// would have filled it, and no server answering until a test routes one.
beforeEach(() => {
  resetStore(createSeedState());
  stallApi();
});

describe('approved modules', () => {
  test('exactly Reuse, Shops, Feed, Activities & events and Meet', () => {
    expect(MODULES.map((m) => m.title)).toEqual(['Reuse', 'Shops', 'Feed', 'Activities & events', 'Meet']);
    // Search filters follow the tab order (Feed, Activities & events, Shops, Reuse), not module order.
    expect(SEARCH_MODULES.map((m) => m.id).sort()).toEqual(['all', ...MODULES.map((m) => m.id)].sort());
  });

  test('Services does not appear in modules, catalogues or sample data', () => {
    const haystack = JSON.stringify({
      modules: MODULES.map(({ icon, ...rest }) => rest),
      catalog,
      data: getState(),
    });
    expect(haystack).not.toMatch(/\bservices?\b/i);
  });
});

describe('API errors', () => {
  test('the server message is what the user sees', async () => {
    mockApi({ 'POST /activities/:id/rsvp': () => { throw serverError(400, 'This activity is full.'); } });
    await expect(activitiesRepository.rsvp('a_1')).rejects.toMatchObject({ message: 'This activity is full.', status: 400 });
  });

  test('form errors come back per field', async () => {
    mockApi({
      'POST /listings': () => {
        throw serverError(400, 'Check the highlighted fields', { price: 'Enter a price of at least ₹1' });
      },
    });
    const error = await listingsRepository.create({ ...LISTING_INPUT, price: '0' }).catch((e) => e);
    expect(error.message).toBe('Check the highlighted fields');
    expect(error.fieldErrors).toEqual({ price: 'Enter a price of at least ₹1' });
  });

  test('no connection gives a plain-language message', async () => {
    offlineApi();
    const error = await listingsRepository.load().catch((e) => e);
    expect(error.isNetworkError).toBe(true);
    expect(error.message).toMatch(/internet connection/i);
  });

  test('statuses without a server message still read well', () => {
    expect(describeError({ response: { status: 404, data: {} } })).toBe('This is no longer available.');
    expect(describeError({ response: { status: 500, data: {} } })).toMatch(/our side/);
    expect(describeError({ response: { status: 413, data: {} } })).toMatch(/too large/);
  });

  test('an expired session signs the user out', async () => {
    const onUnauthorized = jest.fn();
    setUnauthorizedHandler(onUnauthorized);
    AsyncStorage.getItem.mockResolvedValueOnce('expired-token');
    mockApi({ 'GET /listings': () => { throw serverError(401, 'Not authorized, token failed'); } });
    await expect(listingsRepository.load()).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    setUnauthorizedHandler(null);
  });
});

const LISTING_INPUT = {
  title: '  Wooden bookshelf ',
  description: 'Five shelves, sturdy and recently polished.',
  price: '3200',
  category: 'furniture',
  subcategory: 'Storage',
  condition: 'good',
  images: [],
  localityId: 'loc_andheri_w',
  negotiable: true,
};

describe('Buy/Sell', () => {
  test('a created listing is sent to the server and shows in browse and My listings', async () => {
    const calls = mockApi({
      'POST /listings': ({ body }) => ({ ...body, id: 'l_new', sellerId: getState().currentUserId, status: 'active', createdAt: Date.now() }),
    });
    const listing = await listingsRepository.create(LISTING_INPUT);
    expect(calls[0].body).toMatchObject({ title: 'Wooden bookshelf', price: 3200, negotiable: true });
    const state = getState();
    expect(listing.id).toBe('l_new');
    expect(listingsRepository.query(state)[0].id).toBe('l_new');
    expect(listingsRepository.mine(state).map((l) => l.id)).toContain('l_new');
  });

  test('filters by category, condition, price and query', () => {
    const state = getState();
    expect(listingsRepository.query(state, { category: 'electronics' }).every((l) => l.category === 'electronics')).toBe(true);
    expect(listingsRepository.query(state, { conditions: ['new'] }).every((l) => l.condition === 'new')).toBe(true);
    expect(listingsRepository.query(state, { minPrice: '1000', maxPrice: '5000' }).every((l) => l.price >= 1000 && l.price <= 5000)).toBe(true);
    expect(listingsRepository.query(state, { query: 'bicycle' }).map((l) => l.id)).toEqual(['l_4']);
    const prices = listingsRepository.query(state, { sort: 'price_low' }).map((l) => l.price);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  test('loading sends the filters the server understands', async () => {
    const calls = mockApi({ 'GET /listings': { items: [], total: 0, page: 1, hasMore: false } });
    await listingsRepository.load({ category: 'electronics', conditions: ['new', 'good'], query: '', negotiableOnly: true });
    expect(calls[0].params).toEqual({ category: 'electronics', conditions: 'new,good', negotiable: true, localityId: 'loc_andheri_w', limit: 50 });
  });

  test('sold listings are hidden from browse but kept in My listings', async () => {
    const l12 = listingsRepository.getById(getState(), 'l_12');
    mockApi({ 'PATCH /listings/l_12/status': ({ body }) => ({ ...l12, status: body.status }) });
    await listingsRepository.setStatus('l_12', 'sold');
    const state = getState();
    expect(listingsRepository.query(state).some((l) => l.id === 'l_12')).toBe(false);
    expect(listingsRepository.mine(state).some((l) => l.id === 'l_12')).toBe(true);
  });

  test('listing form rules reject missing and invalid fields', () => {
    const empty = validate(LISTING_RULES, { title: '', description: '', price: '', category: null, condition: null, localityId: null });
    expect(Object.keys(empty.errors).sort()).toEqual(['category', 'condition', 'description', 'localityId', 'price', 'title']);
    expect(validate(LISTING_RULES, { ...LISTING_INPUT, price: 'abc' }).errors.price).toBeDefined();
    expect(validate(LISTING_RULES, LISTING_INPUT).isValid).toBe(true);
  });
});

describe('Saved items', () => {
  test('save and unsave show at once and are sent to the server', async () => {
    const calls = mockApi({ 'POST /saved': { saved: true }, 'DELETE /saved/:kind/:id': { saved: false } });
    expect(savedRepository.isSaved(getState(), 'listing', 'l_1')).toBe(false);
    const saving = savedRepository.toggle('listing', 'l_1');
    expect(savedRepository.isSaved(getState(), 'listing', 'l_1')).toBe(true);
    await expect(saving).resolves.toBe(true);
    expect(savedRepository.list(getState(), 'listing').map((l) => l.id)).toContain('l_1');
    await expect(savedRepository.toggle('listing', 'l_1')).resolves.toBe(false);
    expect(savedRepository.isSaved(getState(), 'listing', 'l_1')).toBe(false);
    expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual(['POST /saved', 'DELETE /saved/listing/l_1']);
  });

  test('a refused save is undone', async () => {
    mockApi({ 'POST /saved': () => { throw serverError(404, 'Listing not found'); } });
    await expect(savedRepository.toggle('listing', 'l_1')).rejects.toThrow('Listing not found');
    expect(savedRepository.isSaved(getState(), 'listing', 'l_1')).toBe(false);
  });

  test('covers products, shops, posts, activities and profiles', () => {
    const state = getState();
    ['listing', 'shop', 'post', 'activity', 'profile'].forEach((kind) => {
      expect(savedRepository.count(state, kind)).toBe(1);
    });
  });
});

describe('Shops', () => {
  test('rating comes from the server, with loaded reviews as the fallback', () => {
    expect(shopsRepository.rating(getState(), 's_3')).toEqual({ average: 0, count: 0 });
    setState((s) => ({ ...s, shops: s.shops.map((shop) => (shop.id === 's_3' ? { ...shop, rating: { average: 4.5, count: 2 } } : shop)) }));
    expect(shopsRepository.rating(getState(), 's_3')).toEqual({ average: 4.5, count: 2 });
  });

  test('open-now uses the server answer, else opening days and hours', () => {
    const shop = shopsRepository.getById(getState(), 's_2'); // Mon-Sat 9:00-20:30
    expect(shopsRepository.isOpenNow(shop, new Date(2026, 0, 5, 10, 0))).toBe(true); // Monday
    expect(shopsRepository.isOpenNow(shop, new Date(2026, 0, 5, 21, 0))).toBe(false);
    expect(shopsRepository.isOpenNow(shop, new Date(2026, 0, 4, 10, 0))).toBe(false); // Sunday
    expect(shopsRepository.isOpenNow({ ...shop, openNow: true }, new Date(2026, 0, 4, 10, 0))).toBe(true);
  });

  test('registering a shop makes it mine', async () => {
    expect(shopsRepository.mine(getState())).toBeNull();
    const calls = mockApi({
      'POST /shops': ({ body }) => ({ ...body, id: 's_new', ownerId: getState().currentUserId, verification: 'pending' }),
    });
    await shopsRepository.register({
      name: 'Corner Bakery ',
      category: 'other',
      description: 'Fresh bread and tea cakes baked every morning.',
      address: '4 Market Road, Andheri West',
      localityId: 'loc_andheri_w',
      days: { 0: [], 1: [{ opensAt: 480, closesAt: 780 }, { opensAt: 960, closesAt: 1230 }], 2: [], 3: [], 4: [], 5: [], 6: [{ opensAt: 600, closesAt: 840 }] },
      inAppMessages: true,
    });
    expect(calls[0].body.name).toBe('Corner Bakery');
    // Monday first, with its lunch break, then Saturday; closed days are left out.
    expect(calls[0].body.weeklyHours).toEqual([
      { day: 1, opensAt: 480, closesAt: 780 },
      { day: 1, opensAt: 960, closesAt: 1230 },
      { day: 6, opensAt: 600, closesAt: 840 },
    ]);
    expect(calls[0].body).not.toHaveProperty('hoursText');
    const mine = shopsRepository.mine(getState());
    expect(mine.name).toBe('Corner Bakery');
    expect(mine.verification).toBe('pending');
  });
});

describe('Shop photos and reviews', () => {
  test('a shop from before galleries shows its cover as its only photo', () => {
    expect(shopsRepository.photos({ coverUri: 'c.jpg' })).toEqual(['c.jpg']);
    expect(shopsRepository.photos({ coverUri: 'c.jpg', photos: ['a.jpg', 'b.jpg'] })).toEqual(['a.jpg', 'b.jpg']);
    expect(shopsRepository.photos({ coverUri: null })).toEqual([]);
  });

  test('saving the gallery sends every photo and the first becomes the cover', async () => {
    const calls = mockApi({
      'PUT /shops/s_5': ({ body }) => ({ ...getState().shops.find((s) => s.id === 's_5'), photos: body.photos, coverUri: body.photos[0] }),
    });
    await shopsRepository.setPhotos('s_5', ['https://cdn/a.jpg', 'data:image/jpeg;base64,BBBB']);
    expect(calls[0].body).toEqual({ photos: ['https://cdn/a.jpg', 'data:image/jpeg;base64,BBBB'] });
    const shop = shopsRepository.getById(getState(), 's_5');
    expect(shop.coverUri).toBe('https://cdn/a.jpg');
    expect(shopsRepository.photos(shop)).toHaveLength(2);
  });

  test('a review is sent with its photos', async () => {
    const me = getState().currentUserId;
    const calls = mockApi(
      {
        'POST /shops/s_5/reviews': ({ body }) => ({ id: 'r_new', targetType: 'shop', targetId: 's_5', authorId: me, createdAt: 1, ...body }),
        'GET /shops/s_5/reviews': { items: [], total: 0, page: 1, hasMore: false },
      },
      { unrouted: 'stall' },
    );
    await shopsRepository.addReview('s_5', { rating: 5, text: ' Great fresh bread ', images: ['data:image/jpeg;base64,CCCC'] });
    expect(calls[0].body).toEqual({ rating: 5, text: 'Great fresh bread', images: ['data:image/jpeg;base64,CCCC'] });
  });
});

describe('Community', () => {
  test('a like shows at once and takes the server count', async () => {
    mockApi({ 'POST /posts/p_1/like': { liked: true, likeCount: 10 } });
    const before = communityRepository.getPost(getState(), 'p_1').likeCount;
    const liking = communityRepository.toggleLike('p_1');
    expect(communityRepository.isLiked(getState(), 'p_1')).toBe(true);
    expect(communityRepository.getPost(getState(), 'p_1').likeCount).toBe(before + 1);
    await liking;
    expect(communityRepository.getPost(getState(), 'p_1').likeCount).toBe(10);
  });

  test('a failed like is undone', async () => {
    offlineApi();
    const before = communityRepository.getPost(getState(), 'p_1');
    await expect(communityRepository.toggleLike('p_1')).rejects.toMatchObject({ isNetworkError: true });
    expect(communityRepository.getPost(getState(), 'p_1')).toMatchObject({ liked: before.liked, likeCount: before.likeCount });
  });

  test('comments and replies are threaded', async () => {
    let n = 0;
    mockApi({
      'POST /posts/p_3/comments': ({ body }) => ({
        id: `c_new_${++n}`,
        postId: 'p_3',
        authorId: getState().currentUserId,
        parentId: body.parentId || null,
        text: body.text,
        createdAt: Date.now() + n,
      }),
    });
    const before = communityRepository.commentCount(getState(), 'p_3');
    const comment = await communityRepository.addComment('p_3', ' Thanks for the heads-up. ');
    await communityRepository.addComment('p_3', 'Agreed.', comment.id);
    expect(communityRepository.commentCount(getState(), 'p_3')).toBe(before + 2);
    const thread = communityRepository.comments(getState(), 'p_3').find((c) => c.id === comment.id);
    expect(thread.text).toBe('Thanks for the heads-up.');
    expect(thread.replies.map((r) => r.text)).toEqual(['Agreed.']);
  });

  test('a vote stores the server results', async () => {
    mockApi({
      'POST /posts/p_4/vote': ({ body }) => ({
        pollOptions: [
          { id: 'o_1', label: 'Friday', votes: 7 },
          { id: 'o_2', label: 'Saturday', votes: 5 },
        ],
        pollTotal: 12,
        myVote: body.optionId,
      }),
    });
    await communityRepository.vote('p_4', 'o_2');
    const results = communityRepository.pollResults(getState(), communityRepository.getPost(getState(), 'p_4'));
    expect(results.total).toBe(12);
    expect(results.myVote).toBe('o_2');
  });

  test('joining a group follows the server', async () => {
    const g1 = communityRepository.getGroup(getState(), 'g_1');
    mockApi({ 'POST /groups/g_1/join': { ...g1, isMember: true, isAdmin: false, memberCount: 13 } });
    expect(communityRepository.isMember(getState(), 'g_1')).toBe(false);
    await communityRepository.joinGroup('g_1');
    expect(communityRepository.isMember(getState(), 'g_1')).toBe(true);
    expect(communityRepository.memberCount(getState(), 'g_1')).toBe(13);
  });

  test('a new group is sent with its photo and I am its admin', async () => {
    const photo = 'data:image/jpeg;base64,AAAA';
    const calls = mockApi({
      'POST /groups': ({ body }) => ({ ...body, id: 'g_new', coverUri: 'https://cdn.example.com/g_new.jpg', isMember: true, isAdmin: true, memberCount: 1 }),
    });
    const group = await communityRepository.createGroup({
      name: ' Versova Sunday Bakers ',
      description: 'Home bakers swapping recipes every Sunday.',
      interestId: 'cooking',
      coverUri: photo,
    });
    expect(calls[0].body).toMatchObject({ name: 'Versova Sunday Bakers', coverUri: photo });
    expect(communityRepository.getGroup(getState(), 'g_new').coverUri).toBe(group.coverUri);
    expect(communityRepository.isMember(getState(), 'g_new')).toBe(true);
  });

  test('a new group without a photo sends none', async () => {
    const calls = mockApi({ 'POST /groups': ({ body }) => ({ ...body, id: 'g_new', isMember: true, isAdmin: true, memberCount: 1 }) });
    await communityRepository.createGroup({ name: 'Board game nights', description: 'Weekly board games at the clubhouse.', interestId: 'board_games' });
    expect(calls[0].body.coverUri).toBeNull();
  });
});

describe('Feed reach', () => {
  const farPost = {
    id: 'p_far',
    authorId: 'u_far',
    type: 'tip',
    text: 'Avoid the Telibagh route today',
    localityId: 'loc_lucknow_telibagh',
    createdAt: Date.now(),
    likeCount: 0,
    commentCount: 0,
  };

  test('the Feed asks for the selected area and keeps to the areas the server says are nearby', async () => {
    const calls = mockApi({ 'GET /posts': { items: [], total: 0, localityIds: ['loc_andheri_w', 'loc_versova'] } });
    await communityRepository.load({});
    expect(calls[0].params).toMatchObject({ localityId: 'loc_andheri_w' });
    expect(getState().nearbyLocalityIds).toEqual(['loc_andheri_w', 'loc_versova']);
    const areas = new Set(communityRepository.feed(getState()).map((p) => p.localityId));
    expect([...areas].sort()).toEqual(['loc_andheri_w', 'loc_versova']);
  });

  test('a post from far away, seen on a profile, stays out of the Feed but shows on the profile', async () => {
    mockApi({
      'GET /posts': ({ params }) =>
        params.authorId ? { items: [farPost], total: 1 } : { items: [], total: 0, localityIds: ['loc_andheri_w'] },
    });
    await communityRepository.load({});
    const profileCall = await communityRepository.load({ authorId: 'u_far' });
    expect(profileCall.items).toHaveLength(1);
    expect(communityRepository.feed(getState()).map((p) => p.id)).not.toContain('p_far');
    expect(communityRepository.feed(getState(), { authorId: 'u_far' }).map((p) => p.id)).toEqual(['p_far']);
  });

  test('a profile or group load does not send the area or change the Feed', async () => {
    setState((s) => ({ ...s, nearbyLocalityIds: ['loc_andheri_w'] }));
    const calls = mockApi({ 'GET /posts': { items: [], total: 0 } });
    await communityRepository.load({ groupId: 'g_1' });
    expect(calls[0].params.localityId).toBeUndefined();
    expect(getState().nearbyLocalityIds).toEqual(['loc_andheri_w']);
  });

  test('changing area narrows the Feed to it until it reloads, and is undone if refused', async () => {
    setState((s) => ({ ...s, nearbyLocalityIds: ['loc_andheri_w', 'loc_versova'] }));
    mockApi({ 'PUT /localities/mine': {} });
    await profileRepository.setSelectedLocality('loc_juhu');
    expect(getState().nearbyLocalityIds).toEqual(['loc_juhu']);

    mockApi({ 'PUT /localities/mine': () => { throw serverError(400, 'Nukkd is not live in Powai yet'); } });
    await expect(profileRepository.setSelectedLocality('loc_powai')).rejects.toThrow();
    expect(getState().nearbyLocalityIds).toEqual(['loc_juhu']);
  });

  test('a new location in Profile moves every list to the new area', async () => {
    setState((s) => ({ ...s, nearbyLocalityIds: ['loc_andheri_w', 'loc_versova'], discoverIds: ['u_1'], searchResults: { 'all:cycle': {} } }));
    const telibagh = { id: 'loc_lucknow_telibagh', name: 'Telibagh', city: 'Lucknow', live: true };
    const calls = mockApi({
      'PUT /auth/profile': ({ body }) => ({
        _id: getState().currentUserId,
        city: body.city,
        state: body.state,
        localityId: telibagh.id,
        locality: telibagh,
      }),
      'GET /posts': { items: [], total: 0, localityIds: [telibagh.id, 'loc_lucknow_ashiyana'] },
      'GET /listings': { items: [], total: 0, localityIds: [telibagh.id, 'loc_lucknow_ashiyana'] },
    });
    await profileRepository.update({ city: 'Lucknow', state: 'Uttar Pradesh', area: 'Telibagh' });
    expect(calls[0].body).toMatchObject({ city: 'Lucknow', area: 'Telibagh' });
    expect(getState().selectedLocalityId).toBe(telibagh.id);
    expect(profileRepository.selectedLocality(getState()).name).toBe('Telibagh');
    // Until the lists reload, nothing from the old area shows.
    expect(getState().nearbyLocalityIds).toEqual([telibagh.id]);
    expect(communityRepository.feed(getState())).toEqual([]);
    expect(listingsRepository.query(getState())).toEqual([]);
    expect(getState().discoverIds).toEqual([]);
    expect(getState().searchResults).toEqual({});

    await communityRepository.load({});
    await listingsRepository.load({});
    expect(calls.slice(1).map((c) => c.params.localityId)).toEqual([telibagh.id, telibagh.id]);
    expect(getState().nearbyLocalityIds).toEqual([telibagh.id, 'loc_lucknow_ashiyana']);
  });

  test('saving other profile fields leaves the area and lists alone', async () => {
    setState((s) => ({ ...s, nearbyLocalityIds: ['loc_andheri_w', 'loc_versova'], discoverIds: ['u_1'] }));
    mockApi({ 'PUT /auth/profile': { _id: getState().currentUserId, bio: 'Hello', localityId: 'loc_andheri_w' } });
    await profileRepository.update({ bio: 'Hello' });
    expect(getState().selectedLocalityId).toBe('loc_andheri_w');
    expect(getState().nearbyLocalityIds).toEqual(['loc_andheri_w', 'loc_versova']);
    expect(getState().discoverIds).toEqual(['u_1']);
  });

  test('changing area starts Meet and Search afresh, and puts them back if refused', async () => {
    setState((s) => ({ ...s, discoverIds: ['u_1'], searchResults: { 'all:cycle': { buysell: ['l_1'] } } }));
    mockApi({ 'PUT /localities/mine': () => { throw serverError(400, 'Nukkd is not live in Powai yet'); } });
    await expect(profileRepository.setSelectedLocality('loc_powai')).rejects.toThrow();
    expect(getState().discoverIds).toEqual(['u_1']);
    expect(getState().searchResults).toEqual({ 'all:cycle': { buysell: ['l_1'] } });

    mockApi({ 'PUT /localities/mine': {} });
    await profileRepository.setSelectedLocality('loc_juhu');
    expect(getState().discoverIds).toEqual([]);
    expect(getState().searchResults).toEqual({});
  });
});

describe('Reports', () => {
  test('anything can be reported, groups and adult content included', async () => {
    const calls = mockApi({ 'POST /reports': { id: 'r_1', message: 'Thanks. Our team will review this report.' } });
    await moderationRepository.report({ targetType: 'group', targetId: 'g_1', reason: 'adult', details: ' Explicit cover photo ' });
    expect(calls[0].body).toEqual({ targetType: 'group', targetId: 'g_1', reason: 'adult', details: 'Explicit cover photo' });
    expect(catalog.REPORT_REASONS.map((r) => r.id)).toEqual(['adult', 'spam', 'inappropriate', 'harassment', 'scam', 'prohibited', 'other']);
  });
});

describe('Activities, Shops and Reuse reach', () => {
  const far = { localityId: 'loc_lucknow_telibagh', createdAt: Date.now() };
  const farActivity = {
    ...far,
    id: 'a_far',
    organiserId: 'u_far',
    title: 'Cricket at Telibagh',
    category: 'cricket',
    visibility: 'public',
    startAt: Date.now() + 3600e3,
    endAt: Date.now() + 7200e3,
    fee: 0,
    capacity: 10,
  };
  const farListing = { ...far, id: 'l_far', sellerId: 'u_far', title: 'Cycle', category: 'sports', status: 'active', price: 500 };
  const farShop = { ...far, id: 's_far', ownerId: 'u_far', name: 'Telibagh Stores', category: 'grocery' };
  const nearby = ['loc_andheri_w', 'loc_versova'];

  test.each([
    ['activities', '/activities', () => activitiesRepository.load({}), (s) => activitiesRepository.query(s), farActivity],
    ['listings', '/listings', () => listingsRepository.load({}), (s) => listingsRepository.query(s), farListing],
    ['shops', '/shops', () => shopsRepository.load({}), (s) => shopsRepository.query(s), farShop],
  ])('browsing %s asks for the selected area and keeps far-away items out', async (key, path, load, browse, item) => {
    const calls = mockApi({ [`GET ${path}`]: { items: [], total: 0, localityIds: nearby } });
    setState((s) => ({ ...s, [key]: [...s[key], item] }));
    await load();
    expect(calls[0].params).toMatchObject({ localityId: 'loc_andheri_w' });
    expect(getState().nearbyLocalityIds).toEqual(nearby);
    const shown = browse(getState());
    expect(shown.map((x) => x.id)).not.toContain(item.id);
    expect(shown.every((x) => nearby.includes(x.localityId))).toBe(true);
  });

  test('a person\'s own games, listings and shop load from anywhere and show on their profile', async () => {
    setState((s) => ({ ...s, nearbyLocalityIds: nearby }));
    const calls = mockApi({
      'GET /activities': { items: [farActivity], total: 1 },
      'GET /listings': { items: [farListing], total: 1 },
      'GET /shops': { items: [farShop], total: 1 },
    });
    await activitiesRepository.load({ organiserId: 'u_far' });
    await listingsRepository.load({ sellerId: 'u_far' });
    await shopsRepository.load({ ownerId: 'u_far' });
    expect(calls.map((c) => c.params.localityId)).toEqual([undefined, undefined, undefined]);
    expect(getState().nearbyLocalityIds).toEqual(nearby);
    expect(activitiesRepository.query(getState(), { organiserId: 'u_far' }).map((a) => a.id)).toEqual(['a_far']);
    expect(listingsRepository.bySeller(getState(), 'u_far').map((l) => l.id)).toEqual(['l_far']);
    expect(activitiesRepository.query(getState()).map((a) => a.id)).not.toContain('a_far');
  });

  test('browsing groups keeps to the nearby areas; my groups show wherever they are', async () => {
    const farGroup = { ...far, id: 'g_far', name: 'Telibagh Runners', interestId: 'running', isMember: true, memberCount: 4 };
    const calls = mockApi({
      'GET /groups': ({ params }) => (params.mine ? { items: [farGroup], total: 1 } : { items: [], total: 0, localityIds: nearby }),
    });
    await communityRepository.loadGroups({});
    await communityRepository.loadGroups({ mineOnly: true });
    expect(calls[0].params).toMatchObject({ localityId: 'loc_andheri_w' });
    expect(calls[1].params.localityId).toBeUndefined();
    expect(getState().nearbyLocalityIds).toEqual(nearby);
    expect(communityRepository.groups(getState()).map((g) => g.id)).not.toContain('g_far');
    expect(communityRepository.groups(getState()).every((g) => nearby.includes(g.localityId))).toBe(true);
    expect(communityRepository.groups(getState(), { mineOnly: true }).map((g) => g.id)).toContain('g_far');
  });

  test('a new group takes its area from the server, not the app', async () => {
    const calls = mockApi({ 'POST /groups': ({ body }) => ({ ...body, id: 'g_new', localityId: 'loc_andheri_w', isMember: true, memberCount: 1 }) });
    await communityRepository.createGroup({ name: 'Runners', description: 'Morning runs.', interestId: 'running' });
    expect(calls[0].body.localityId).toBeUndefined();
  });

  test('search asks for the selected area, and on-device shop matches keep to it', async () => {
    setState((s) => ({ ...s, nearbyLocalityIds: nearby, shops: [...s.shops, farShop] }));
    expect(searchRepository.search(getState(), { query: 'Telibagh' }).shops).toEqual([]);
    const calls = mockApi({ 'GET /search': { buysell: [], shops: [], community: [], activities: [], meetlocals: [], total: 0 } });
    await searchRepository.load({ query: 'Telibagh' });
    expect(calls[0].params).toMatchObject({ q: 'Telibagh', localityId: 'loc_andheri_w' });
  });
});

describe('Activities', () => {
  test('RSVP and cancel follow the server', async () => {
    const a1 = activitiesRepository.getById(getState(), 'a_1');
    const spots = activitiesRepository.spotsLeft(getState(), a1);
    mockApi({
      'POST /activities/a_1/rsvp': { ...a1, isGoing: true, goingCount: a1.goingCount + 1 },
      'DELETE /activities/a_1/rsvp': { ...a1, isGoing: false },
      'GET /activities/a_1/participants': { items: [], organiser: null },
    });
    await activitiesRepository.rsvp('a_1');
    expect(activitiesRepository.isGoing(getState(), 'a_1')).toBe(true);
    expect(activitiesRepository.spotsLeft(getState(), activitiesRepository.getById(getState(), 'a_1'))).toBe(spots - 1);
    await activitiesRepository.cancelRsvp('a_1');
    expect(activitiesRepository.isGoing(getState(), 'a_1')).toBe(false);
    expect(activitiesRepository.spotsLeft(getState(), activitiesRepository.getById(getState(), 'a_1'))).toBe(spots);
  });

  test('a full activity refuses new RSVPs', async () => {
    const activity = activitiesRepository.getById(getState(), 'a_7');
    expect(activitiesRepository.isFull(getState(), activity)).toBe(true);
    mockApi({ 'POST /activities/a_7/rsvp': () => { throw serverError(400, 'This activity is full.'); } });
    await expect(activitiesRepository.rsvp('a_7')).rejects.toThrow(/full/i);
    expect(activitiesRepository.isGoing(getState(), 'a_7')).toBe(false);
  });

  test('my activities separates hosting from attending', () => {
    const mine = activitiesRepository.mine(getState());
    expect(mine.hosting.map((a) => a.id)).toEqual(['a_9']);
    expect(mine.attending.map((a) => a.id)).toEqual(['a_3']);
  });
});

describe('Meet Locals', () => {
  test('connection request moves through none, outgoing and cancelled', async () => {
    mockApi({
      'POST /connections/u_aarav': { userId: 'u_aarav', connectionStatus: 'outgoing' },
      'DELETE /connections/u_aarav': { userId: 'u_aarav', connectionStatus: 'none' },
    });
    expect(connectionsRepository.statusWith(getState(), 'u_aarav')).toBe('none');
    await expect(connectionsRepository.sendRequest('u_aarav')).resolves.toBe('outgoing');
    expect(connectionsRepository.statusWith(getState(), 'u_aarav')).toBe('outgoing');
    await connectionsRepository.cancelRequest('u_aarav');
    expect(connectionsRepository.statusWith(getState(), 'u_aarav')).toBe('none');
  });

  test('accepting an incoming request connects both people', async () => {
    mockApi({ 'POST /connections/u_rohan/accept': { userId: 'u_rohan', connectionStatus: 'connected' } });
    expect(connectionsRepository.statusWith(getState(), 'u_rohan')).toBe('incoming');
    await connectionsRepository.accept('u_rohan');
    expect(connectionsRepository.statusWith(getState(), 'u_rohan')).toBe('connected');
    expect(connectionsRepository.list(getState()).connected).toContain('u_rohan');
  });

  test('a refused request explains why and changes nothing', async () => {
    mockApi({ 'POST /connections/u_farhan': () => { throw serverError(403, 'Farhan is not accepting requests right now'); } });
    await expect(connectionsRepository.sendRequest('u_farhan')).rejects.toThrow('Farhan is not accepting requests right now');
    expect(connectionsRepository.statusWith(getState(), 'u_farhan')).toBe('none');
  });

  test('hidden and blocked people never appear in discovery', async () => {
    setState((s) => ({ ...s, discoverIds: s.users.map((u) => u.id) }));
    mockApi({ 'POST /users/:id/hide': { message: 'Hidden' }, 'POST /users/:id/block': { message: 'Blocked' } });
    await connectionsRepository.hideProfile('u_aarav');
    await moderationRepository.blockUser('u_priya');
    const ids = connectionsRepository.discover(getState()).map((u) => u.id);
    expect(ids).not.toContain('u_aarav');
    expect(ids).not.toContain('u_priya');
    expect(ids).not.toContain(getState().currentUserId);
    expect(ids.length).toBeGreaterThan(0);
  });

  test('blocking removes the connection and hides their content', async () => {
    mockApi({ 'POST /users/u_priya/block': { message: 'Blocked' } });
    await moderationRepository.blockUser('u_priya');
    const state = getState();
    expect(connectionsRepository.statusWith(state, 'u_priya')).toBe('none');
    expect(listingsRepository.query(state).some((l) => l.sellerId === 'u_priya')).toBe(false);
    expect(communityRepository.feed(state).some((p) => p.authorId === 'u_priya')).toBe(false);
    expect(inboxRepository.conversations(state).some((c) => c.memberIds.includes('u_priya'))).toBe(false);
  });

  test('a failed block changes nothing', async () => {
    offlineApi();
    await expect(moderationRepository.blockUser('u_priya')).rejects.toBeTruthy();
    expect(moderationRepository.isBlocked(getState(), 'u_priya')).toBe(false);
  });

  test('public profiles carry no precise location or private contact data', () => {
    const forbidden = /lat|lng|longitude|coord|gps|phone|email|address/i;
    getState().users.forEach((user) => {
      expect(Object.keys(user).filter((key) => forbidden.test(key))).toEqual([]);
      expect(typeof user.localityId).toBe('string');
    });
    getState().localities.forEach((locality) => expect(Object.keys(locality).sort()).toEqual(['city', 'id', 'imageUri', 'live', 'name']));
  });
});

describe('Profile', () => {
  test('profile changes show at once, are saved with account names, and are undone if refused', async () => {
    const calls = mockApi({
      'PUT /auth/profile': ({ body }) => ({ _id: getState().currentUserId, fullName: body.fullName, bio: body.bio, interests: ['movies'] }),
    });
    await profileRepository.update({ displayName: 'Asha K', bio: 'Hello' });
    expect(calls[0].body).toEqual({ fullName: 'Asha K', bio: 'Hello' });
    expect(profileRepository.me(getState())).toMatchObject({ displayName: 'Asha K', bio: 'Hello' });

    mockApi({ 'PUT /auth/profile': () => { throw serverError(400, 'Choose who can find you'); } });
    const before = profileRepository.me(getState()).visibility;
    const saving = profileRepository.update({ visibility: 'nobody' });
    expect(profileRepository.me(getState()).visibility).toBe('nobody');
    await expect(saving).rejects.toThrow('Choose who can find you');
    expect(profileRepository.me(getState()).visibility).toBe(before);
  });

  test('changing locality is undone when the server refuses it', async () => {
    mockApi({ 'PUT /localities/mine': () => { throw serverError(400, 'Nukkd is not live in Powai yet'); } });
    await expect(profileRepository.setSelectedLocality('loc_powai')).rejects.toThrow('Nukkd is not live in Powai yet');
    expect(getState().selectedLocalityId).toBe('loc_andheri_w');
  });

  test('a guest can browse another locality without saving it', async () => {
    setState((s) => ({ ...s, currentUserId: null }));
    const calls = mockApi({});
    await profileRepository.setSelectedLocality('loc_versova');
    expect(getState().selectedLocalityId).toBe('loc_versova');
    expect(calls).toEqual([]);
  });
});

describe('Inbox', () => {
  test('a sent message is appended and moves the chat to the top', async () => {
    const calls = mockApi({
      'POST /conversations/cv_2/messages': ({ body }) => ({
        id: 'm_new',
        conversationId: 'cv_2',
        senderId: getState().currentUserId,
        text: body.text,
        createdAt: Date.now(),
        readAt: null,
      }),
    });
    const before = inboxRepository.messages(getState(), 'cv_2').length;
    await inboxRepository.sendMessage('cv_2', '  See you on Friday  ');
    expect(calls[0].body).toEqual({ text: 'See you on Friday' });
    const messages = inboxRepository.messages(getState(), 'cv_2');
    expect(messages).toHaveLength(before + 1);
    expect(messages[messages.length - 1].text).toBe('See you on Friday');
    expect(inboxRepository.conversations(getState())[0].id).toBe('cv_2');
    await expect(inboxRepository.sendMessage('cv_2', '   ')).resolves.toBeNull();
    expect(calls).toHaveLength(1);
  });

  test('opening a conversation clears its unread count', async () => {
    const calls = mockApi({ 'POST /conversations/cv_3/read': { message: 'ok' } });
    expect(inboxRepository.unreadTotal(getState())).toBe(3);
    await inboxRepository.markRead('cv_3');
    expect(inboxRepository.unreadCount(getState(), 'cv_3')).toBe(0);
    expect(inboxRepository.unreadTotal(getState())).toBe(1);
    expect(calls).toHaveLength(1);
  });

  test('starting a conversation opens the one the server returns', async () => {
    mockApi({ 'POST /conversations': ({ body }) => ({ id: 'cv_9', memberIds: [getState().currentUserId, body.userId], otherUserId: body.userId, createdAt: Date.now() }) });
    await expect(inboxRepository.startConversation('u_tanvi')).resolves.toBe('cv_9');
    expect(inboxRepository.getConversation(getState(), 'cv_9').otherUserId).toBe('u_tanvi');
  });
});

describe('Notifications', () => {
  test('mark one and mark all as read', async () => {
    mockApi({ 'POST /notifications/:id/read': { message: 'ok' }, 'POST /notifications/read-all': { message: 'ok' } });
    expect(notificationsRepository.unreadCount(getState())).toBe(4);
    await notificationsRepository.markRead('n_1');
    expect(notificationsRepository.unreadCount(getState())).toBe(3);
    await notificationsRepository.markAllRead();
    expect(notificationsRepository.unreadCount(getState())).toBe(0);
  });

  test('a preference flips at once and flips back if refused', async () => {
    offlineApi();
    const before = notificationsRepository.prefs(getState()).community;
    await expect(notificationsRepository.setPref('community', !before)).rejects.toBeTruthy();
    expect(notificationsRepository.prefs(getState()).community).toBe(before);
  });

  test('covers every notification type', () => {
    const types = new Set(notificationsRepository.list(getState()).map((n) => n.type));
    ['message', 'comment', 'listing', 'shop', 'activity', 'community', 'connection'].forEach((type) => expect(types.has(type)).toBe(true));
  });
});

describe('Global search', () => {
  test('before the server answers, matches already loaded are grouped by module', () => {
    const results = searchRepository.search(getState(), { query: 'yoga' });
    expect(results.buysell.map((l) => l.id)).toEqual(['l_10']);
    expect(results.activities.map((a) => a.id)).toEqual(['a_3']);
    expect(results.community.map((p) => p.id)).toEqual(['p_11']);
  });

  test('once the server answers, its results are shown', async () => {
    const l4 = listingsRepository.getById(getState(), 'l_4');
    const calls = mockApi({
      'GET /search': { buysell: [l4], shops: [], community: [], activities: [], meetlocals: [{ id: 'u_new', displayName: 'Nikhil', interests: [] }] },
    });
    await searchRepository.load({ query: ' Cycle ', module: 'all' });
    expect(calls[0].params).toEqual({ q: 'Cycle', module: 'all', localityId: 'loc_andheri_w' });
    const results = searchRepository.search(getState(), { query: 'cycle', module: 'all' });
    expect(results.buysell.map((l) => l.id)).toEqual(['l_4']);
    expect(results.meetlocals.map((u) => u.displayName)).toEqual(['Nikhil']);
    expect(results.total).toBe(2);
    expect(searchRepository.search(getState(), { query: '  ' }).total).toBe(0);
  });

  test('recent searches are de-duplicated and can be cleared', async () => {
    mockApi({ 'DELETE /search/recent': { message: 'Cleared' } });
    searchRepository.addRecent('Yoga');
    expect(searchRepository.recent(getState())).toEqual(['Yoga', 'bicycle', 'bookshop']);
    await searchRepository.clearRecent();
    expect(searchRepository.recent(getState())).toEqual([]);
  });

  test('a failed clear puts the list back', async () => {
    offlineApi();
    await expect(searchRepository.clearRecent()).rejects.toBeTruthy();
    expect(searchRepository.recent(getState())).toEqual(['bicycle', 'yoga', 'bookshop']);
  });
});

describe('helpers', () => {
  test('validation reports the first failing rule per field', () => {
    const rules = { name: [required('Required'), minLength(3, 'Too short')], age: [numeric({ min: 18, message: 'Adults only' })] };
    expect(validate(rules, { name: '', age: '' }).errors).toEqual({ name: 'Required' });
    expect(validate(rules, { name: 'Al', age: '12' }).errors).toEqual({ name: 'Too short', age: 'Adults only' });
    expect(validate(rules, { name: 'Alex', age: '30' }).isValid).toBe(true);
  });

  test('prices use Indian digit grouping', () => {
    expect(formatPrice(0)).toBe('Free');
    expect(formatPrice(650)).toBe('₹650');
    expect(formatPrice(52000)).toBe('₹52,000');
    expect(formatPrice(1250000)).toBe('₹12,50,000');
  });
});

describe('Refer & Grow', () => {
  const SUMMARY = {
    code: 'AB3K9Q',
    link: 'https://nukkd.rehabiphy.com/?ref=AB3K9Q#download',
    canRedeem: true,
    leaderboardOptIn: false,
    stats: { invited: 2, successful: 1, pending: 1, held: 0 },
    badges: [],
    current: null,
    next: { id: 'neighbourhood_connector', name: 'Neighbourhood Connector', threshold: 5, remaining: 4 },
    referrals: [
      {
        id: 'r1',
        user: { id: 'u_newbie', displayName: 'Neha Joshi', avatarUri: null, localityId: null },
        status: 'pending',
        step: 'profile',
        joinedAt: 1,
        successfulAt: null,
      },
    ],
  };

  test('your summary loads, and the people you invited can be opened', async () => {
    mockApi({ 'GET /referrals/me': SUMMARY });
    expect(referralsRepository.summary(getState())).toBeNull();
    await referralsRepository.loadSummary();
    expect(referralsRepository.summary(getState()).stats.successful).toBe(1);
    expect(profileRepository.getUser(getState(), 'u_newbie').displayName).toBe('Neha Joshi');
  });

  test('the shared message carries the code and the link', () => {
    const message = inviteMessage(SUMMARY);
    expect(message).toContain('AB3K9Q');
    expect(message).toContain(SUMMARY.link);
  });

  test("entering a friend's code adds them to Friends, once", async () => {
    setState((s) => ({ ...s, referrals: SUMMARY }));
    const calls = mockApi({
      'POST /referrals/redeem': { id: 'u_aarav', displayName: 'Aarav Shah', interests: [], connectionStatus: 'connected' },
    });
    expect(connectionsRepository.statusWith(getState(), 'u_aarav')).toBe('none');
    const friend = await referralsRepository.redeem(' ab3k9q ');
    expect(calls[0]).toMatchObject({ method: 'POST', path: '/referrals/redeem', body: { code: 'ab3k9q' } });
    expect(friend.displayName).toBe('Aarav Shah');
    expect(connectionsRepository.list(getState()).connected).toContain('u_aarav');
    expect(referralsRepository.summary(getState()).canRedeem).toBe(false);
  });

  test('a wrong code explains why and adds no one', async () => {
    setState((s) => ({ ...s, referrals: SUMMARY }));
    mockApi({
      'POST /referrals/redeem': () => {
        throw serverError(400, 'This invite code is not valid.', { code: 'This invite code is not valid.' });
      },
    });
    await expect(referralsRepository.redeem('ZZZZZZ')).rejects.toThrow('This invite code is not valid.');
    expect(referralsRepository.summary(getState()).canRedeem).toBe(true);
  });

  test('leaderboards are kept per month and place, and reload after consent changes', async () => {
    setState((s) => ({ ...s, referrals: SUMMARY }));
    const board = (month, scope) => ({
      month,
      scope,
      city: '',
      entries: [{ rank: 1, user: { id: 'u_champ', displayName: 'Champ' }, count: 9, badge: null, isMe: false }],
      me: { count: 0, rank: null, optIn: false },
    });
    const calls = mockApi({
      'GET /referrals/leaderboard': ({ params }) => board(params.month || '2026-12', params.scope || 'city'),
      'PUT /referrals/leaderboard-consent': ({ body }) => ({ leaderboardOptIn: body.optIn }),
    });
    await referralsRepository.loadLeaderboard();
    await referralsRepository.loadLeaderboard({ month: '2026-11', scope: 'all' });
    expect(referralsRepository.leaderboard(getState()).month).toBe('2026-12');
    expect(referralsRepository.leaderboard(getState(), { month: '2026-11', scope: 'all' }).scope).toBe('all');
    expect(calls[1].params).toEqual({ month: '2026-11', scope: 'all' });
    expect(profileRepository.getUser(getState(), 'u_champ')).toBeTruthy();

    await expect(referralsRepository.setLeaderboardOptIn(true)).resolves.toBe(true);
    expect(calls[2].body).toEqual({ optIn: true });
    expect(referralsRepository.summary(getState()).leaderboardOptIn).toBe(true);
    expect(referralsRepository.leaderboard(getState())).toBeNull();
  });
});
