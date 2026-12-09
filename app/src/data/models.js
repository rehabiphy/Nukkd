// Domain models for Nukkd. Plain data only: nothing here imports React or any
// UI code, so the same shapes can be served by a real API later.

export const ListingCondition = { NEW: 'new', LIKE_NEW: 'like_new', GOOD: 'good', FAIR: 'fair' };
export const ListingStatus = { ACTIVE: 'active', RESERVED: 'reserved', SOLD: 'sold', DRAFT: 'draft' };
export const PostType = {
  QUESTION: 'question',
  RECOMMENDATION: 'recommendation',
  DISCUSSION: 'discussion',
  ANNOUNCEMENT: 'announcement',
  POLL: 'poll',
  IMAGE: 'image',
};
export const ModerationStatus = { VISIBLE: 'visible', UNDER_REVIEW: 'under_review', REMOVED: 'removed' };
export const ShopVerification = { VERIFIED: 'verified', PENDING: 'pending', REJECTED: 'rejected', UNVERIFIED: 'unverified' };
export const ActivityVisibility = { PUBLIC: 'public', CANCELLED: 'cancelled' };
export const RsvpStatus = { GOING: 'going', CANCELLED: 'cancelled' };
export const ConnectionStatus = { PENDING: 'pending', ACCEPTED: 'accepted', DECLINED: 'declined' };
export const ProfileVisibility = { EVERYONE: 'everyone', LOCALITY: 'locality', HIDDEN: 'hidden' };
export const ConnectionPreference = { OPEN: 'open', SHARED_INTERESTS: 'shared_interests', CLOSED: 'closed' };
export const SavedKind = { LISTING: 'listing', SHOP: 'shop', POST: 'post', ACTIVITY: 'activity', PROFILE: 'profile' };
export const NotificationType = {
  MESSAGE: 'message',
  COMMENT: 'comment',
  LISTING: 'listing',
  SHOP: 'shop',
  ACTIVITY: 'activity',
  COMMUNITY: 'community',
  CONNECTION: 'connection',
};
export const ReportTargetType = {
  LISTING: 'listing',
  SHOP: 'shop',
  POST: 'post',
  COMMENT: 'comment',
  ACTIVITY: 'activity',
  USER: 'user',
  CONVERSATION: 'conversation',
};

