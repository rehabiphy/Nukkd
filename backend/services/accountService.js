import Activity from '../models/Activity.js';
import Comment from '../models/Comment.js';
import Connection from '../models/Connection.js';
import Referral from '../models/Referral.js';
import Conversation from '../models/Conversation.js';
import Group from '../models/Group.js';
import Listing from '../models/Listing.js';
import Message from '../models/Message.js';
import Notification from '../models/Notification.js';
import Post from '../models/Post.js';
import Review from '../models/Review.js';
import Rsvp from '../models/Rsvp.js';
import SavedItem from '../models/SavedItem.js';
import Shop from '../models/Shop.js';
import ShopProduct from '../models/ShopProduct.js';
import User from '../models/User.js';

// Deletes an account and everything it posted: used when people delete their
// own account (Settings > Delete account) and when an admin deletes one.
export const deleteAccountData = async (userId) => {
  const me = userId;
  const [listings, posts, shop, activities, conversations] = await Promise.all([
    Listing.find({ sellerId: me }).select('_id').lean(),
    Post.find({ authorId: me }).select('_id').lean(),
    Shop.findOne({ ownerId: me }).select('_id').lean(),
    Activity.find({ organiserId: me }).select('_id').lean(),
    Conversation.find({ memberIds: me }).select('_id').lean(),
  ]);
  const postIds = posts.map((p) => p._id);
  const activityIds = activities.map((a) => a._id);
  const conversationIds = conversations.map((c) => c._id);
  await Promise.all([
    Listing.deleteMany({ sellerId: me }),
    Post.deleteMany({ authorId: me }),
    Comment.deleteMany({ $or: [{ authorId: me }, { postId: { $in: postIds } }] }),
    Post.updateMany({ likedBy: me }, { $pull: { likedBy: me, pollVotes: { userId: me } } }),
    Group.updateMany({ 'members.userId': me }, { $pull: { members: { userId: me } } }),
    Activity.deleteMany({ organiserId: me }),
    Rsvp.deleteMany({ $or: [{ userId: me }, { activityId: { $in: activityIds } }] }),
    shop ? Shop.deleteOne({ _id: shop._id }) : null,
    shop ? ShopProduct.deleteMany({ shopId: shop._id }) : null,
    Review.deleteMany({ $or: [{ authorId: me }, { targetType: 'user', targetId: me }, ...(shop ? [{ targetId: shop._id }] : [])] }),
    Connection.deleteMany({ $or: [{ fromUserId: me }, { toUserId: me }] }),
    Referral.deleteMany({ $or: [{ referrerId: me }, { referredId: me }] }),
    Message.deleteMany({ conversationId: { $in: conversationIds } }),
    Conversation.deleteMany({ _id: { $in: conversationIds } }),
    Notification.deleteMany({ userId: me }),
    SavedItem.deleteMany({
      $or: [
        { userId: me },
        { kind: 'profile', targetId: me },
        { kind: 'listing', targetId: { $in: listings.map((l) => l._id) } },
        { kind: 'post', targetId: { $in: postIds } },
        { kind: 'activity', targetId: { $in: activityIds } },
        ...(shop ? [{ kind: 'shop', targetId: shop._id }] : []),
      ],
    }),
    User.updateMany({}, { $pull: { blockedUsers: me, hiddenProfiles: me } }),
  ]);
  await User.deleteOne({ _id: me });
};
