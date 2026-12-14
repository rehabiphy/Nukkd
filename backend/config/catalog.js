// Reference ids shared with the app (app/src/data/catalog.js). The server only
// validates ids; labels and icons live in the app.

export const LISTING_CATEGORIES = ['electronics', 'furniture', 'home', 'fashion', 'books', 'sports', 'appliances', 'other'];
export const LISTING_CONDITIONS = ['new', 'like_new', 'good', 'fair'];
export const LISTING_STATUSES = ['active', 'reserved', 'sold', 'draft'];
export const LISTING_SORTS = ['newest', 'price_low', 'price_high'];

export const SHOP_CATEGORIES = ['grocery', 'fashion', 'electronics', 'home', 'sports', 'health', 'books', 'other'];
// pending: waiting for an admin; verified: approved; rejected: the admin asked
// for changes (see verificationNote); unverified: older shops never reviewed.
export const SHOP_VERIFICATION = ['verified', 'pending', 'rejected', 'unverified'];
export const SHOP_SORTS = ['rating', 'name', 'newest'];
export const MAX_SHOP_PHOTOS = 10;
export const MAX_REVIEW_PHOTOS = 3;

export const POST_TYPES = ['discussion', 'announcement', 'question', 'recommendation', 'poll', 'image'];
export const MODERATION_STATUSES = ['visible', 'under_review', 'removed'];
export const MAX_POLL_OPTIONS = 4;

export const ACTIVITY_CATEGORIES = ['fitness', 'workshops', 'arts', 'family', 'markets', 'social', 'sports', 'other'];
// The Activities tab holds games (sports and fitness meetups); everything else
// is an event and shows on the Events tab.
export const GAME_CATEGORIES = ['sports', 'fitness'];
export const ACTIVITY_VISIBILITY = ['public', 'cancelled'];

export const INTERESTS = [
  'fitness',
  'running',
  'cycling',
  'yoga',
  'reading',
  'cooking',
  'food',
  'gardening',
  'photography',
  'music',
  'art',
  'pets',
  'tech',
  'boardgames',
  'parenting',
  'volunteering',
  'travel',
  'movies',
];

export const PROFILE_VISIBILITY = ['everyone', 'locality', 'hidden'];
export const CONNECTION_PREFERENCES = ['open', 'shared_interests', 'closed'];

export const SAVED_KINDS = ['listing', 'shop', 'post', 'activity', 'profile'];
// 'moderation': something of yours was removed by Nukkd's admins. Always
// delivered: it has no switch in Settings.
export const NOTIFICATION_TYPES = ['message', 'comment', 'listing', 'shop', 'activity', 'community', 'connection', 'referral', 'moderation'];
// Everything in the app can be reported.
export const REPORT_TARGET_TYPES = ['listing', 'shop', 'post', 'comment', 'activity', 'group', 'user', 'conversation'];
// 'adult': sexual or adult content. Ids match the app's REPORT_REASONS.
export const REPORT_REASONS = ['spam', 'adult', 'inappropriate', 'harassment', 'scam', 'prohibited', 'other'];
export const REPORT_STATUSES = ['open', 'reviewed', 'actioned', 'dismissed'];
// What an admin did about a report.
export const REPORT_ACTIONS = ['removed', 'suspended', 'deleted', 'dismissed'];

export const SEARCH_MODULES = ['all', 'community', 'activities', 'shops', 'buysell', 'meetlocals'];

// Default notification preferences for a new account (Settings > Notifications).
export const DEFAULT_NOTIFICATION_PREFS = {
  push: true,
  message: true,
  comment: true,
  listing: true,
  shop: true,
  activity: true,
  community: false,
  connection: true,
  referral: true,
};

// Pilot localities. Ids match the app so saved data lines up. `live` areas are
// open; the rest take waitlist sign-ups. `center` is the middle of the area.
const at = (lat, lng) => ({ type: 'Point', coordinates: [lng, lat] });
export const LOCALITIES = [
  { _id: 'loc_andheri_w', name: 'Andheri West', city: 'Mumbai', live: true, center: at(19.1364, 72.8296) },
  { _id: 'loc_versova', name: 'Versova', city: 'Mumbai', live: true, center: at(19.131, 72.8147) },
  { _id: 'loc_juhu', name: 'Juhu', city: 'Mumbai', live: true, center: at(19.1075, 72.8263) },
  { _id: 'loc_bandra_w', name: 'Bandra West', city: 'Mumbai', live: true, center: at(19.0596, 72.8295) },
  { _id: 'loc_goregaon_e', name: 'Goregaon East', city: 'Mumbai', live: false, center: at(19.1663, 72.86) },
  { _id: 'loc_powai', name: 'Powai', city: 'Mumbai', live: false, center: at(19.1176, 72.906) },
];

// Shop hours and "today"/"weekend" filters are evaluated in the neighbourhood's
// time zone, not the server's.
export const TIME_ZONE = process.env.APP_TIME_ZONE || 'Asia/Kolkata';

// ---- Refer & Grow (services/referralService.js) ----
// Badges for successful referrals: recognition only, never money or credits.
export const REFERRAL_BADGES = [
  { id: 'first_connector', name: 'First Connector', threshold: 1 },
  { id: 'neighbourhood_connector', name: 'Neighbourhood Connector', threshold: 5 },
  { id: 'community_builder', name: 'Community Builder', threshold: 10 },
  { id: 'local_champion', name: 'Local Champion', threshold: 25 },
  { id: 'nukkd_ambassador', name: 'NUKKD Ambassador', threshold: 50 },
];

// pending: joined with a code, not active yet. successful: counts towards
// badges and the leaderboard. held: looked suspicious, waiting for an admin.
// rejected: an admin decided it does not count.
export const REFERRAL_STATUSES = ['pending', 'successful', 'held', 'rejected'];
