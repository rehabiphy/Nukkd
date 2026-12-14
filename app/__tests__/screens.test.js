import React from 'react';
import { Share, Text } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { ToastProvider } from '../src/core/components';
import { NavigationProvider, useNav } from '../src/core/navigation/NavigationContext';
import { RootNavigator } from '../src/core/navigation/RootNavigator';
import { ROUTES } from '../src/core/navigation/routes';
import { createSeedState } from '../src/data/mock';
import { getState, resetStore, setState } from '../src/data/store';
import { mockApi, offlineApi, serverError, stallApi } from '../test-utils/mockApi';
import { activitiesRepository } from '../src/data/repositories';

jest.useFakeTimers();

// Params that let each detail screen resolve a sample record.
const PARAMS = {
  ListingDetails: { listingId: 'l_1' },
  ListingForm: { listingId: 'l_12' },
  ShopDetails: { shopId: 's_5' },
  ShopCatalogue: { shopId: 's_5' },
  ShopProductDetails: { productId: 'sp_15' },
  ShopReviews: { shopId: 's_5' },
  PostDetails: { postId: 'p_4' },
  PostForm: { postId: 'p_7' },
  GroupDetails: { groupId: 'g_2' },
  GroupMembers: { groupId: 'g_2' },
  ActivityDetails: { activityId: 'a_7' },
  ActivityForm: { activityId: 'a_9' },
  ActivityParticipants: { activityId: 'a_3' },
  RsvpConfirmation: { activityId: 'a_3' },
  PublicProfile: { userId: 'u_aarav' },
  Conversation: { conversationId: 'cv_1' },
  Search: { query: 'yoga' },
  ActivityResults: { kind: 'game' },
};

let navApi;
const mounted = [];
const NavProbe = () => {
  navApi = useNav();
  return null;
};

// Runs timers (debounced loads, toasts) and lets answered requests settle.
const settle = async () => {
  for (let i = 0; i < 3; i += 1) {
    await act(async () => {
      jest.advanceTimersByTime(600);
    });
  }
};

const mount = async (children) => {
  let tree;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <ToastProvider>
        <NavigationProvider>
          <NavProbe />
          {children}
        </NavigationProvider>
      </ToastProvider>,
    );
  });
  mounted.push(tree);
  await settle();
  return tree;
};

const textOf = (tree) =>
  tree.root
    .findAllByType(Text)
    .map((node) => (Array.isArray(node.props.children) ? node.props.children.join('') : String(node.props.children ?? '')))
    .join('\n');

const labels = (tree) =>
  tree.root.findAll((node) => typeof node.props.accessibilityLabel === 'string').map((node) => node.props.accessibilityLabel);

const pressByLabel = async (tree, label) => {
  const target = tree.root.findAll((node) => node.props.accessibilityLabel === label && typeof node.props.onPress === 'function')[0];
  expect(target).toBeDefined();
  await act(async () => {
    target.props.onPress();
  });
  await settle();
};

// Navigate, then let the pushed screen settle.
const go = async (name, params) => {
  await act(async () => navApi.navigate(name, params));
  await settle();
};

// Signed in as the sample user with a filled cache. The server does not
// answer unless a test routes a request.
beforeEach(() => {
  resetStore(createSeedState());
  stallApi();
});

// Unmount so no tree is still subscribed to the store when it is reset.
afterEach(() => {
  act(() => {
    mounted.splice(0).forEach((tree) => tree.unmount());
  });
});

describe('every screen renders', () => {
  Object.keys(ROUTES).forEach((name) => {
    test(`${name} with sample data`, async () => {
      const Screen = ROUTES[name];
      const tree = await mount(<Screen route={PARAMS[name] || {}} />);
      expect(tree.toJSON()).not.toBeNull();
    });
  });

  test('detail screens show a not-available state when the server has no such record', async () => {
    mockApi({});
    for (const name of ['ListingDetails', 'ShopDetails', 'ShopProductDetails', 'PostDetails', 'GroupDetails', 'ActivityDetails', 'Conversation']) {
      const Screen = ROUTES[name];
      const tree = await mount(<Screen route={{ listingId: 'x', shopId: 'x', productId: 'x', postId: 'x', groupId: 'x', activityId: 'x', conversationId: 'x' }} />);
      expect(textOf(tree)).toMatch(/not available|no longer/i);
    }
  });

  test('every screen renders for a guest', async () => {
    setState((s) => ({ ...s, currentUserId: null }));
    for (const name of ['Feed', 'Profile', 'MeetLocals', 'EditProfile', 'PrivacySettings', 'Saved', 'Notifications', 'MyActivities']) {
      const Screen = ROUTES[name];
      const tree = await mount(<Screen route={{}} />);
      expect(tree.toJSON()).not.toBeNull();
    }
  });
});

