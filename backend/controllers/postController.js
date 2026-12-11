import mongoose from 'mongoose';
import { MAX_POLL_OPTIONS, POST_TYPES } from '../config/catalog.js';
import Comment from '../models/Comment.js';
import Group from '../models/Group.js';
import Post from '../models/Post.js';
import SavedItem from '../models/SavedItem.js';
import { storeImage } from '../services/imageService.js';
import { notify } from '../services/notificationService.js';
import { attachUsers, displayName, excludedUserIds } from '../services/userService.js';
import { badRequest, forbidden, notFound } from '../utils/httpError.js';
import { list, paged, pagination, textMatch } from '../utils/query.js';
import Locality from '../models/Locality.js';
import { NEARBY_KM, ensureCenter, homeLocalityId, nearbyLocalityIds } from '../services/localityService.js';

const viewerId = (req) => (req.user ? String(req.user._id) : null);
const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

// A post as the Feed shows it: author, like and comment counts, and poll results.
export const presentPosts = async (docs, viewer, excluded = []) => {
  const me = viewer ? String(viewer._id) : null;
  const ids = docs.map((d) => d._id);
  const commentCounts = await Comment.aggregate([
    { $match: { postId: { $in: ids }, ...(excluded.length ? { authorId: { $nin: excluded.map(toObjectId) } } : {}) } },
    { $group: { _id: '$postId', count: { $sum: 1 } } },
  ]);
  const countById = new Map(commentCounts.map((c) => [String(c._id), c.count]));
  const items = docs.map((doc) => {
    const likedBy = (doc.likedBy || []).map(String);
    const votes = doc.pollVotes || [];
    const myVote = me ? votes.find((v) => String(v.userId) === me)?.optionId || null : null;
    const pollOptions = doc.pollOptions?.length
      ? doc.pollOptions.map((o) => ({ id: o.id, label: o.label, votes: votes.filter((v) => v.optionId === o.id).length }))
      : null;
    return {
      ...doc.toJSON(),
      likeCount: likedBy.length,
      liked: !!me && likedBy.includes(me),
      commentCount: countById.get(String(doc._id)) || 0,
      pollOptions,
      pollTotal: pollOptions ? votes.length : 0,
      myVote,
      isMine: !!me && String(doc.authorId) === me,
    };
  });
  return attachUsers(items, 'authorId', 'author');
};

const ownPost = async (req) => {
  const post = await Post.findById(req.params.id);
  if (!post) {
    throw notFound('Post');
  }
  if (String(post.authorId) !== viewerId(req)) {
    throw forbidden('Only the author can change this post');
  }
  return post;
};

const visiblePost = async (req) => {
  const post = await Post.findById(req.params.id);
  if (!post || post.moderationStatus === 'removed') {
    throw notFound('Post');
  }
  const excluded = await excludedUserIds(req.user);
  if (excluded.includes(String(post.authorId))) {
    throw notFound('Post');
  }
  return { post, excluded };
};

const toPollOptions = (labels) => {
  const clean = (Array.isArray(labels) ? labels : []).map((l) => String(l).trim()).filter(Boolean);
  if (clean.length < 2) {
    throw badRequest('Add at least 2 poll options', { pollOptions: 'Add at least 2 options' });
  }
  if (clean.length > MAX_POLL_OPTIONS) {
    throw badRequest(`Add up to ${MAX_POLL_OPTIONS} options`, { pollOptions: `Add up to ${MAX_POLL_OPTIONS} options` });
  }
  return clean.map((label, index) => ({ id: `o_${index + 1}`, label }));
};

// How long a neighbourhood's own posts stay above the rest of the city.
const LOCAL_FIRST_DAYS = 7;

