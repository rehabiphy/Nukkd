// Labels, filter options and tones for the moderation pages. Ids match
// backend/config/catalog.js and services/moderationService.js.

const options = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }));

export const POST_TYPES = {
  discussion: 'Update',
  announcement: 'Alert',
  question: 'Question',
  recommendation: 'Tip',
  poll: 'Poll',
  image: 'Photo',
};

export const LISTING_CATEGORIES = {
  electronics: 'Electronics',
  furniture: 'Furniture',
  home: 'Home',
  fashion: 'Fashion',
  books: 'Books',
  sports: 'Sports',
  appliances: 'Appliances',
  other: 'Other',
};

export const SHOP_CATEGORY_NAMES = {
  grocery: 'Grocery and daily needs',
  fashion: 'Fashion and tailoring',
  electronics: 'Electronics and repairs',
  home: 'Home and decor',
  sports: 'Sports and fitness',
  health: 'Health and wellness',
  books: 'Books and stationery',
  other: 'Bakeries and other stores',
};

export const ACTIVITY_CATEGORIES = {
  fitness: 'Fitness',
  workshops: 'Workshops',
  arts: 'Arts',
  family: 'Family',
  markets: 'Markets',
  social: 'Social',
  sports: 'Sports',
  other: 'Other',
};

export const INTERESTS = {
  fitness: 'Fitness',
  running: 'Running',
  cycling: 'Cycling',
  yoga: 'Yoga',
  reading: 'Reading',
  cooking: 'Cooking',
  food: 'Food',
  gardening: 'Gardening',
  photography: 'Photography',
  music: 'Music',
  art: 'Art',
  pets: 'Pets',
  tech: 'Tech',
  boardgames: 'Board games',
  parenting: 'Parenting',
  volunteering: 'Volunteering',
  travel: 'Travel',
  movies: 'Movies',
};

export const REPORT_REASONS = {
  spam: 'Spam',
  adult: 'Adult or sexual content',
  inappropriate: 'Inappropriate',
  harassment: 'Harassment or bullying',
  scam: 'Scam or fraud',
  prohibited: 'Prohibited item or activity',
  other: 'Something else',
};

export const REPORT_TARGETS = {
  post: 'Post',
  comment: 'Comment',
  listing: 'Reuse listing',
  shop: 'Shop',
  activity: 'Activity or event',
  group: 'Group',
  user: 'Person',
  conversation: 'Private chat',
};

export const REPORT_TABS = [
  { id: 'open', label: 'Open' },
  { id: 'actioned', label: 'Acted on' },
  { id: 'dismissed', label: 'Dismissed' },
  { id: 'all', label: 'All' },
];