describe('main flows through the navigator', () => {
  test('the Feed opens with its header actions and no Services entry', async () => {
    const tree = await mount(<RootNavigator />);
    const all = labels(tree);
    expect(all).toContain('Locality: Andheri West. Tap to change.');
    expect(all).toContain('Messages, 3 unread');
    expect(all).toContain('Your profile');
    expect(all).toContain('New post');
    expect(textOf(tree)).not.toMatch(/\bservices?\b/i);
    expect(all.join('\n')).not.toMatch(/\bservices?\b/i);
  });

  test('bottom navigation has six tabs and each opens its root', async () => {
    const tree = await mount(<RootNavigator />);
    for (const [label, tab, root] of [
      ['Activities', 'play', 'Play'],
      ['Events', 'events', 'Events'],
      ['Shops', 'shops', 'Shops'],
      ['Reuse', 'market', 'Market'],
      ['Meet', 'meet', 'MeetLocals'],
      ['Feed', 'feed', 'Feed'],
    ]) {
      await pressByLabel(tree, label);
      expect(navApi.state.tab).toBe(tab);
      const stack = navApi.state.stacks[tab];
      expect(stack[stack.length - 1].name).toBe(root);
    }
  });

  test('the tab bar shows on tab roots and hides on pushed screens', async () => {
    const tree = await mount(<RootNavigator />);
    expect(labels(tree)).toContain('Reuse');
    await go('Notifications');
    expect(labels(tree)).not.toContain('Reuse');
    act(() => navApi.goBack());
    expect(labels(tree)).toContain('Reuse');
  });

  test('pushed screens show a breadcrumb back to where they came from', async () => {
    const tree = await mount(<RootNavigator />);
    await pressByLabel(tree, 'Reuse');
    await go('ListingDetails', { listingId: 'l_1' });
    await go('PublicProfile', { userId: 'u_aarav' });
    expect(textOf(tree)).toContain('Listing');
    await pressByLabel(tree, 'Go back');
    expect(navApi.state.stacks.market.map((e) => e.name)).toEqual(['Market', 'ListingDetails']);
  });

  test('header shortcuts open messages and the profile', async () => {
    const tree = await mount(<RootNavigator />);
    await pressByLabel(tree, 'Messages, 3 unread');
    expect(navApi.state.stacks.feed.map((e) => e.name)).toEqual(['Feed', 'Inbox']);
    act(() => navApi.goBack());
    await pressByLabel(tree, 'Your profile');
    expect(navApi.state.stacks.feed.map((e) => e.name)).toEqual(['Feed', 'Profile']);
  });

  test('Sell on Reuse opens the listing form', async () => {
    const tree = await mount(<RootNavigator />);
    await pressByLabel(tree, 'Reuse');
    await pressByLabel(tree, 'Sell an item');
    const stack = navApi.state.stacks.market;
    expect(stack[stack.length - 1].name).toBe('ListingForm');
  });

  test('saving a listing from its details shows up in Saved with a toast', async () => {
    const calls = mockApi({ 'POST /saved': { saved: true } }, { unrouted: 'stall' });
    const tree = await mount(<RootNavigator />);
    await pressByLabel(tree, 'Reuse');
    await go('ListingDetails', { listingId: 'l_1' });
    await pressByLabel(tree, 'Save listing');
    expect(calls.some((c) => c.method === 'POST' && c.path === '/saved')).toBe(true);
    expect(labels(tree)).toContain('Remove listing from Saved');
    expect(textOf(tree)).toContain('Saved');
    act(() => navApi.goBack());
    await pressByLabel(tree, 'Saved products');
    expect(navApi.state.stacks.market.map((e) => e.name)).toEqual(['Market', 'Saved']);
    expect(textOf(tree)).toContain('Products (2)');
  });

  test('a refused save is undone and the reason shows in a toast', async () => {
    mockApi(
      {
        'POST /saved': () => {
          throw serverError(404, 'Listing not found');
        },
      },
      { unrouted: 'stall' },
    );
    const tree = await mount(<RootNavigator />);
    await go('ListingDetails', { listingId: 'l_1' });
    await pressByLabel(tree, 'Save listing');
    expect(textOf(tree)).toContain('Listing not found');
    expect(labels(tree)).toContain('Save listing');
  });

  test('joining a game changes its state and shows the confirmation', async () => {
    const a1 = getState().activities.find((a) => a.id === 'a_1');
    mockApi({ 'POST /activities/a_1/rsvp': { ...a1, isGoing: true, goingCount: a1.goingCount + 1 } }, { unrouted: 'stall' });
    const tree = await mount(<RootNavigator />);
    await go('ActivityDetails', { activityId: 'a_1' });
    await pressByLabel(tree, 'Join game');
    const stack = navApi.state.stacks.feed;
    expect(stack[stack.length - 1].name).toBe('RsvpConfirmation');
    expect(textOf(tree)).toContain("You're in!");
    act(() => navApi.goBack());
    expect(labels(tree)).toContain('Cancel my RSVP');
  });

  test('a full activity disables RSVP', async () => {
    const tree = await mount(<RootNavigator />);
    await go('ActivityDetails', { activityId: 'a_7' });
    const button = tree.root.findAll(
      (node) => node.props.accessibilityLabel === 'Activity full. RSVP is unavailable.' && node.props.accessibilityState,
    )[0];
    expect(button.props.accessibilityState.disabled).toBe(true);
  });

  test('connection request shows its status on the profile', async () => {
    mockApi({ 'POST /connections/u_aarav': { userId: 'u_aarav', connectionStatus: 'outgoing' } }, { unrouted: 'stall' });
    const tree = await mount(<RootNavigator />);
    await go('PublicProfile', { userId: 'u_aarav' });
    await pressByLabel(tree, 'Connect');
    expect(labels(tree)).toContain('Cancel request');
    expect(textOf(tree)).toContain('Request sent');
  });

  test('empty listing form shows validation errors and stays on the form', async () => {
    const tree = await mount(<RootNavigator />);
    await go('ListingForm');
    await pressByLabel(tree, 'Preview');
    const text = textOf(tree);
    expect(text).toContain('Give your listing a title.');
    expect(text).toContain('Choose a category.');
    expect(navApi.state.stacks.feed[navApi.state.stacks.feed.length - 1].name).toBe('ListingForm');
  });

  test('notifications can be marked as read', async () => {
    mockApi({ 'POST /notifications/read-all': { marked: 4, unreadCount: 0 } }, { unrouted: 'stall' });
    const tree = await mount(<RootNavigator />);
    await go('Notifications');
    expect(textOf(tree)).toContain('4 unread notifications');
    await pressByLabel(tree, 'Mark all as read');
    expect(textOf(tree)).toContain('All caught up');
    expect(textOf(tree)).toContain('All notifications marked as read');
  });

  test('a blocked profile shows the blocked state with an unblock action', async () => {
    setState((s) => ({ ...s, blockedUserIds: ['u_kabir'] }));
    mockApi({ 'DELETE /users/u_kabir/block': { message: 'Unblocked' } }, { unrouted: 'stall' });
    const tree = await mount(<RootNavigator />);
    await go('PublicProfile', { userId: 'u_kabir' });
    expect(textOf(tree)).toContain('You blocked Kabir Shaikh');
    await pressByLabel(tree, 'Unblock');
    expect(labels(tree)).toContain('Connect');
  });

  test('changing locality updates the Feed header', async () => {
    mockApi({ 'PUT /localities/mine': { localityId: 'loc_bandra_w' } }, { unrouted: 'stall' });
    const tree = await mount(<RootNavigator />);
    await pressByLabel(tree, 'Locality: Andheri West. Tap to change.');
    await pressByLabel(tree, 'Bandra West, Mumbai');
    await pressByLabel(tree, 'Save locality');
    expect(labels(tree)).toContain('Locality: Bandra West. Tap to change.');
  });
});

