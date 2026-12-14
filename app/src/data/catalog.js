// Static reference data: categories, interests and option lists.
// The app is organised as six tabs: Feed, Activities, Events, Shops, Reuse
// and Meet.
import { PHOTOS } from './mock/photos';

// Short form for compact tiles: "Grocery and daily needs" becomes "Grocery".
export const shortLabel = (item) => item.short || item.label.split(' and ')[0];

export const LISTING_CATEGORIES = [
  { id: 'electronics', label: 'Electronics', subcategories: ['Phones', 'Laptops', 'Audio', 'Cameras', 'Accessories'] },
  { id: 'furniture', label: 'Furniture', subcategories: ['Chairs', 'Tables', 'Beds', 'Storage', 'Sofas'] },
  { id: 'home', label: 'Home essentials', short: 'Home', subcategories: ['Decor', 'Kitchenware', 'Garden', 'Lighting'] },
  { id: 'fashion', label: 'Fashion', subcategories: ['Women', 'Men', 'Kids', 'Footwear', 'Accessories'] },
  { id: 'books', label: 'Books', subcategories: ['Fiction', 'Non-fiction', 'Textbooks', 'Children'] },
  { id: 'sports', label: 'Cycles and sports', subcategories: ['Cycles', 'Fitness gear', 'Outdoor', 'Team sports'] },
  { id: 'appliances', label: 'Appliances', subcategories: ['Kitchen', 'Washing machines', 'Cooling', 'Small appliances'] },
  { id: 'other', label: 'Other', subcategories: ['Miscellaneous'] },
];

export const LISTING_CONDITIONS = [
  { id: 'new', label: 'New' },
  { id: 'like_new', label: 'Like new' },
  { id: 'good', label: 'Good' },
  { id: 'fair', label: 'Fair' },
];

export const LISTING_STATUS_LABELS = { active: 'Active', reserved: 'Reserved', sold: 'Sold', draft: 'Draft' };

export const LISTING_SORTS = [
  { id: 'newest', label: 'Newest first' },
  { id: 'price_low', label: 'Price: low to high' },
  { id: 'price_high', label: 'Price: high to low' },
];

// `imageUri` is the photo on the Shops category tile.
export const SHOP_CATEGORIES = [
  { id: 'grocery', label: 'Grocery and daily needs', short: 'Grocery', imageUri: PHOTOS.grocery },
  { id: 'fashion', label: 'Fashion and tailoring', short: 'Fashion', imageUri: PHOTOS.tailor },
  { id: 'electronics', label: 'Electronics and repairs', short: 'Repairs', imageUri: PHOTOS.repairs },
  { id: 'home', label: 'Home and decor', short: 'Home', imageUri: PHOTOS.sofa },
  { id: 'sports', label: 'Sports and fitness', short: 'Sports', imageUri: PHOTOS.cycle },
  { id: 'health', label: 'Health and wellness', short: 'Wellness', imageUri: PHOTOS.salon },
  { id: 'books', label: 'Books and stationery', short: 'Books', imageUri: PHOTOS.toys },
  { id: 'other', label: 'Bakeries and other stores', short: 'Bakeries', imageUri: PHOTOS.bakery },
];

export const SHOP_SORTS = [
  { id: 'rating', label: 'Top rated' },
  { id: 'name', label: 'Name: A to Z' },
  { id: 'newest', label: 'Recently added' },
];

export const POST_TYPES = [
  { id: 'discussion', label: 'Update' },
  { id: 'announcement', label: 'Alert' },
  { id: 'question', label: 'Question' },
  { id: 'recommendation', label: 'Tip' },
  { id: 'poll', label: 'Poll' },
  { id: 'image', label: 'Photo' },
];

// The Feed's filter chips, each a set of post types.
export const FEED_FILTERS = [
  { id: 'all', label: 'All', types: null },
  { id: 'updates', label: 'Updates', types: ['discussion', 'recommendation', 'image'] },
  { id: 'alerts', label: 'Alerts', types: ['announcement'] },
  { id: 'questions', label: 'Questions', types: ['question', 'poll'] },
];

export const ACTIVITY_CATEGORIES = [
  { id: 'fitness', label: 'Fitness and walking' },
  { id: 'workshops', label: 'Workshops and learning' },
  { id: 'arts', label: 'Arts and crafts' },
  { id: 'family', label: 'Family-friendly events', short: 'Family' },
  { id: 'markets', label: 'Neighbourhood markets', short: 'Markets' },
  { id: 'social', label: 'Social meetups', short: 'Social' },
  { id: 'sports', label: 'Sports' },
  { id: 'other', label: 'Other events', short: 'Other' },
];

// Play holds games (sports and fitness meetups); everything else is an event.
export const GAME_CATEGORIES = ['sports', 'fitness'];
export const isGameCategory = (category) => GAME_CATEGORIES.includes(category);

export const ACTIVITY_WHEN = [
  { id: 'any', label: 'Any time' },
  { id: 'week', label: 'This week' },
  { id: 'weekend', label: 'Weekend' },
];

export const INTERESTS = [
  { id: 'fitness', label: 'Fitness' },
  { id: 'running', label: 'Running' },
  { id: 'cycling', label: 'Cycling' },
  { id: 'yoga', label: 'Yoga' },
  { id: 'reading', label: 'Reading' },
  { id: 'cooking', label: 'Cooking' },
  { id: 'food', label: 'Food' },
  { id: 'gardening', label: 'Gardening' },
  { id: 'photography', label: 'Photography' },
  { id: 'music', label: 'Music' },
  { id: 'art', label: 'Art and craft' },
  { id: 'pets', label: 'Pets' },
  { id: 'tech', label: 'Tech' },
  { id: 'boardgames', label: 'Board games' },
  { id: 'parenting', label: 'Parenting' },
  { id: 'volunteering', label: 'Volunteering' },
  { id: 'travel', label: 'Travel' },
  { id: 'movies', label: 'Movies' },
];

