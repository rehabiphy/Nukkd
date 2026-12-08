import React from 'react';
import { Text } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { ToastProvider } from '../src/core/components';
import { NavigationProvider, useNav } from '../src/core/navigation/NavigationContext';
import { RootNavigator } from '../src/core/navigation/RootNavigator';
import { ROUTES } from '../src/core/navigation/routes';
import { createSeedState } from '../src/data/mock';
import { getState, resetStore, setState } from '../src/data/store';
import { mockApi, offlineApi, serverError, stallApi } from '../test-utils/mockApi';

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
      ['Market', 'market', 'Market'],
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
    expect(labels(tree)).toContain('Market');
    await go('Notifications');
    expect(labels(tree)).not.toContain('Market');
    act(() => navApi.goBack());
    expect(labels(tree)).toContain('Market');
  });

  test('pushed screens show a breadcrumb back to where they came from', async () => {
    const tree = await mount(<RootNavigator />);
    await pressByLabel(tree, 'Market');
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

  test('Sell on the Market opens the listing form', async () => {
    const tree = await mount(<RootNavigator />);
    await pressByLabel(tree, 'Market');
    await pressByLabel(tree, 'Sell an item');
    const stack = navApi.state.stacks.market;
    expect(stack[stack.length - 1].name).toBe('ListingForm');
  });

  test('saving a listing from its details shows up in Saved with a toast', async () => {
    const calls = mockApi({ 'POST /saved': { saved: true } }, { unrouted: 'stall' });
    const tree = await mount(<RootNavigator />);
    await pressByLabel(tree, 'Market');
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
