import mongoose from 'mongoose';
import { MAX_POLL_OPTIONS, MODERATION_STATUSES, POST_TYPES } from '../config/catalog.js';
import { toClient } from './plugins/toClient.js';

// A Feed post: update, alert, question, tip, poll or photo. Optionally posted
// inside an interest group.
const postSchema = mongoose.Schema(
  {
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: POST_TYPES, required: [true, 'Choose a kind of post'] },
    text: {
      type: String,
      required: [true, 'Write something to post'],
      trim: true,
      maxlength: [1000, 'Keep the post under 1000 characters'],
    },
    imageUri: { type: String, default: null },
    localityId: { type: String, ref: 'Locality', required: true },
    groupId: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', default: null, index: true },
    editedAt: { type: Date, default: null },
    moderationStatus: { type: String, enum: MODERATION_STATUSES, default: 'visible' },
    // Set when an admin removes the post; cleared when it is restored.
    removedAt: { type: Date, default: null },
    removedReason: { type: String, trim: true, maxlength: 300, default: '' },
    removedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
    likedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    pollOptions: {
      type: [{ id: String, label: { type: String, trim: true, maxlength: 40 }, _id: false }],
      default: undefined,
      validate: [(options) => !options || options.length <= MAX_POLL_OPTIONS, `Add up to ${MAX_POLL_OPTIONS} options`],
    },
    // One vote per user; changing your vote replaces it.
    pollVotes: {
      type: [{ userId: mongoose.Schema.Types.ObjectId, optionId: String, _id: false }],
      default: [],
    },
  },
  { timestamps: true },
);

postSchema.index({ moderationStatus: 1, createdAt: -1 });
// Who liked and who voted are private; responses carry counts instead.
postSchema.plugin(toClient, { hidden: ['likedBy', 'pollVotes', 'removedBy'] });

const Post = mongoose.model('Post', postSchema);

export default Post;
