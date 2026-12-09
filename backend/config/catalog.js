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
export const NOTIFICATION_TYPES = ['message', 'comment', 'listing', 'shop', 'activity', 'community', 'connection'];
export const REPORT_TARGET_TYPES = ['listing', 'shop', 'post', 'comment', 'activity', 'user', 'conversation'];
export const REPORT_REASONS = ['spam', 'inappropriate', 'harassment', 'scam', 'prohibited', 'other'];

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
};

// Pilot localities. Ids match the app so saved data lines up. `live` areas are
// open; the rest take waitlist sign-ups.
export const LOCALITIES = [
  { _id: 'loc_andheri_w', name: 'Andheri West', city: 'Mumbai', live: true },
  { _id: 'loc_versova', name: 'Versova', city: 'Mumbai', live: true },
  { _id: 'loc_juhu', name: 'Juhu', city: 'Mumbai', live: true },
  { _id: 'loc_bandra_w', name: 'Bandra West', city: 'Mumbai', live: true },
  { _id: 'loc_goregaon_e', name: 'Goregaon East', city: 'Mumbai', live: false },
  { _id: 'loc_powai', name: 'Powai', city: 'Mumbai', live: false },
];

// Shop hours and "today"/"weekend" filters are evaluated in the neighbourhood's
// time zone, not the server's.
export const TIME_ZONE = process.env.APP_TIME_ZONE || 'Asia/Kolkata';