/**
 * @typedef {Object} Locality
 * @property {string} id
 * @property {string} name   Neighbourhood label. Never a precise coordinate.
 * @property {string} city
 *
 * @typedef {Object} UserProfile
 * @property {string} id
 * @property {string} displayName
 * @property {string|null} avatarUri
 * @property {string} bio
 * @property {string[]} interests           Interest ids
 * @property {string} localityId            General locality only
 * @property {string} publicDetails         Optional user-approved public blurb
 * @property {string} visibility            ProfileVisibility
 * @property {string} connectionPreference  ConnectionPreference
 * @property {boolean} showLocality
 * @property {number} joinedAt
 *
 * @typedef {Object} ProductListing
 * @property {string} id
 * @property {string} title
 * @property {string} description
 * @property {number} price
 * @property {string} category
 * @property {string} subcategory
 * @property {string} condition    ListingCondition
 * @property {string[]} images
 * @property {string} localityId   Approximate location
 * @property {string} sellerId     -> UserProfile.id
 * @property {number} createdAt
 * @property {string} status       ListingStatus
 * @property {boolean} negotiable
 *
 * @typedef {Object} Shop
 * @property {string} id
 * @property {string} ownerId      -> UserProfile.id
 * @property {string} name
 * @property {string|null} coverUri  The first of `photos`
 * @property {string[]} [photos]     Up to 10 photos from the owner
 * @property {string} description
 * @property {string} category
 * @property {string} address      Public business address supplied by the owner
 * @property {string} localityId
 * @property {{label: string, value: string}[]} hours
 * @property {{day: number, opensAt: number, closesAt: number}[]} [weeklyHours]
 *   Opening hours per day (see core/utils/hours.js); days without a range are closed
 * @property {number[]} openDays   Older shops: one range for these days, 0 = Sunday
 * @property {number} opensAt      Minutes from midnight
 * @property {number} closesAt
 * @property {{inAppMessages: boolean, showPhone: boolean}} contactPreferences
 * @property {string} verification ShopVerification
 * @property {string} [verificationNote] Why an admin rejected the shop
 * @property {number} createdAt
 *
 * @typedef {Object} ShopProduct
 * @property {string} id
 * @property {string} shopId       -> Shop.id
 * @property {string} name
 * @property {string} description
 * @property {number} price
 * @property {string} unit
 * @property {boolean} inStock
 * @property {string|null} imageUri
 *
 * @typedef {Object} CommunityPost
 * @property {string} id
 * @property {string} authorId
 * @property {string} type         PostType
 * @property {string} text
 * @property {string|null} imageUri
 * @property {string} localityId
 * @property {string|null} groupId -> InterestGroup.id
 * @property {number} createdAt
 * @property {number|null} editedAt
 * @property {number} likeCount    Likes from other users
 * @property {string} moderationStatus
 * @property {{id: string, label: string, votes: number}[]|null} pollOptions
 *
 * @typedef {Object} Comment
 * @property {string} id
 * @property {string} postId
 * @property {string|null} parentId  Set for replies
 * @property {string} authorId
 * @property {string} text
 * @property {number} createdAt
 *
 * @typedef {Object} InterestGroup
 * @property {string} id
 * @property {string} name
 * @property {string} description
 * @property {string} interestId
 * @property {string} localityId
 * @property {string} createdBy
 * @property {number} createdAt
 *
 * @typedef {Object} Activity
 * @property {string} id
 * @property {string} title
 * @property {string} description
 * @property {string} category
 * @property {number} startAt
 * @property {number} endAt
 * @property {string} venue        Venue name or approximate location
 * @property {string} localityId
 * @property {string} organiserId
 * @property {number} capacity
 * @property {string} registrationRequirements
 * @property {number} fee          0 = free. Displayed only; no payments.
 * @property {string|null} coverUri
 * @property {string} visibility   ActivityVisibility
 *
 * @typedef {Object} ActivityRSVP
 * @property {string} id
 * @property {string} activityId
 * @property {string} userId
 * @property {string} status       RsvpStatus
 * @property {number} createdAt
 *
 * @typedef {Object} ConnectionRequest
 * @property {string} id
 * @property {string} fromUserId
 * @property {string} toUserId
 * @property {string} status       ConnectionStatus
 * @property {number} createdAt
 *
 * @typedef {Object} Conversation
 * @property {string} id
 * @property {string[]} memberIds
 * @property {{type: string, id: string, title: string}|null} context
 * @property {number} createdAt
 *
 * @typedef {Object} Message
 * @property {string} id
 * @property {string} conversationId
 * @property {string} senderId
 * @property {string} text
 * @property {number} createdAt
 * @property {number|null} readAt
 *
 * @typedef {Object} NotificationItem
 * @property {string} id
 * @property {string} type         NotificationType
 * @property {string} title
 * @property {string} body
 * @property {number} createdAt
 * @property {boolean} read
 * @property {{route: string, params: Object}|null} target
 *
 * @typedef {Object} SavedItem
 * @property {string} id
 * @property {string} userId
 * @property {string} kind         SavedKind
 * @property {string} targetId
 * @property {number} createdAt
 *
 * @typedef {Object} Review
 * @property {string} id
 * @property {'shop'|'user'} targetType
 * @property {string} targetId
 * @property {string} authorId
 * @property {number} rating       1-5
 * @property {string} text
 * @property {string[]} [images]  Up to 3 photos from the reviewer
 * @property {number} createdAt
 *
 * @typedef {Object} Report
 * @property {string} id
 * @property {string} reporterId
 * @property {string} targetType   ReportTargetType
 * @property {string} targetId
 * @property {string} reason
 * @property {string} details
 * @property {number} createdAt
 * @property {'open'} status
 */
