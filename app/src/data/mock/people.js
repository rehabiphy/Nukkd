// Demo people and everything that hangs off them. All names are fictional.
// Profiles carry a general locality only; there are no coordinates anywhere.

import { PHOTOS } from './photos';

export const ME = 'u_me';

// `live` localities are in the pilot; the rest take waitlist sign-ups.
export const buildLocalities = () => [
  { id: 'loc_andheri_w', name: 'Andheri West', city: 'Mumbai', live: true, imageUri: PHOTOS.welcome },
  { id: 'loc_versova', name: 'Versova', city: 'Mumbai', live: true, imageUri: PHOTOS.runners },
  { id: 'loc_juhu', name: 'Juhu', city: 'Mumbai', live: true, imageUri: PHOTOS.cricketGround },
  { id: 'loc_bandra_w', name: 'Bandra West', city: 'Mumbai', live: true, imageUri: PHOTOS.cultural },
  { id: 'loc_goregaon_e', name: 'Goregaon East', city: 'Mumbai', live: false, imageUri: PHOTOS.yogaPark },
  { id: 'loc_powai', name: 'Powai', city: 'Mumbai', live: false, imageUri: PHOTOS.cycling },
];

const user = (id, displayName, localityId, interests, bio, publicDetails, joinedDaysAgo, t, extra = {}) => ({
  id,
  displayName,
  avatarUri: null,
  bio,
  interests,
  localityId,
  publicDetails,
  visibility: 'everyone',
  connectionPreference: 'open',
  showLocality: true,
  joinedAt: t.daysAgo(joinedDaysAgo),
  ...extra,
});

export const buildUsers = (t) => [
  user(ME, 'You', 'loc_andheri_w', ['fitness', 'reading', 'cycling', 'food'], 'New to the neighbourhood and keen to meet people.', '', 20, t, {
    visibility: 'locality',
  }),
  user('u_aarav', 'Aarav Mehta', 'loc_andheri_w', ['cycling', 'cooking', 'fitness', 'photography'], 'Weekend cyclist and amateur baker. Always up for a morning ride.', 'Usually free on Saturday mornings.', 240, t),
  user('u_priya', 'Priya Nair', 'loc_andheri_w', ['reading', 'boardgames', 'music', 'gardening'], 'Book club host. Looking for fellow readers and board-game nights.', 'Runs Paper Trail Books & Stationery.', 410, t),
  user('u_rohan', 'Rohan Kulkarni', 'loc_versova', ['running', 'fitness', 'tech', 'travel'], 'Training for my first half marathon. Slow but consistent.', 'Organises the Sunday beach walk.', 180, t),
  user('u_sneha', 'Sneha Iyer', 'loc_andheri_w', ['gardening', 'cooking', 'volunteering', 'pets'], 'Terrace gardener and compost enthusiast.', 'Happy to share cuttings and seeds.', 320, t, {
    connectionPreference: 'shared_interests',
  }),
  user('u_kabir', 'Kabir Shaikh', 'loc_juhu', ['photography', 'tech', 'movies', 'travel'], 'Photographer. I run a small electronics store in Juhu.', '', 500, t),
  user('u_ananya', 'Ananya Desai', 'loc_andheri_w', ['yoga', 'parenting', 'art', 'reading'], 'New parent. Yoga in the mornings, picture books in the evenings.', 'Hosts community yoga on weekends.', 150, t),
  user('u_vikram', 'Vikram Rao', 'loc_versova', ['boardgames', 'volunteering', 'reading', 'music'], 'Retired teacher. Chess, long walks and volunteering.', '', 620, t),
  user('u_meera', 'Meera Joshi', 'loc_andheri_w', ['gardening', 'food', 'art', 'cooking'], 'Plants, pots and home-grown herbs.', "Runs Meera's Kitchen Garden.", 380, t),
  user('u_farhan', 'Farhan Qureshi', 'loc_juhu', ['fitness', 'tech', 'movies', 'food'], 'Football on Sundays, code during the week.', '', 95, t, {
    connectionPreference: 'closed',
  }),
  user('u_tanvi', 'Tanvi Patil', 'loc_bandra_w', ['art', 'photography', 'pets', 'travel'], 'Illustrator. I host sketch walks around old neighbourhoods.', '', 210, t),
];

export const buildConnections = (t) => [
  { id: 'cr_1', fromUserId: ME, toUserId: 'u_priya', status: 'accepted', createdAt: t.daysAgo(9) },
  { id: 'cr_2', fromUserId: 'u_rohan', toUserId: ME, status: 'pending', createdAt: t.hoursAgo(5) },
  { id: 'cr_3', fromUserId: ME, toUserId: 'u_tanvi', status: 'pending', createdAt: t.daysAgo(1) },
];

export const buildConversations = (t) => [
  { id: 'cv_1', memberIds: [ME, 'u_kabir'], context: { type: 'listing', id: 'l_1', title: 'MacBook Air M1 (8GB / 256GB)' }, createdAt: t.hoursAgo(6) },
  { id: 'cv_2', memberIds: [ME, 'u_priya'], context: null, createdAt: t.daysAgo(8) },
  { id: 'cv_3', memberIds: [ME, 'u_meera'], context: { type: 'shop', id: 's_5', title: "Meera's Kitchen Garden" }, createdAt: t.daysAgo(2) },
  { id: 'cv_4', memberIds: [ME, 'u_rohan'], context: { type: 'activity', id: 'a_1', title: 'Sunday Morning Walk at Juhu Beach' }, createdAt: t.daysAgo(3) },
];

const message = (id, conversationId, senderId, text, createdAt, read = true) => ({
  id,
  conversationId,
  senderId,
  text,
  createdAt,
  readAt: read ? createdAt + 60000 : null,
});