describe('empty and error states', () => {
  test('lists show empty states when the server has nothing', async () => {
    setState((s) => ({ ...s, listings: [], shops: [], posts: [], activities: [], conversations: [], notifications: [], saved: [] }));
    const page = { items: [], total: 0, page: 1, hasMore: false };
    mockApi(
      {
        'GET /listings': page,
        'GET /shops': page,
        'GET /posts': page,
        'GET /activities': page,
        'GET /conversations': { ...page, unreadTotal: 0 },
        'GET /notifications': { ...page, unreadCount: 0 },
        'GET /saved': page,
      },
      { unrouted: 'stall' },
    );
    const expectations = {
      Feed: 'Your feed is quiet',
      Play: 'No games nearby yet',
      Events: 'Nothing scheduled nearby',
      Shops: 'No shops listed nearby yet',
      Market: 'No listings nearby yet',
      Inbox: 'No conversations yet',
      Notifications: 'No notifications',
      Saved: 'No saved products',
    };
    for (const [name, message] of Object.entries(expectations)) {
      const Screen = ROUTES[name];
      const tree = await mount(<Screen route={{}} />);
      expect(textOf(tree)).toContain(message);
    }
  });

  test('offline shows the error state with a retry action and a toast', async () => {
    setState((s) => ({ ...s, listings: [] }));
    offlineApi();
    const Screen = ROUTES.Market;
    const tree = await mount(<Screen route={{}} />);
    expect(textOf(tree)).toMatch(/internet connection/i);
    expect(labels(tree)).toContain('Try again');
  });
});