export const VISIBILITY_OPTIONS = [
  { id: 'everyone', label: 'Everyone on Nukkd', description: 'Any signed-in member can find your profile.' },
  { id: 'locality', label: 'My locality only', description: 'Only people browsing your locality can find you.' },
  { id: 'hidden', label: 'Hidden', description: 'You do not appear in Meet Locals. Your posts and listings still show your name.' },
];

export const CONNECTION_PREFERENCES = [
  { id: 'open', label: 'Anyone can send a request' },
  { id: 'shared_interests', label: 'Only people with a shared interest' },
  { id: 'closed', label: 'Not accepting requests' },
];

// Ids match the server's REPORT_REASONS (backend/config/catalog.js).
export const REPORT_REASONS = [
  { id: 'adult', label: 'Adult or sexual content' },
  { id: 'spam', label: 'Spam or misleading' },
  { id: 'inappropriate', label: 'Inappropriate or offensive' },
  { id: 'harassment', label: 'Harassment or bullying' },
  { id: 'scam', label: 'Suspected scam or fraud' },
  { id: 'prohibited', label: 'Prohibited item or activity' },
  { id: 'other', label: 'Something else' },
];

export const NOTIFICATION_PREF_LABELS = [
  { id: 'message', label: 'Messages', description: 'New messages in your Inbox.' },
  { id: 'comment', label: 'Comments and replies', description: 'Replies to your posts and comments.' },
  { id: 'listing', label: 'Listing updates', description: 'Interest in and changes to your listings.' },
  { id: 'shop', label: 'Shop updates', description: 'News from shops you saved or manage.' },
  { id: 'activity', label: 'Activity reminders', description: 'Reminders and RSVP updates.' },
  { id: 'community', label: 'Community interactions', description: 'Likes and group activity.' },
  { id: 'connection', label: 'Connection requests', description: 'Requests from Meet.' },
  { id: 'referral', label: 'Referrals and badges', description: 'Friends who join with your code, and badges you earn.' },
];

// Matches the server's defaults (backend/config/catalog.js).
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

// Pilot neighbourhoods, shown until GET /localities answers. Ids match the
// server's. Photos are local art; the server list keeps them by id.
export const PILOT_LOCALITIES = [
  { id: 'loc_andheri_w', name: 'Andheri West', city: 'Mumbai', live: true, imageUri: PHOTOS.welcome },
  { id: 'loc_versova', name: 'Versova', city: 'Mumbai', live: true, imageUri: PHOTOS.runners },
  { id: 'loc_juhu', name: 'Juhu', city: 'Mumbai', live: true, imageUri: PHOTOS.cricketGround },
  { id: 'loc_bandra_w', name: 'Bandra West', city: 'Mumbai', live: true, imageUri: PHOTOS.cultural },
  { id: 'loc_goregaon_e', name: 'Goregaon East', city: 'Mumbai', live: false, imageUri: PHOTOS.yogaPark },
  { id: 'loc_powai', name: 'Powai', city: 'Mumbai', live: false, imageUri: PHOTOS.cycling },
];

// Shown in the city picker before the user types. Typing searches every
// Indian city through the server (Google Places).
export const POPULAR_CITIES = [
  { city: 'Mumbai', state: 'Maharashtra' },
  { city: 'Delhi', state: 'Delhi' },
  { city: 'Bengaluru', state: 'Karnataka' },
  { city: 'Hyderabad', state: 'Telangana' },
  { city: 'Ahmedabad', state: 'Gujarat' },
  { city: 'Chennai', state: 'Tamil Nadu' },
  { city: 'Kolkata', state: 'West Bengal' },
  { city: 'Pune', state: 'Maharashtra' },
  { city: 'Jaipur', state: 'Rajasthan' },
  { city: 'Surat', state: 'Gujarat' },
  { city: 'Lucknow', state: 'Uttar Pradesh' },
  { city: 'Kanpur', state: 'Uttar Pradesh' },
  { city: 'Nagpur', state: 'Maharashtra' },
  { city: 'Indore', state: 'Madhya Pradesh' },
  { city: 'Thane', state: 'Maharashtra' },
  { city: 'Navi Mumbai', state: 'Maharashtra' },
  { city: 'Bhopal', state: 'Madhya Pradesh' },
  { city: 'Visakhapatnam', state: 'Andhra Pradesh' },
  { city: 'Patna', state: 'Bihar' },
  { city: 'Vadodara', state: 'Gujarat' },
  { city: 'Gurugram', state: 'Haryana' },
  { city: 'Noida', state: 'Uttar Pradesh' },
  { city: 'Chandigarh', state: 'Chandigarh' },
  { city: 'Kochi', state: 'Kerala' },
  { city: 'Coimbatore', state: 'Tamil Nadu' },
  { city: 'Goa', state: 'Goa' },
];

const byId = (list) => list.reduce((acc, item) => ({ ...acc, [item.id]: item }), {});
const LOOKUPS = {
  listingCategory: byId(LISTING_CATEGORIES),
  condition: byId(LISTING_CONDITIONS),
  shopCategory: byId(SHOP_CATEGORIES),
  postType: byId(POST_TYPES),
  activityCategory: byId(ACTIVITY_CATEGORIES),
  interest: byId(INTERESTS),
};

export const labelFor = (kind, id) => LOOKUPS[kind]?.[id]?.label || id || '';