export const buildMessages = (t) => [
  message('m_1', 'cv_1', ME, 'Hi, is the MacBook still available?', t.hoursAgo(6)),
  message('m_2', 'cv_1', 'u_kabir', 'Yes, it is. Battery health is at 91%.', t.hoursAgo(5.5)),
  message('m_3', 'cv_1', ME, 'Great. Could I see it this weekend?', t.hoursAgo(5)),
  message('m_4', 'cv_1', 'u_kabir', 'Saturday after 11 works. I can meet near the Juhu circle.', t.hoursAgo(1), false),

  message('m_5', 'cv_2', 'u_priya', 'Welcome to the neighbourhood! We meet for book club every second Friday.', t.daysAgo(8)),
  message('m_6', 'cv_2', ME, 'Thank you! What are you reading this month?', t.daysAgo(8) + 1800000),
  message('m_7', 'cv_2', 'u_priya', 'A short story collection, easy to join midway.', t.daysAgo(7)),
  message('m_8', 'cv_2', ME, "Perfect, I'll come along.", t.daysAgo(7) + 600000),

  message('m_9', 'cv_3', ME, 'Do you have curry leaf saplings in stock?', t.daysAgo(2)),
  message('m_10', 'cv_3', 'u_meera', 'A fresh batch arrived this morning.', t.hoursAgo(20), false),
  message('m_11', 'cv_3', 'u_meera', 'I can keep two aside for you until Friday.', t.hoursAgo(19.5), false),

  message('m_12', 'cv_4', 'u_rohan', 'We start from the north end of the beach at 6:30.', t.daysAgo(3)),
  message('m_13', 'cv_4', ME, 'Noted. See you there.', t.daysAgo(3) + 900000),
];

export const buildNotifications = (t) => [
  { id: 'n_1', type: 'message', title: 'New message from Kabir Shaikh', body: 'Saturday after 11 works. I can meet near the Juhu circle.', createdAt: t.hoursAgo(1), read: false, target: { route: 'Conversation', params: { conversationId: 'cv_1' } } },
  { id: 'n_2', type: 'connection', title: 'Rohan Kulkarni wants to connect', body: 'You both like fitness.', createdAt: t.hoursAgo(5), read: false, target: { route: 'PublicProfile', params: { userId: 'u_rohan' } } },
  { id: 'n_3', type: 'comment', title: 'Sneha Iyer replied to your post', body: 'The nursery near the metro station has good compost.', createdAt: t.hoursAgo(9), read: false, target: { route: 'PostDetails', params: { postId: 'p_7' } } },
  { id: 'n_4', type: 'activity', title: 'Reminder: Community Yoga in the Park', body: 'Starts tomorrow morning. You are on the list.', createdAt: t.hoursAgo(14), read: false, target: { route: 'ActivityDetails', params: { activityId: 'a_3' } } },
  { id: 'n_5', type: 'listing', title: 'Your listing was saved', body: 'Someone saved "Three-tier Indoor Plant Stand".', createdAt: t.daysAgo(1), read: true, target: { route: 'ListingDetails', params: { listingId: 'l_12' } } },
  { id: 'n_6', type: 'shop', title: "Meera's Kitchen Garden added new items", body: 'Fresh herb saplings are now in the catalogue.', createdAt: t.daysAgo(1.5), read: true, target: { route: 'ShopDetails', params: { shopId: 's_5' } } },
  { id: 'n_7', type: 'community', title: '12 neighbours liked your post', body: '"Looking for a good compost supplier nearby"', createdAt: t.daysAgo(2), read: true, target: { route: 'PostDetails', params: { postId: 'p_7' } } },
  { id: 'n_8', type: 'activity', title: 'RSVP update', body: 'Board Game Evening is now full.', createdAt: t.daysAgo(3), read: true, target: { route: 'ActivityDetails', params: { activityId: 'a_7' } } },
];

export const buildUserReviews = (t) => [
  { id: 'rv_u1', targetType: 'user', targetId: ME, authorId: 'u_priya', rating: 5, text: 'Friendly and on time. The book was exactly as described.', createdAt: t.daysAgo(6) },
  { id: 'rv_u2', targetType: 'user', targetId: ME, authorId: 'u_aarav', rating: 4, text: 'Smooth handover, quick replies.', createdAt: t.daysAgo(12) },
  { id: 'rv_u3', targetType: 'user', targetId: 'u_kabir', authorId: 'u_farhan', rating: 5, text: 'Honest about the condition. Recommended.', createdAt: t.daysAgo(15) },
  { id: 'rv_u4', targetType: 'user', targetId: 'u_aarav', authorId: 'u_rohan', rating: 5, text: 'Great seller, cycle was well maintained.', createdAt: t.daysAgo(30) },
  { id: 'rv_u5', targetType: 'user', targetId: 'u_priya', authorId: 'u_vikram', rating: 4, text: 'Books were in good shape.', createdAt: t.daysAgo(40) },
];

export const buildSaved = (t) => [
  { id: 'sv_1', userId: ME, kind: 'listing', targetId: 'l_4', createdAt: t.daysAgo(1) },
  { id: 'sv_2', userId: ME, kind: 'shop', targetId: 's_5', createdAt: t.daysAgo(2) },
  { id: 'sv_3', userId: ME, kind: 'post', targetId: 'p_2', createdAt: t.daysAgo(2) },
  { id: 'sv_4', userId: ME, kind: 'activity', targetId: 'a_2', createdAt: t.daysAgo(3) },
  { id: 'sv_5', userId: ME, kind: 'profile', targetId: 'u_aarav', createdAt: t.daysAgo(4) },
];