describe('shop verification on My shop', () => {
  const ownShop = (fields) => {
    const me = getState().currentUserId;
    setState((s) => ({ ...s, shops: s.shops.map((shop) => (shop.id === 's_5' ? { ...shop, ownerId: me, ...fields } : shop)) }));
    const shop = getState().shops.find((x) => x.id === 's_5');
    mockApi({ 'GET /shops/mine': shop }, { unrouted: 'stall' });
  };

  test('a rejected shop shows the admin reason and how to send it again', async () => {
    ownShop({ verification: 'rejected', verificationNote: 'Add a photo of the shop front.' });
    const Manage = ROUTES.ManageShop;
    const tree = await mount(<Manage route={{}} />);
    const text = textOf(tree);
    expect(text).toMatch(/rejected/i);
    expect(text).toContain('Add a photo of the shop front.');
    expect(text).toMatch(/goes back for review/);
  });

  test('a pending shop says the team is checking it', async () => {
    ownShop({ verification: 'pending', verificationNote: '' });
    const Manage = ROUTES.ManageShop;
    const tree = await mount(<Manage route={{}} />);
    expect(textOf(tree)).toMatch(/Our team is checking your shop/);
  });

  test('a verified shop shows no notice', async () => {
    ownShop({ verification: 'verified' });
    const Manage = ROUTES.ManageShop;
    const tree = await mount(<Manage route={{}} />);
    expect(textOf(tree)).toMatch(/verified/i);
    expect(textOf(tree)).not.toMatch(/Our team|not approved/);
  });
});

