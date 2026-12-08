import {
  ME,
  buildConnections,
  buildConversations,
  buildLocalities,
  buildMessages,
  buildNotifications,
  buildSaved,
  buildUserReviews,
  buildUsers,
} from './people';
import { buildListings, buildShopProducts, buildShopReviews, buildShops } from './marketplace';
import { buildActivities, buildComments, buildGroupMembers, buildGroups, buildPosts, buildRsvps } from './neighbourhood';

import { createEmptyState } from '../store';

const HOUR = 3600000;
const DAY = 24 * HOUR;

// Timestamps are generated relative to "now" so the demo always looks current.
const timeHelpers = (now) => ({
  minutesAgo: (m) => now - m * 60000,
  hoursAgo: (h) => now - h * HOUR,
  daysAgo: (d) => now - d * DAY,
  inDays: (days, hour, minute = 0) => {
    const date = new Date(now + days * DAY);
    date.setHours(hour, minute, 0, 0);
    return date.getTime();
  },
});

// A signed-in session's cache as the server would fill it: sample people and
// content, with the per-viewer fields (going, liked, counts) the API sends.
// Used by tests and previews through resetStore(createSeedState()).
export const createSeedState = (now = Date.now()) => {
  const t = timeHelpers(now);
  const rsvps = buildRsvps(t);
  const comments = buildComments(t);
  const likedPostIds = ['p_2'];
  const participants = {};
  rsvps.forEach((r) => {
    participants[r.activityId] = [...(participants[r.activityId] || []), r.userId];
  });
  const activities = buildActivities(t).map((a) => {
    const going = participants[a.id] || [];
    return { ...a, goingCount: going.length, isGoing: going.includes(ME) };
  });
  const posts = buildPosts(t).map((p) => ({
    ...p,
    liked: likedPostIds.includes(p.id),
    commentCount: comments.filter((c) => c.postId === p.id).length,
    myVote: null,
  }));
  const messages = buildMessages(t);
  const notifications = buildNotifications(t);
  return {
    ...createEmptyState(),
    unread: {
      messages: messages.filter((m) => m.senderId !== ME && !m.readAt).length,
      notifications: notifications.filter((n) => !n.read).length,
    },
    currentUserId: ME,
    selectedLocalityId: 'loc_andheri_w',
    localities: buildLocalities(),
    users: buildUsers(t),
    listings: buildListings(t),
    shops: buildShops(t),
    shopProducts: buildShopProducts(),
    reviews: [...buildShopReviews(t), ...buildUserReviews(t)],
    posts,
    comments,
    groups: buildGroups(t),
    groupMembers: buildGroupMembers(),
    activities,
    participants,
    connections: buildConnections(t),
    conversations: buildConversations(t),
    messages,
    notifications,
    saved: buildSaved(t),
    recentSearches: ['bicycle', 'yoga', 'bookshop'],
  };
};

export { ME };
