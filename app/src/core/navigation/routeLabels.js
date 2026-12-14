// Short names for routes, shown in the "‹ Parent" breadcrumb above a pushed
// screen's title. Kept apart from routes.js, which imports every screen, so
// the header can read it without an import cycle.
export const ROUTE_LABELS = {
  Feed: 'Feed',
  Play: 'Activities',
  Events: 'Events',
  Shops: 'Shops',
  Market: 'Reuse',

  Inbox: 'Messages',
  Saved: 'Saved',
  Profile: 'Profile',
  Search: 'Search',
  Notifications: 'Notifications',
  Conversation: 'Chat',
  PublicProfile: 'Profile',
  Locality: 'Locality',

  ListingResults: 'Reuse',
  ListingDetails: 'Listing',
  ListingForm: 'Sell',
  MyListings: 'My listings',

  ShopResults: 'Categories',
  ShopDetails: 'Shop',
  ShopCatalogue: 'Catalogue',
  ShopProductDetails: 'Product',
  ShopForm: 'Shop',
  ManageShop: 'My shop',
  ShopReviews: 'Reviews',

  PostDetails: 'Post',
  PostForm: 'Post',
  Groups: 'Groups',
  GroupDetails: 'Group',
  GroupMembers: 'Members',
  GroupForm: 'Group',

  ActivityResults: 'Results',
  ActivityDetails: 'Details',
  ActivityForm: 'Create',
  ActivityParticipants: 'Going',
  MyActivities: 'My games',
  RsvpConfirmation: 'Details',

  MeetLocals: 'Meet',
  Connections: 'Friends',
  ReferAndGrow: 'Refer & Grow',
  Leaderboard: 'Leaderboard',

  EditProfile: 'Edit profile',
  MyPosts: 'My posts',
  Reviews: 'Reviews',
  Settings: 'Settings',
  PrivacySettings: 'Privacy',
  NotificationPreferences: 'Notifications',
  AccountSettings: 'Account',
  HelpSupport: 'Help',
  DeleteAccount: 'Delete account',
};

export const routeLabel = (name) => ROUTE_LABELS[name] || 'Back';