// @desc    The Feed, newest first: posts from neighbourhoods within
//          NEARBY_KM (15 km) of localityId, or of the signed-in user's own
//          locality when none is sent. That neighbourhood's posts from the
//          last week come first. A group's or a person's posts (groupId,
//          authorId) are not limited to the area unless localityId is sent.
//          `localityIds` in the response lists the areas the Feed covers.
// @route   GET /api/posts?types&type&groupId&authorId&localityId&q&page&limit
// @access  Public
export const getPosts = async (req, res) => {
  const { type, groupId, authorId, q } = req.query;
  const localityId = req.query.localityId || (!groupId && !authorId ? req.user?.localityId : null);
  const excluded = await excludedUserIds(req.user);
  const filter = {
    moderationStatus: { $ne: 'removed' },
    ...(excluded.length ? { authorId: { $nin: excluded } } : {}),
    ...textMatch(q, ['text']),
  };
  const types = list(req.query.types).filter((t) => POST_TYPES.includes(t));
  if (types.length) filter.type = { $in: types };
  if (type) filter.type = type;
  if (groupId) filter.groupId = groupId;
  if (authorId) filter.authorId = excluded.includes(String(authorId)) ? null : authorId;

  const page = pagination(req.query);
  if (!localityId) {
    const [docs, total] = await Promise.all([
      Post.find(filter).sort({ createdAt: -1 }).skip(page.skip).limit(page.limit),
      Post.countDocuments(filter),
    ]);
    return res.json(paged(await presentPosts(docs, req.user, excluded), total, page));
  }

  // A locality's feed covers the areas around it: the neighbourhood's posts
  // from the last week first, then everything else nearby, newest first.
  const nearby = await nearbyLocalityIds(localityId);
  const since = new Date(Date.now() - LOCAL_FIRST_DAYS * 24 * 60 * 60 * 1000);
  const recentHere = { localityId: String(localityId), createdAt: { $gte: since } };
  const localFilter = { ...filter, ...recentHere };
  const restFilter = { ...filter, localityId: { $in: nearby }, $nor: [recentHere] };
  const [localTotal, restTotal] = await Promise.all([Post.countDocuments(localFilter), Post.countDocuments(restFilter)]);
  const local =
    page.skip < localTotal ? await Post.find(localFilter).sort({ createdAt: -1 }).skip(page.skip).limit(page.limit) : [];
  const room = page.limit - local.length;
  const rest = room > 0
    ? await Post.find(restFilter).sort({ createdAt: -1 }).skip(Math.max(0, page.skip - localTotal)).limit(room)
    : [];
  res.json({
    ...paged(await presentPosts([...local, ...rest], req.user, excluded), localTotal + restTotal, page),
    localityIds: nearby,
    radiusKm: NEARBY_KM,
  });
};

// @desc    One post
// @route   GET /api/posts/:id
// @access  Public
export const getPost = async (req, res) => {
  const { post, excluded } = await visiblePost(req);
  const [item] = await presentPosts([post], req.user, excluded);
  const saved = req.user ? !!(await SavedItem.exists({ userId: req.user._id, kind: 'post', targetId: post._id })) : false;
  res.json({ ...item, saved });
};

// @desc    Create a post, optionally in a group you belong to
// @route   POST /api/posts
// @access  Private
export const createPost = async (req, res) => {
  const { type, text, groupId } = req.body;
  if (groupId && !(await Group.exists({ _id: groupId, 'members.userId': req.user._id }))) {
    throw forbidden('Join the group to post in it');
  }
  // A post belongs to where its author lives, so it reaches the people around
  // them. The app's localityId is not trusted: a stale one would put a
  // Lucknow post in a Mumbai feed.
  const localityId = homeLocalityId(req.user);
  const post = await Post.create({
    authorId: req.user._id,
    type,
    text,
    imageUri: await storeImage(req.body.imageUri, 'posts', `post_${req.user._id}`),
    localityId,
    groupId: groupId || null,
    pollOptions: type === 'poll' ? toPollOptions(req.body.pollOptions) : undefined,
  });
  // Placed on the map, so this area's posts reach the feeds around it.
  await ensureCenter(await Locality.findById(localityId).lean());
  const [item] = await presentPosts([post], req.user);
  res.status(201).json(item);
};

// @desc    Edit a post. A poll stays a poll and keeps its options and votes.
// @route   PUT /api/posts/:id
// @access  Private (author)
export const updatePost = async (req, res) => {
  const post = await ownPost(req);
  if (req.body.type !== undefined && req.body.type !== post.type) {
    if (post.type === 'poll' || req.body.type === 'poll') {
      throw badRequest('A poll cannot be changed to another kind of post');
    }
    post.type = req.body.type;
  }
  if (req.body.text !== undefined) post.text = req.body.text;
  if (req.body.imageUri !== undefined) {
    post.imageUri = await storeImage(req.body.imageUri, 'posts', `post_${req.user._id}`);
  }
  post.editedAt = new Date();
  await post.save();
  const [item] = await presentPosts([post], req.user);
  res.json(item);
};

// @desc    Delete a post with its comments; also removes it from Saved
// @route   DELETE /api/posts/:id
// @access  Private (author)
export const deletePost = async (req, res) => {
  const post = await ownPost(req);
  await Promise.all([
    post.deleteOne(),
    Comment.deleteMany({ postId: post._id }),
    SavedItem.deleteMany({ kind: 'post', targetId: post._id }),
  ]);
  res.json({ message: 'Post deleted', id: String(post._id) });
};

