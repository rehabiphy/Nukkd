import { ActivityDetailsScreen, ActivityParticipantsScreen, RsvpConfirmationScreen } from '../../features/activities/ActivityDetailsScreens';
import { ActivityFormScreen } from '../../features/activities/ActivityFormScreen';
import { ActivityResultsScreen, EventsScreen, MyActivitiesScreen, PlayScreen } from '../../features/activities/ActivitiesScreens';
import { ListingResultsScreen, MarketScreen } from '../../features/buysell/BuySellScreens';
import { ListingDetailsScreen } from '../../features/buysell/ListingDetailsScreen';
import { ListingFormScreen } from '../../features/buysell/ListingFormScreen';
import { MyListingsScreen } from '../../features/buysell/MyListingsScreen';
import { GroupDetailsScreen, GroupFormScreen, GroupMembersScreen, GroupsScreen } from '../../features/community/GroupScreens';
import { PostDetailsScreen, PostFormScreen } from '../../features/community/PostScreens';
import { FeedScreen } from '../../features/feed/FeedScreen';
import { ConversationScreen, InboxScreen } from '../../features/inbox/InboxScreens';
import { ConnectionsScreen, MeetLocalsScreen } from '../../features/meetlocals/MeetLocalsScreens';
import { NotificationsScreen } from '../../features/notifications/NotificationsScreen';
import { EditProfileScreen, MyPostsScreen, ProfileScreen, ReviewsScreen } from '../../features/profile/ProfileScreens';
import { PublicProfileScreen } from '../../features/profile/PublicProfileScreen';
import { LeaderboardScreen, ReferAndGrowScreen } from '../../features/referrals/ReferralScreens';
import { SavedScreen } from '../../features/saved/SavedScreen';
import { SearchScreen } from '../../features/search/SearchScreen';
import { LocalityScreen } from '../../features/settings/LocalityScreen';
import { CityScreen } from '../../features/settings/CityScreen';
import {
  AccountSettingsScreen,
  DeleteAccountScreen,
  HelpSupportScreen,
  NotificationPreferencesScreen,
  PrivacySettingsScreen,
  SettingsScreen,
} from '../../features/settings/SettingsScreens';
import { ShopCatalogueScreen, ShopDetailsScreen, ShopProductDetailsScreen } from '../../features/shops/ShopDetailsScreens';
import { ManageShopScreen, ShopFormScreen, ShopReviewsScreen } from '../../features/shops/ShopManageScreens';
import { ShopResultsScreen, ShopsScreen } from '../../features/shops/ShopsScreens';

// The six tab roots keep the bottom tab bar. Everything else (details,
// forms, chats, lists reached from a tab) is a focused task and gets the full
// screen with a "‹ Parent" breadcrumb.
export const TAB_BAR_ROUTES = new Set(['Feed', 'Play', 'Events', 'Shops', 'Market', 'MeetLocals']);

// Route name -> screen. Every screen receives its params as the `route` prop.
export const ROUTES = {
  // Tab roots
  Feed: FeedScreen,
  Play: PlayScreen,
  Events: EventsScreen,
  Shops: ShopsScreen,
  Market: MarketScreen,

  // Shared
  Inbox: InboxScreen,
  Saved: SavedScreen,
  Profile: ProfileScreen,
  Search: SearchScreen,
  Notifications: NotificationsScreen,
  Conversation: ConversationScreen,
  PublicProfile: PublicProfileScreen,
  Locality: LocalityScreen,
  City: CityScreen,

  // Market
  ListingResults: ListingResultsScreen,
  ListingDetails: ListingDetailsScreen,
  ListingForm: ListingFormScreen,
  MyListings: MyListingsScreen,

  // Shops
  ShopResults: ShopResultsScreen,
  ShopDetails: ShopDetailsScreen,
  ShopCatalogue: ShopCatalogueScreen,
  ShopProductDetails: ShopProductDetailsScreen,
  ShopForm: ShopFormScreen,
  ManageShop: ManageShopScreen,
  ShopReviews: ShopReviewsScreen,

  // Feed and groups
  PostDetails: PostDetailsScreen,
  PostForm: PostFormScreen,
  Groups: GroupsScreen,
  GroupDetails: GroupDetailsScreen,
  GroupMembers: GroupMembersScreen,
  GroupForm: GroupFormScreen,

  // Play and events
  ActivityResults: ActivityResultsScreen,
  ActivityDetails: ActivityDetailsScreen,
  ActivityForm: ActivityFormScreen,
  ActivityParticipants: ActivityParticipantsScreen,
  MyActivities: MyActivitiesScreen,
  RsvpConfirmation: RsvpConfirmationScreen,

  // Meet
  MeetLocals: MeetLocalsScreen,
  Connections: ConnectionsScreen,
  ReferAndGrow: ReferAndGrowScreen,
  Leaderboard: LeaderboardScreen,

  // Profile and settings
  EditProfile: EditProfileScreen,
  MyPosts: MyPostsScreen,
  Reviews: ReviewsScreen,
  Settings: SettingsScreen,
  PrivacySettings: PrivacySettingsScreen,
  NotificationPreferences: NotificationPreferencesScreen,
  AccountSettings: AccountSettingsScreen,
  DeleteAccount: DeleteAccountScreen,
  HelpSupport: HelpSupportScreen,
};
