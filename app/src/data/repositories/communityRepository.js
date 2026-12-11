import { api } from '../../api/apiClient';
import { matchesQuery } from '../../core/utils/format';
import { inNearbyArea, mergeUsers, saveEntities, saveNearbyArea, upsert, withEntities, withSavedFlag } from '../cache';
import { getState, setState } from '../store';

const visible = (state, item) => !state.blockedUserIds.includes(item.authorId);

const patchPost = (id, patch) => setState((s) => ({ ...s, posts: s.posts.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));

const savePost = (post) => {
  saveEntities('posts', [post]);
  return post;
};

// Server comments come nested ({ ...comment, replies }); the cache keeps them flat.
const flattenComments = (items) =>
  (items || []).flatMap(({ replies = [], ...comment }) => [comment, ...replies.map(({ replies: _, ...reply }) => reply)]);

const setMembership = (state, group, member) => {
  const me = state.currentUserId;
  const rest = state.groupMembers.filter((m) => !(m.groupId === group.id && m.userId === me));
  return {
    ...state,
    groupMembers: member && me ? [...rest, { groupId: group.id, userId: me, role: group.isAdmin ? 'admin' : 'member' }] : rest,
  };
};

export const communityRepository = {
  feed: (state, filters = {}) => {
    const { type, types, groupId, authorId, query } = filters;
    // The main Feed shows only the areas the server said are nearby; posts
    // cached from a profile or a group elsewhere stay out of it.
    const anywhere = !!groupId || !!authorId;
    return state.posts
      .filter((p) => p.moderationStatus !== 'removed' && visible(state, p))
      .filter((p) => anywhere || inNearbyArea(state, p))
      .filter((p) => !type || p.type === type)
      .filter((p) => !types || types.includes(p.type))
      .filter((p) => !groupId || p.groupId === groupId)
      .filter((p) => !authorId || p.authorId === authorId)
      .filter((p) => matchesQuery(query, p.text))
      .sort((a, b) => b.createdAt - a.createdAt);
  },

  getPost: (state, id) => state.posts.find((p) => p.id === id) || null,
  mine: (state) => (state.currentUserId ? communityRepository.feed(state, { authorId: state.currentUserId }) : []),

  load: async (filters = {}) => {
    const isFeed = !filters.groupId && !filters.authorId;
    const data = await api.get('/posts', {
      types: filters.types || (filters.type ? [filters.type] : undefined),
      groupId: filters.groupId,
      authorId: filters.authorId,
      // The Feed is the selected area and the areas within 15 km of it.
      localityId: isFeed ? getState().selectedLocalityId || undefined : undefined,
      q: filters.query,
      limit: 50,
    });
    saveEntities('posts', data.items);
    if (isFeed) {
      saveNearbyArea(data);
    }
    return data;
  },

  loadPost: async (id) => {
    const post = await api.get(`/posts/${id}`);
    setState((s) => withSavedFlag(withEntities(s, 'posts', [post]), 'post', post.id, post.saved));
    return post;
  },

  isLiked: (state, postId) => !!state.posts.find((p) => p.id === postId)?.liked,
  likeCount: (state, post) => post.likeCount || 0,

  // Shows the like at once; undone if the server refuses.
  toggleLike: async (postId) => {
    const post = getState().posts.find((p) => p.id === postId);
    if (!post) {
      return null;
    }
    const liked = !post.liked;
    patchPost(postId, { liked, likeCount: Math.max(0, (post.likeCount || 0) + (liked ? 1 : -1)) });
    try {
      const result = liked ? await api.post(`/posts/${postId}/like`) : await api.delete(`/posts/${postId}/like`);
      patchPost(postId, { liked: result.liked, likeCount: result.likeCount });
      return result.liked;
    } catch (error) {
      patchPost(postId, { liked: post.liked, likeCount: post.likeCount });
      throw error;
    }
  },

  commentCount: (state, postId) => state.posts.find((p) => p.id === postId)?.commentCount || 0,

  // Top-level comments, oldest first, each with its replies.
  comments: (state, postId) => {
    const all = state.comments.filter((c) => c.postId === postId && visible(state, c)).sort((a, b) => a.createdAt - b.createdAt);
    return all.filter((c) => !c.parentId).map((c) => ({ ...c, replies: all.filter((r) => r.parentId === c.id) }));
  },

  loadComments: async (postId) => {
    const { items, total } = await api.get(`/posts/${postId}/comments`);
    setState((s) => {
      const others = s.comments.filter((c) => c.postId !== postId);
      const next = withEntities({ ...s, comments: others }, 'comments', flattenComments(items));
      return { ...next, posts: next.posts.map((p) => (p.id === postId ? { ...p, commentCount: total } : p)) };
    });
    return items;
  },

  addComment: async (postId, text, parentId = null) => {
    const { replies: _, ...comment } = await api.post(`/posts/${postId}/comments`, { text: text.trim(), parentId: parentId || undefined });
    setState((s) => {
      const next = withEntities(s, 'comments', [comment]);
      return { ...next, posts: next.posts.map((p) => (p.id === postId ? { ...p, commentCount: (p.commentCount || 0) + 1 } : p)) };
    });
    return comment;
  },

  deleteComment: async (postId, commentId) => {
    await api.delete(`/posts/${postId}/comments/${commentId}`);
    setState((s) => {
      const removed = s.comments.filter((c) => c.id === commentId || c.parentId === commentId).length;
      return {
        ...s,
        comments: s.comments.filter((c) => c.id !== commentId && c.parentId !== commentId),
        posts: s.posts.map((p) => (p.id === postId ? { ...p, commentCount: Math.max(0, (p.commentCount || 0) - removed) } : p)),
      };
    });
  },

  createPost: async (input) =>
    savePost(
      await api.post('/posts', {
        type: input.type,
        text: input.text.trim(),
        imageUri: input.imageUri || undefined,
        groupId: input.groupId || undefined,
        localityId: getState().selectedLocalityId,
        pollOptions: input.type === 'poll' ? (input.pollOptions || []).map((o) => o.trim()).filter(Boolean) : undefined,
      }),
    ),

  updatePost: async (id, input) =>
    savePost(await api.put(`/posts/${id}`, { type: input.type, text: input.text.trim(), imageUri: input.imageUri || null })),

  deletePost: async (id) => {
    await api.delete(`/posts/${id}`);
    setState((s) => ({
      ...s,
      posts: s.posts.filter((p) => p.id !== id),
      comments: s.comments.filter((c) => c.postId !== id),
      saved: s.saved.filter((item) => !(item.kind === 'post' && item.targetId === id)),
    }));
  },

  myVote: (state, postId) => state.posts.find((p) => p.id === postId)?.myVote || null,
  pollResults: (state, post) => {
    const options = post.pollOptions || [];
    const total = post.pollTotal ?? options.reduce((sum, o) => sum + (o.votes || 0), 0);
    return { options, total, myVote: post.myVote || null };
  },
  vote: async (postId, optionId) => {
    const result = await api.post(`/posts/${postId}/vote`, { optionId });
    patchPost(postId, { pollOptions: result.pollOptions, pollTotal: result.pollTotal, myVote: result.myVote });
    return result;
  },

  groups: (state, filters = {}) => {
    const { interestIds = [], query, mineOnly } = filters;
    return state.groups
      .filter((g) => interestIds.length === 0 || interestIds.includes(g.interestId))
      // Your groups show wherever they are; browsing keeps to 15 km.
      .filter((g) => (mineOnly ? communityRepository.isMember(state, g.id) : inNearbyArea(state, g)))
      .filter((g) => matchesQuery(query, g.name, g.description));
  },
  getGroup: (state, id) => state.groups.find((g) => g.id === id) || null,
  memberCount: (state, groupId) => {
    const group = state.groups.find((g) => g.id === groupId);
    return group?.memberCount ?? state.groupMembers.filter((m) => m.groupId === groupId).length;
  },
  members: (state, groupId) =>
    state.groupMembers
      .filter((m) => m.groupId === groupId && !state.blockedUserIds.includes(m.userId))
      .sort((a, b) => (a.role === b.role ? 0 : a.role === 'admin' ? -1 : 1)),
  isMember: (state, groupId) => {
    const group = state.groups.find((g) => g.id === groupId);
    if (typeof group?.isMember === 'boolean') {
      return group.isMember;
    }
    return state.groupMembers.some((m) => m.groupId === groupId && m.userId === state.currentUserId);
  },
  isAdmin: (state, groupId) => {
    const group = state.groups.find((g) => g.id === groupId);
    if (typeof group?.isAdmin === 'boolean') {
      return group.isAdmin;
    }
    return state.groupMembers.some((m) => m.groupId === groupId && m.userId === state.currentUserId && m.role === 'admin');
  },

  loadGroups: async (filters = {}) => {
    const data = await api.get('/groups', {
      q: filters.query,
      interestIds: filters.interestIds,
      mine: filters.mineOnly,
      // Browsing covers the selected area and 15 km around it.
      localityId: filters.mineOnly ? undefined : getState().selectedLocalityId || undefined,
      limit: 50,
    });
    saveEntities('groups', data.items);
    if (!filters.mineOnly) {
      saveNearbyArea(data);
    }
    return data;
  },

  loadGroup: async (id) => {
    const group = await api.get(`/groups/${id}`);
    saveEntities('groups', [group]);
    return group;
  },

  loadMembers: async (groupId) => {
    const { items } = await api.get(`/groups/${groupId}/members`);
    setState((s) => ({
      ...s,
      groupMembers: [
        ...s.groupMembers.filter((m) => m.groupId !== groupId),
        ...items.map((m) => ({ groupId, userId: m.userId, role: m.role, joinedAt: m.joinedAt })),
      ],
      users: mergeUsers(
        s.users,
        items.map((m) => m.user).filter(Boolean),
      ),
    }));
    return items;
  },

  joinGroup: async (groupId) => {
    const group = await api.post(`/groups/${groupId}/join`);
    setState((s) => setMembership({ ...s, groups: upsert(s.groups, [group]) }, group, true));
    return group;
  },

  leaveGroup: async (groupId) => {
    const group = await api.delete(`/groups/${groupId}/join`);
    setState((s) => setMembership({ ...s, groups: upsert(s.groups, [group]) }, group, false));
    return group;
  },

  createGroup: async (input) => {
    const group = await api.post('/groups', {
      name: input.name.trim(),
      description: input.description.trim(),
      interestId: input.interestId,
      coverUri: input.coverUri || null,
    });
    setState((s) => setMembership({ ...s, groups: upsert(s.groups, [group]) }, group, true));
    return group;
  },
};