const setLike = (liked) => async (req, res) => {
  const { post } = await visiblePost(req);
  const update = liked ? { $addToSet: { likedBy: req.user._id } } : { $pull: { likedBy: req.user._id } };
  const updated = await Post.findByIdAndUpdate(post._id, update, { returnDocument: 'after' });
  if (liked && !post.likedBy.some((id) => String(id) === String(req.user._id))) {
    await notify(
      post.authorId,
      {
        type: 'community',
        title: `${displayName(req.user)} liked your post`,
        body: post.text.slice(0, 120),
        target: { route: 'PostDetails', params: { postId: String(post._id) } },
      },
      req.user._id,
    );
  }
  res.json({ id: String(post._id), liked, likeCount: updated.likedBy.length });
};

// @desc    Like a post
// @route   POST /api/posts/:id/like
// @access  Private
export const likePost = setLike(true);

// @desc    Remove your like
// @route   DELETE /api/posts/:id/like
// @access  Private
export const unlikePost = setLike(false);

// @desc    Vote in a poll. Voting again changes your vote.
// @route   POST /api/posts/:id/vote
// @access  Private
export const votePoll = async (req, res) => {
  const { post } = await visiblePost(req);
  if (post.type !== 'poll' || !post.pollOptions?.some((o) => o.id === req.body.optionId)) {
    throw badRequest('Choose one of the poll options');
  }
  post.pollVotes = [
    ...post.pollVotes.filter((v) => String(v.userId) !== String(req.user._id)),
    { userId: req.user._id, optionId: req.body.optionId },
  ];
  await post.save();
  const [item] = await presentPosts([post], req.user);
  res.json({ id: item.id, pollOptions: item.pollOptions, pollTotal: item.pollTotal, myVote: item.myVote });
};

// @desc    Comments, oldest first, each with its replies
// @route   GET /api/posts/:id/comments
// @access  Public
export const getComments = async (req, res) => {
  const { post, excluded } = await visiblePost(req);
  const docs = await Comment.find({
    postId: post._id,
    ...(excluded.length ? { authorId: { $nin: excluded } } : {}),
  }).sort({ createdAt: 1 });
  const me = viewerId(req);
  const all = (await attachUsers(docs.map((d) => d.toJSON()), 'authorId', 'author')).map((c) => ({
    ...c,
    isMine: !!me && c.authorId === me,
  }));
  const items = all.filter((c) => !c.parentId).map((c) => ({ ...c, replies: all.filter((r) => r.parentId === c.id) }));
  res.json({ items, total: all.length });
};

// @desc    Comment on a post, or reply to a comment (parentId)
// @route   POST /api/posts/:id/comments
// @access  Private
export const addComment = async (req, res) => {
  const { post } = await visiblePost(req);
  let parent = null;
  if (req.body.parentId) {
    parent = await Comment.findOne({ _id: req.body.parentId, postId: post._id });
    if (!parent) {
      throw notFound('Comment');
    }
    // Replies stay one level deep, like the app shows them.
    if (parent.parentId) {
      parent = await Comment.findById(parent.parentId);
    }
  }
  const comment = await Comment.create({
    postId: post._id,
    parentId: parent ? parent._id : null,
    authorId: req.user._id,
    text: req.body.text,
  });
  const target = { route: 'PostDetails', params: { postId: String(post._id) } };
  const name = displayName(req.user);
  await notify(post.authorId, { type: 'comment', title: `${name} commented on your post`, body: comment.text, target }, req.user._id);
  if (parent && String(parent.authorId) !== String(post.authorId)) {
    await notify(parent.authorId, { type: 'comment', title: `${name} replied to your comment`, body: comment.text, target }, req.user._id);
  }
  const [item] = await attachUsers([comment.toJSON()], 'authorId', 'author');
  res.status(201).json({ ...item, isMine: true, replies: [] });
};

// @desc    Delete your comment (and its replies)
// @route   DELETE /api/posts/:id/comments/:commentId
// @access  Private (comment author or post author)
export const deleteComment = async (req, res) => {
  const comment = await Comment.findOne({ _id: req.params.commentId, postId: req.params.id });
  if (!comment) {
    throw notFound('Comment');
  }
  const post = await Post.findById(req.params.id).select('authorId');
  const me = viewerId(req);
  if (String(comment.authorId) !== me && String(post?.authorId) !== me) {
    throw forbidden('You can only delete your own comments');
  }
  await Comment.deleteMany({ $or: [{ _id: comment._id }, { parentId: comment._id }] });
  res.json({ message: 'Comment deleted', id: String(comment._id) });
};