describe('shop photos and reviews', () => {
  const withShop = (fields) =>
    setState((s) => ({ ...s, shops: s.shops.map((shop) => (shop.id === 's_5' ? { ...shop, ...fields } : shop)) }));

  test('the shop page shows the gallery, and a photo opens full screen', async () => {
    withShop({ photos: ['https://cdn/front.jpg', 'https://cdn/inside.jpg', 'https://cdn/shelf.jpg'] });
    const Details = ROUTES.ShopDetails;
    const tree = await mount(<Details route={{ shopId: 's_5' }} />);
    const name = getState().shops.find((s) => s.id === 's_5').name;
    expect(textOf(tree)).toContain('Photos (3)');
    await pressByLabel(tree, `Open ${name.toLowerCase()} photo 2 of 3`);
    expect(textOf(tree)).toMatch(/2 \/ 3/);
    expect(labels(tree)).toContain('Close photos');
  });

  test('a shop with no photos shows no gallery to customers', async () => {
    withShop({ photos: [], coverUri: null });
    const Details = ROUTES.ShopDetails;
    const tree = await mount(<Details route={{ shopId: 's_5' }} />);
    expect(textOf(tree)).not.toMatch(/Photos \(/);
  });

  test('review photos show under the review', async () => {
    const review = getState().reviews.find((r) => r.targetType === 'shop' && r.targetId === 's_5');
    setState((s) => ({ ...s, reviews: s.reviews.map((r) => (r.id === review.id ? { ...r, images: ['https://cdn/r1.jpg'] } : r)) }));
    const Reviews = ROUTES.ShopReviews;
    const tree = await mount(<Reviews route={{ shopId: 's_5' }} />);
    expect(labels(tree)).toContain('Open review photo 1 of 1');
  });

  test('the review form takes photos', async () => {
    const Reviews = ROUTES.ShopReviews;
    const tree = await mount(<Reviews route={{ shopId: 's_5' }} />);
    await pressByLabel(tree, 'Write a review');
    expect(textOf(tree)).toContain('Photos (optional)');
    expect(labels(tree)).toContain('Add photo');
  });

  test('My shop has the photo gallery and the latest reviews', async () => {
    const me = getState().currentUserId;
    withShop({ ownerId: me, photos: ['https://cdn/front.jpg'] });
    mockApi({ 'GET /shops/mine': getState().shops.find((x) => x.id === 's_5') }, { unrouted: 'stall' });
    const Manage = ROUTES.ManageShop;
    const tree = await mount(<Manage route={{}} />);
    const text = textOf(tree);
    expect(text).toContain('Photos (1)');
    expect(text).toMatch(/Reviews \(\d+\)/);
    expect(labels(tree)).toEqual(expect.arrayContaining(['Add photo', 'Remove photo 1']));
  });
});

describe('shop opening hours', () => {
  const ownShop = (fields) => {
    const me = getState().currentUserId;
    setState((s) => ({ ...s, shops: s.shops.map((shop) => (shop.id === 's_5' ? { ...shop, ownerId: me, ...fields } : shop)) }));
  };

  test('hours are set per day, with a second range and a picked time, and sent as weekly hours', async () => {
    ownShop({ weeklyHours: [], openDays: [], hours: [{ label: 'Opening hours', value: 'Monday to saturday 4-8 pm' }] });
    const calls = mockApi(
      { 'GET /shops/mine': getState().shops.find((x) => x.id === 's_5'), 'PUT /shops/s_5': ({ body }) => ({ ...getState().shops.find((x) => x.id === 's_5'), ...body }) },
      { unrouted: 'stall' },
    );
    const Form = ROUTES.ShopForm;
    const tree = await mount(<Form route={{}} />);
    // The old free-text hours are shown as a reminder.
    expect(textOf(tree)).toContain('Monday to saturday 4-8 pm');

    // Monday: change the closing time to 8:30 PM, then add a second range.
    await pressByLabel(tree, 'Monday closes at 8 PM. Change.');
    await pressByLabel(tree, '30 minutes');
    await pressByLabel(tree, 'Set 8:30 PM');
    await pressByLabel(tree, 'Add hours on Monday');

    // Sunday opens with the hours of the day before it.
    const sunday = tree.root.find((n) => n.props.accessibilityLabel === 'Open on Sunday' && typeof n.props.onValueChange === 'function');
    await act(async () => sunday.props.onValueChange(true));

    await pressByLabel(tree, 'Save changes');
    const body = calls.find((c) => c.method === 'PUT').body;
    expect(body.weeklyHours.filter((r) => r.day === 1)).toEqual([
      { day: 1, opensAt: 600, closesAt: 1230 },
      { day: 1, opensAt: 1290, closesAt: 1440 },
    ]);
    expect(body.weeklyHours.filter((r) => r.day === 0)).toEqual([{ day: 0, opensAt: 600, closesAt: 1200 }]);
  });

  test('a shop with every day closed is refused before saving', async () => {
    ownShop({ weeklyHours: [{ day: 1, opensAt: 600, closesAt: 1200 }] });
    mockApi({ 'GET /shops/mine': getState().shops.find((x) => x.id === 's_5') }, { unrouted: 'stall' });
    const Form = ROUTES.ShopForm;
    const tree = await mount(<Form route={{}} />);
    const monday = tree.root.find((n) => n.props.accessibilityLabel === 'Open on Monday' && typeof n.props.onValueChange === 'function');
    await act(async () => monday.props.onValueChange(false));
    await pressByLabel(tree, 'Save changes');
    expect(textOf(tree)).toContain('Open on at least one day.');
  });

  test('the shop page lists the hours by day', async () => {
    ownShop({ weeklyHours: [1, 2, 3, 4, 5, 6].map((day) => ({ day, opensAt: 960, closesAt: 1230 })) });
    const Details = ROUTES.ShopDetails;
    const tree = await mount(<Details route={{ shopId: 's_5' }} />);
    const text = textOf(tree);
    expect(text).toContain('Mon – Sat');
    expect(text).toContain('4 PM – 8:30 PM');
    expect(text).toMatch(/Sun[\s\S]*Closed/);
  });
});

describe('city on the profile', () => {
  // The server answers a profile save with the whole account.
  const profileApi = () => {
    const meId = getState().currentUserId;
    return mockApi(
      { 'PUT /auth/profile': ({ body }) => ({ _id: meId, fullName: 'Me', ...body }) },
      { unrouted: 'stall' },
    );
  };

  test('the profile shows the city card, and a new city is saved at once', async () => {
    const calls = profileApi();
    const Profile = ROUTES.Profile;
    const tree = await mount(<Profile route={{}} />);
    expect(textOf(tree)).toContain('YOUR LOCATION');
    await pressByLabel(tree, 'Choose city');
    await pressByLabel(tree, 'Pune, Maharashtra');
    expect(calls.find((c) => c.method === 'PUT' && c.path === '/auth/profile').body).toEqual({ city: 'Pune', state: 'Maharashtra', area: '' });
    expect(textOf(tree)).toContain('Pune');
  });

  test('edit profile saves the city, and the neighbourhood is optional', async () => {
    setState((s) => ({ ...s, users: s.users.map((u) => (u.id === s.currentUserId ? { ...u, localityId: null } : u)) }));
    const calls = profileApi();
    const Edit = ROUTES.EditProfile;
    const tree = await mount(<Edit route={{}} />);
    await pressByLabel(tree, 'Choose city');
    await pressByLabel(tree, 'Jaipur, Rajasthan');
    await pressByLabel(tree, 'Save profile');
    const body = calls.find((c) => c.method === 'PUT' && c.path === '/auth/profile').body;
    expect(body).toMatchObject({ city: 'Jaipur', state: 'Rajasthan' });
    expect(body).not.toHaveProperty('localityId');
  });
});

describe('venue from Google Maps', () => {
  const SHIVAJI = {
    placeId: 'ChIJshivaji',
    name: 'Shivaji Park',
    address: 'Shivaji Park, Dadar West, Mumbai',
    lat: 19.026,
    lng: 72.8378,
    area: 'Dadar West',
    areaNames: ['Shivaji Park', 'Dadar West', 'Dadar'],
    city: 'Mumbai',
    state: 'Maharashtra',
  };

  const searchFor = async (tree, text) => {
    const input = tree.root.find((n) => n.props.placeholder === 'Search a ground, park or hall' && n.props.onChangeText);
    await act(async () => input.props.onChangeText(text));
    await settle();
  };

  test('a picked ground sets the venue and its locality comes from the map', async () => {
    const calls = mockApi(
      {
        'GET /localities/places': { items: [{ placeId: 'ChIJshivaji', name: 'Shivaji Park', address: 'Dadar West, Mumbai' }] },
        'GET /localities/places/:id': { place: SHIVAJI, localityId: null },
      },
      { unrouted: 'stall' },
    );
    const Form = ROUTES.ActivityForm;
    const tree = await mount(<Form route={{ kind: 'game' }} />);
    expect(labels(tree)).toContain('Andheri West');
    await pressByLabel(tree, 'Ground or court: search Google Maps');
    await searchFor(tree, 'shivaji park');
    const search = calls.find((c) => c.path === '/localities/places');
    expect(search.params).toMatchObject({ q: 'shivaji park' });
    expect(search.params.session).toMatch(/^s/);
    await pressByLabel(tree, 'Shivaji Park, Dadar West, Mumbai');

    expect(calls.find((c) => c.path === '/localities/places/ChIJshivaji').params.session).toBe(search.params.session);
    expect(labels(tree)).toContain('Ground or court: Shivaji Park. Tap to change.');
    expect(textOf(tree)).toContain('Dadar West, Mumbai');
    // The locality chips give way to the area from the map.
    expect(labels(tree)).not.toContain('Andheri West');
  });

  test('a venue not on the map can be used as typed, with the locality chosen by hand', async () => {
    mockApi({ 'GET /localities/places': { items: [] } }, { unrouted: 'stall' });
    const Form = ROUTES.ActivityForm;
    const tree = await mount(<Form route={{ kind: 'game' }} />);
    await pressByLabel(tree, 'Ground or court: search Google Maps');
    await searchFor(tree, 'Lane 4 turf');
    expect(textOf(tree)).toContain('Nothing on the map called “Lane 4 turf”.');
    await pressByLabel(tree, 'Use Lane 4 turf as typed');
    expect(labels(tree)).toContain('Ground or court: Lane 4 turf. Tap to change.');
    expect(labels(tree)).toContain('Andheri West');
  });

  test('the picked place is sent with the activity, and the server sets the locality', async () => {
    const calls = mockApi({ 'POST /activities': ({ body }) => ({ id: 'a_new', ...body, organiserId: getState().currentUserId }) }, { unrouted: 'stall' });
    const startAt = Date.now() + 86400000;
    await act(async () => {
      await activitiesRepository.create({
        title: 'Sunday cricket',
        description: 'Friendly tennis-ball match, all levels welcome.',
        category: 'sports',
        startAt,
        endAt: startAt + 7200000,
        venue: 'Shivaji Park',
        place: SHIVAJI,
        localityId: 'loc_andheri_w',
        capacity: 10,
        fee: 0,
      });
    });
    const body = calls.find((c) => c.method === 'POST').body;
    expect(body.place).toEqual(SHIVAJI);
    expect(body).not.toHaveProperty('localityId');
  });
});

describe('number field', () => {
  const { StepperField } = require('../src/core/components');

  const Harness = ({ onChange }) => {
    const [value, setValue] = React.useState(10);
    return (
      <StepperField
        label="How many can come"
        value={value}
        onChange={(n) => {
          setValue(n);
          onChange(n);
        }}
        min={2}
        max={500}
        unit="people"
        presets={[10, 20, 50, 1000]}
      />
    );
  };

  const box = (tree) => tree.root.find((n) => n.props.accessibilityLabel === 'How many can come' && n.props.onChangeText);
  const typeIn = async (tree, text) => act(async () => box(tree).props.onChangeText(text));
  const leave = async (tree) => act(async () => box(tree).props.onBlur());

  test('a number can be typed, and counts while it is in range', async () => {
    const onChange = jest.fn();
    const tree = await mount(<Harness onChange={onChange} />);
    await act(async () => box(tree).props.onFocus());
    await typeIn(tree, '');
    await typeIn(tree, '5');
    expect(onChange).toHaveBeenLastCalledWith(5);
    await typeIn(tree, '50');
    expect(onChange).toHaveBeenLastCalledWith(50);
    await leave(tree);
    expect(box(tree).props.value).toBe('50');
  });

  test('too big becomes the most allowed; too small becomes the least when the box is left', async () => {
    const onChange = jest.fn();
    const tree = await mount(<Harness onChange={onChange} />);
    await act(async () => box(tree).props.onFocus());
    await typeIn(tree, '900');
    expect(onChange).toHaveBeenLastCalledWith(500);
    expect(box(tree).props.value).toBe('500');
    await typeIn(tree, '1');
    expect(onChange).toHaveBeenLastCalledWith(500);
    await leave(tree);
    expect(onChange).toHaveBeenLastCalledWith(2);
    expect(box(tree).props.value).toBe('2');
  });

  test('an emptied box goes back to the number it had', async () => {
    const onChange = jest.fn();
    const tree = await mount(<Harness onChange={onChange} />);
    await act(async () => box(tree).props.onFocus());
    await typeIn(tree, '');
    await leave(tree);
    expect(onChange).not.toHaveBeenCalled();
    expect(box(tree).props.value).toBe('10');
  });

  test('quick picks and + / - still work, and out-of-range picks are left out', async () => {
    const onChange = jest.fn();
    const tree = await mount(<Harness onChange={onChange} />);
    expect(labels(tree)).not.toContain('1000 people');
    await pressByLabel(tree, '20 people');
    expect(box(tree).props.value).toBe('20');
    await pressByLabel(tree, 'Increase How many can come');
    expect(box(tree).props.value).toBe('21');
    await pressByLabel(tree, 'Decrease How many can come');
    expect(onChange).toHaveBeenLastCalledWith(20);
  });
});

describe('Refer & Grow', () => {
  const SUMMARY = {
    code: 'AB3K9Q',
    link: 'https://nukkd.rehabiphy.com/?ref=AB3K9Q#download',
    canRedeem: true,
    leaderboardOptIn: false,
    stats: { invited: 3, successful: 1, pending: 2, held: 0 },
    badges: [
      { id: 'first_connector', name: 'First Connector', threshold: 1, earned: true, earnedAt: Date.UTC(2026, 11, 2) },
      { id: 'neighbourhood_connector', name: 'Neighbourhood Connector', threshold: 5, earned: false, earnedAt: null },
    ],
    current: { id: 'first_connector', name: 'First Connector', threshold: 1 },
    next: { id: 'neighbourhood_connector', name: 'Neighbourhood Connector', threshold: 5, remaining: 4 },
    referrals: [
      { id: 'r1', user: { id: 'u_newbie', displayName: 'Neha Joshi' }, status: 'pending', step: 'activity', joinedAt: 1, successfulAt: null },
      { id: 'r2', user: { id: 'u_star', displayName: 'Sameer Rao' }, status: 'successful', step: 'successful', joinedAt: 1, successfulAt: 2 },
    ],
  };
  const BOARD = {
    month: '2026-12',
    scope: 'all',
    city: '',
    entries: [{ rank: 1, user: { id: 'u_champ', displayName: 'Kavya Iyer' }, count: 7, badge: { id: 'neighbourhood_connector', name: 'Neighbourhood Connector' }, isMe: false }],
    me: { count: 1, rank: null, optIn: false },
  };

  test('Friends shows your code to share, and leads to Refer & Grow', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' });
    mockApi({ 'GET /referrals/me': SUMMARY, 'GET /referrals/leaderboard': BOARD }, { unrouted: 'stall' });
    const tree = await mount(<RootNavigator />);
    await go('Connections');
    expect(textOf(tree)).toContain('AB3K9Q');
    await pressByLabel(tree, 'Share invite');
    expect(share).toHaveBeenCalledWith({ message: expect.stringContaining('AB3K9Q') });
    share.mockRestore();
  });

  test('Refer & Grow shows your numbers, badges, referrals and the leaderboard', async () => {
    mockApi({ 'GET /referrals/me': SUMMARY, 'GET /referrals/leaderboard': BOARD }, { unrouted: 'stall' });
    const tree = await mount(<RootNavigator />);
    await go('ReferAndGrow');
    const text = textOf(tree);
    expect(text).toContain('AB3K9Q');
    expect(text).toContain('Total invites');
    expect(text).toContain('4 more successful referrals to Neighbourhood Connector');
    expect(text).toContain('Neha Joshi');
    expect(text).toContain('waiting for their first post');
    expect(text).toContain('Kavya Iyer');
    expect(text).toContain('cannot be exchanged for money');
    expect(labels(tree).some((l) => /First Connector badge, earned/.test(l))).toBe(true);
  });

  test('agreeing to appear on the leaderboard is saved', async () => {
    const calls = mockApi(
      {
        'GET /referrals/me': SUMMARY,
        'GET /referrals/leaderboard': BOARD,
        'PUT /referrals/leaderboard-consent': ({ body }) => ({ leaderboardOptIn: body.optIn }),
      },
      { unrouted: 'stall' },
    );
    const tree = await mount(<RootNavigator />);
    await go('ReferAndGrow');
    const toggle = tree.root.find((n) => n.props.accessibilityLabel === 'Show me on the leaderboard' && n.props.onValueChange);
    await act(async () => toggle.props.onValueChange(true));
    await settle();
    expect(calls.find((c) => c.path === '/referrals/leaderboard-consent').body).toEqual({ optIn: true });
    expect(getState().referrals.leaderboardOptIn).toBe(true);
  });

  test("a new member can enter a friend's code", async () => {
    const calls = mockApi(
      {
        'GET /referrals/me': SUMMARY,
        'GET /referrals/leaderboard': BOARD,
        'POST /referrals/redeem': { id: 'u_aarav', displayName: 'Aarav Shah', interests: [], connectionStatus: 'connected' },
      },
      { unrouted: 'stall' },
    );
    const tree = await mount(<RootNavigator />);
    await go('ReferAndGrow');
    await pressByLabel(tree, "Have a friend's invite code?");
    const field = tree.root.find((n) => n.props.accessibilityLabel === 'Invite code' && n.props.onChangeText);
    await act(async () => field.props.onChangeText('xy7-p2q'));
    await pressByLabel(tree, 'Add friend');
    expect(calls.find((c) => c.path === '/referrals/redeem').body).toEqual({ code: 'xy7-p2q' });
    expect(getState().connections.some((c) => c.status === 'accepted' && [c.fromUserId, c.toUserId].includes('u_aarav'))).toBe(true);
    expect(labels(tree)).not.toContain("Have a friend's invite code?");
  });

  test('the leaderboard switches to last month', async () => {
    const calls = mockApi(
      {
        'GET /referrals/me': SUMMARY,
        'GET /referrals/leaderboard': ({ params }) => ({ ...BOARD, month: params.month || '2026-12' }),
      },
      { unrouted: 'stall' },
    );
    const tree = await mount(<RootNavigator />);
    await go('Leaderboard');
    expect(textOf(tree)).toContain('Kavya Iyer');
    expect(textOf(tree)).toContain('December 2026');
    await pressByLabel(tree, 'November 2026');
    expect(calls.some((c) => c.path === '/referrals/leaderboard' && c.params.month === '2026-11')).toBe(true);
  });
});