// Every status any row can have, with how its pill looks.
export const STATUS_PILLS = {
  visible: { label: 'Visible', tone: 'success' },
  removed: { label: 'Removed', tone: 'danger' },
  under_review: { label: 'Under review', tone: 'warning' },
  deleted: { label: 'Deleted', tone: 'danger' },
  active: { label: 'Active', tone: 'success' },
  reserved: { label: 'Reserved', tone: 'warning' },
  sold: { label: 'Sold', tone: 'neutral' },
  draft: { label: 'Draft', tone: 'neutral' },
  verified: { label: 'Verified', tone: 'success' },
  pending: { label: 'Pending', tone: 'warning' },
  rejected: { label: 'Rejected', tone: 'danger' },
  held: { label: 'Held', tone: 'warning' },
  successful: { label: 'Successful', tone: 'success' },
  unverified: { label: 'Not reviewed', tone: 'neutral' },
  upcoming: { label: 'Upcoming', tone: 'info' },
  past: { label: 'Past', tone: 'neutral' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
  suspended: { label: 'Suspended', tone: 'danger' },
  not_verified: { label: 'Email not verified', tone: 'warning' },
  open: { label: 'Open', tone: 'warning' },
  actioned: { label: 'Acted on', tone: 'success' },
  dismissed: { label: 'Dismissed', tone: 'neutral' },
  reviewed: { label: 'Reviewed', tone: 'neutral' },
};

// The kinds of content in the panel. `filters` are the kind's own selects;
// every kind also has search, dates, "reported only" and sort.
export const KINDS = {
  posts: {
    label: 'Posts',
    one: 'post',
    search: 'Search post text, or paste a post id',
    filters: [
      { key: 'type', label: 'Any type', options: options(POST_TYPES) },
      { key: 'status', label: 'Any status', options: options({ visible: 'Visible', removed: 'Removed' }) },
    ],
    labelFor: { type: POST_TYPES },
  },
  comments: {
    label: 'Comments',
    one: 'comment',
    search: 'Search comment text, or paste an id',
    filters: [],
  },
  listings: {
    label: 'Reuse listings',
    one: 'listing',
    search: 'Search title or description',
    filters: [
      { key: 'status', label: 'Any status', options: options({ active: 'Active', reserved: 'Reserved', sold: 'Sold', draft: 'Draft' }) },
      { key: 'category', label: 'Any category', options: options(LISTING_CATEGORIES) },
    ],
  },
  shops: {
    label: 'Shops',
    one: 'shop',
    search: 'Search name, address or description',
    filters: [
      { key: 'status', label: 'Any verification', options: options({ pending: 'Pending', verified: 'Verified', rejected: 'Rejected', unverified: 'Not reviewed' }) },
      { key: 'category', label: 'Any category', options: options(SHOP_CATEGORY_NAMES) },
    ],
  },
  activities: {
    label: 'Activities & events',
    one: 'activity',
    search: 'Search title, description or venue',
    filters: [
      { key: 'type', label: 'Games and events', options: options({ game: 'Games', event: 'Events' }) },
      { key: 'status', label: 'Any time', options: options({ upcoming: 'Upcoming', past: 'Past', cancelled: 'Cancelled' }) },
      { key: 'category', label: 'Any category', options: options(ACTIVITY_CATEGORIES) },
    ],
  },
  groups: {
    label: 'Groups',
    one: 'group',
    search: 'Search name or description',
    filters: [{ key: 'category', label: 'Any interest', options: options(INTERESTS) }],
  },
  users: {
    label: 'Users',
    one: 'user',
    search: 'Search name, email, phone or bio',
    filters: [
      { key: 'status', label: 'Any account', options: options({ active: 'Active', not_verified: 'Email not verified', suspended: 'Suspended' }) },
    ],
  },
};

// Report target types -> the panel kind that shows them.
export const KIND_FOR_TARGET = {
  post: 'posts',
  comment: 'comments',
  listing: 'listings',
  shop: 'shops',
  activity: 'activities',
  group: 'groups',
  user: 'users',
};

// One tap fills the reason; the admin can edit it. The owner sees it.
export const REMOVE_REASONS = [
  'Adult or sexual content is not allowed on Nukkd.',
  'Spam or advertising that is not about the neighbourhood.',
  'Harassment, hate or bullying.',
  'A scam or an attempt to cheat people.',
  'Selling or promoting something that is not allowed.',
  'Violent or dangerous content.',
  'False or misleading information.',
];

export const SUSPEND_REASONS = [
  'Posted adult or sexual content.',
  'Repeated spam.',
  'Harassed or threatened other people.',
  'Tried to scam other people.',
  'Fake account.',
];

export const ACTION_LABELS = {
  remove: 'Removed',
  restore: 'Restored',
  suspend: 'Suspended',
  unsuspend: 'Restored account',
  delete_user: 'Deleted account',
  dismiss_report: 'Dismissed report',
  reopen_report: 'Reopened report',
  verify_shop: 'Verified shop',
  reject_shop: 'Rejected shop',
  approve_referral: 'Approved referral',
  reject_referral: 'Rejected referral',
};

// Refer & Grow review queues, held first.
export const REFERRAL_TABS = [
  { id: 'held', label: 'Held' },
  { id: 'pending', label: 'Pending' },
  { id: 'successful', label: 'Successful' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'all', label: 'All' },
];
