import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Check, CornerDownRight, EllipsisVertical, Flag, MessageSquare, MessageSquareOff, Pencil, Plus, Reply, Send, Trash2, X } from 'lucide-react-native';
import {
  ActionMenu,
  AppHeader,
  Avatar,
  ConfirmDialog,
  EmptyState,
  FormField,
  FormSection,
  IconButton,
  ImagePickerField,
  LoadingState,
  MessageComposer,
  NotFoundGate,
  PostCard,
  PrimaryButton,
  ReportDialog,
  Screen,
  SectionHeading,
  SelectField,
  TextButton,
  useAction,
  useRemote,
  useToast,
} from '../../core/components';
import { useNav } from '../../core/navigation/NavigationContext';
import { colors, layout, radius, spacing, touchTarget, type, createStyles } from '../../core/theme';
import { pluralize, timeAgo } from '../../core/utils/format';
import { minLength, required, validate } from '../../core/utils/validation';
import { POST_TYPES } from '../../data/catalog';
import { communityRepository, profileRepository } from '../../data/repositories';
import { useAppState } from '../../data/store';

// ---- Poll ------------------------------------------------------------------

const Poll = ({ post }) => {
  const state = useAppState();
  const { run, pending } = useAction();
  const { options, total, myVote } = communityRepository.pollResults(state, post);
  const vote = (optionId) => {
    if (pending || optionId === myVote) {
      return;
    }
    run(() => communityRepository.vote(post.id, optionId), { success: myVote ? 'Vote changed' : 'Vote recorded' });
  };
  return (
    <View style={styles.poll}>
      {options.map((option) => {
        const share = total ? option.votes / total : 0;
        const selected = option.id === myVote;
        return (
          <TouchableOpacity
            key={option.id}
            style={[styles.pollOption, selected && styles.pollOptionSelected]}
            onPress={() => vote(option.id)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={`${option.label}, ${Math.round(share * 100)} percent, ${pluralize(option.votes, 'vote')}`}
          >
            <View style={[styles.pollFill, { width: `${share * 100}%` }, selected && styles.pollFillSelected]} />
            <View style={styles.pollContent}>
              {selected ? <Check size={16} color={colors.primaryText} strokeWidth={3} /> : null}
              <Text style={[type.bodyStrong, layout.flex]}>{option.label}</Text>
              <Text style={type.label}>{Math.round(share * 100)}%</Text>
            </View>
          </TouchableOpacity>
        );
      })}
      <Text style={type.caption}>
        {pluralize(total, 'vote')} · {myVote ? 'Tap another option to change your vote' : 'Tap an option to vote'}
      </Text>
    </View>
  );
};

// ---- Comments --------------------------------------------------------------

const CommentItem = ({ comment, isReply, onReply, onReport, onDelete }) => {
  const nav = useNav();
  const state = useAppState();
  const author = profileRepository.getUser(state, comment.authorId);
  const mine = profileRepository.isMe(state, comment.authorId);
  const name = mine ? 'You' : author?.displayName || 'Member';
  return (
    <View style={[styles.comment, isReply && styles.reply]}>
      {isReply ? <CornerDownRight size={14} color={colors.textMuted} style={styles.replyIcon} /> : null}
      <Avatar
        name={author?.displayName || 'Member'}
        uri={author?.avatarUri}
        size={isReply ? 28 : 34}
        onPress={() => nav.navigate('PublicProfile', { userId: comment.authorId })}
      />
      <View style={layout.flex}>
        <View style={styles.commentBubble}>
          <Text style={type.label}>
            {name} <Text style={type.caption}>· {timeAgo(comment.createdAt)}</Text>
          </Text>
          <Text style={[type.body, { color: colors.text }]}>{comment.text}</Text>
        </View>
        <View style={layout.row}>
          {onReply ? <TextButton label="Reply" icon={Reply} onPress={() => onReply(comment)} /> : null}
          {mine ? null : <TextButton label="Report" icon={Flag} tone="danger" onPress={() => onReport(comment)} />}
          {onDelete ? <TextButton label="Delete" icon={Trash2} tone="danger" onPress={() => onDelete(comment)} /> : null}
        </View>
      </View>
    </View>
  );
};

// ---- Post details ----------------------------------------------------------

export const PostDetailsScreen = ({ route }) => {
  const nav = useNav();
  const state = useAppState();
  const { run, pending } = useAction();
  const [menuOpen, setMenuOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteComment, setDeleteComment] = useState(null);
  const [report, setReport] = useState(null);
  const [replyTo, setReplyTo] = useState(null);

  const post = communityRepository.getPost(state, route.postId);
  const remote = useRemote(() => communityRepository.loadPost(route.postId), [route.postId], {
    cached: !!post,
    enabled: !!route.postId,
  });
  const commentsRemote = useRemote(() => communityRepository.loadComments(route.postId), [route.postId], {
    cached: state.comments.some((c) => c.postId === route.postId),
    enabled: !!post,
  });

  if (!post) {
    return (
      <Screen header={<AppHeader title="Post" />}>
        <NotFoundGate remote={remote}>
          <EmptyState icon={MessageSquareOff} title="This post is no longer available" message="It may have been deleted by its author." />
        </NotFoundGate>
      </Screen>
    );
  }

  const mine = profileRepository.isMe(state, post.authorId);
  const comments = communityRepository.comments(state, post.id);
  // Comment authors and the post's author can delete a comment.
  const canDelete = (comment) => mine || profileRepository.isMe(state, comment.authorId);
  const replyAuthor = replyTo ? profileRepository.getUser(state, replyTo.authorId) : null;

  const menuActions = mine
    ? [
        { label: 'Edit post', icon: Pencil, onPress: () => nav.navigate('PostForm', { postId: post.id }) },
        { label: 'Delete post', icon: Trash2, destructive: true, onPress: () => setDeleteOpen(true) },
      ]
    : [{ label: 'Report post', icon: Flag, destructive: true, onPress: () => setReport({ type: 'post', id: post.id }) }];

  const footer = (
    <View>
      {replyTo ? (
        <View style={styles.replyBanner}>
          <Text style={[type.caption, layout.flex]} numberOfLines={1}>
            Replying to {profileRepository.isMe(state, replyTo.authorId) ? 'yourself' : replyAuthor?.displayName}
          </Text>
          <IconButton icon={X} label="Cancel reply" size={16} onPress={() => setReplyTo(null)} />
        </View>
      ) : null}
      <MessageComposer
        placeholder={replyTo ? 'Write a reply…' : 'Write a comment…'}
        onSend={async (text) => {
          const result = await run(() => communityRepository.addComment(post.id, text, replyTo?.id || null), {
            success: replyTo ? 'Reply posted' : 'Comment posted',
          });
          if (result.ok) {
            setReplyTo(null);
          }
          return result.ok;
        }}
      />
    </View>
  );

  return (
    <Screen
      keyboard
      dock={footer}
      header={
        <AppHeader
          title="Post"
          subtitle={pluralize(communityRepository.commentCount(state, post.id), 'comment')}
          right={<IconButton icon={EllipsisVertical} label="More options" filled size={20} onPress={() => setMenuOpen(true)} />}
        />
      }
    >
      <View style={styles.postWrap}>
        <PostCard post={post} full />
        {post.type === 'poll' ? <Poll post={post} /> : null}
      </View>

      <SectionHeading title="Comments" icon={MessageSquare} />
      {comments.length === 0 && commentsRemote.status === 'loading' ? (
        <LoadingState rows={2} />
      ) : comments.length === 0 ? (
        <EmptyState compact title="No comments yet" message="Be the first to reply." />
      ) : (
        <View style={layout.px}>
          {comments.map((comment) => (
            <View key={comment.id}>
              <CommentItem
                comment={comment}
                onReply={setReplyTo}
                onReport={(c) => setReport({ type: 'comment', id: c.id })}
                onDelete={canDelete(comment) ? setDeleteComment : undefined}
              />
              {comment.replies.map((reply) => (
                <CommentItem
                  key={reply.id}
                  comment={reply}
                  isReply
                  onReport={(c) => setReport({ type: 'comment', id: c.id })}
                  onDelete={canDelete(reply) ? setDeleteComment : undefined}
                />
              ))}
            </View>
          ))}
        </View>
      )}
      <View style={styles.composerSpace} />

      <ActionMenu visible={menuOpen} onClose={() => setMenuOpen(false)} actions={menuActions} />
      <ReportDialog visible={!!report} targetType={report?.type} targetId={report?.id} onClose={() => setReport(null)} />
      <ConfirmDialog
        visible={deleteOpen}
        title="Delete this post?"
        message="The post and its comments will be removed."
        confirmLabel="Delete"
        destructive
        busy={pending}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() =>
          run(() => communityRepository.deletePost(post.id), {
            success: 'Post deleted',
            onSuccess: () => {
              setDeleteOpen(false);
              nav.goBack();
            },
          })
        }
      />
      <ConfirmDialog
        visible={!!deleteComment}
        title="Delete this comment?"
        message={deleteComment?.parentId ? 'The reply will be removed.' : 'The comment and its replies will be removed.'}
        confirmLabel="Delete"
        destructive
        busy={pending}
        onCancel={() => setDeleteComment(null)}
        onConfirm={() =>
          run(() => communityRepository.deleteComment(post.id, deleteComment.id), {
            success: 'Comment deleted',
            onSuccess: () => setDeleteComment(null),
          })
        }
      />
    </Screen>
  );
};

// ---- Create / edit post ----------------------------------------------------

const MAX_POLL_OPTIONS = 4;

const postRules = (form, editing) => ({
  type: [required('Choose a post type.')],
  text: [required('Write something to post.'), minLength(10, 'Add a little more (at least 10 characters).')],
  images: form.type === 'image' ? [required('Add a photo for a photo post.')] : [],
  pollOptions:
    form.type === 'poll' && !editing
      ? [(options) => (options.filter((o) => o.trim()).length < 2 ? 'Add at least two poll options.' : null)]
      : [],
});

// Server field names -> this form's fields.
const toFormErrors = (fieldErrors) => {
  const { imageUri, ...rest } = fieldErrors;
  return imageUri ? { ...rest, images: imageUri } : rest;
};

export const PostFormScreen = ({ route }) => {
  const state = useAppState();
  const editing = route.postId ? communityRepository.getPost(state, route.postId) : null;
  const remote = useRemote(() => communityRepository.loadPost(route.postId), [route.postId], {
    cached: !!editing,
    enabled: !!route.postId,
  });
  if (route.postId && !editing) {
    return (
      <Screen header={<AppHeader title="Edit post" />}>
        <NotFoundGate remote={remote}>
          <EmptyState icon={MessageSquareOff} title="This post is no longer available" message="It may have been deleted." />
        </NotFoundGate>
      </Screen>
    );
  }
  return <PostForm route={route} editing={editing} />;
};

const PostForm = ({ route, editing }) => {
  const nav = useNav();
  const state = useAppState();
  const toast = useToast();
  const { run, pending } = useAction();
  const myGroups = communityRepository.groups(state, { mineOnly: true });
  useRemote(() => communityRepository.loadGroups({ mineOnly: true }), [], {
    cached: myGroups.length > 0,
    silent: true,
    enabled: profileRepository.isSignedIn(state),
  });

  const [form, setForm] = useState(() => ({
    type: editing?.type || route.type || 'discussion',
    text: editing?.text || '',
    images: editing?.imageUri ? [editing.imageUri] : [],
    pollOptions: ['', ''],
    groupId: editing?.groupId || route.groupId || 'none',
  }));
  const [errors, setErrors] = useState({});

  const set = (field) => (value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const submit = () => {
    const result = validate(postRules(form, !!editing), form);
    setErrors(result.errors);
    if (!result.isValid) {
      toast.show('Fix the highlighted fields to continue.', 'error');
      return;
    }
    const payload = {
      type: form.type,
      text: form.text,
      imageUri: form.images[0] || null,
      pollOptions: form.pollOptions,
      groupId: form.groupId === 'none' ? null : form.groupId,
    };
    const onFieldErrors = (fieldErrors) => setErrors((e) => ({ ...e, ...toFormErrors(fieldErrors) }));
    if (editing) {
      run(() => communityRepository.updatePost(editing.id, payload), {
        success: 'Post updated',
        onFieldErrors,
        onSuccess: () => nav.goBack(),
      });
    } else {
      run(() => communityRepository.createPost(payload), {
        success: 'Posted',
        onFieldErrors,
        onSuccess: (post) => nav.replace('PostDetails', { postId: post.id }),
      });
    }
  };

  const localityName = profileRepository.selectedLocality(state).name;
  const groupOptions = [{ id: 'none', label: localityName }, ...myGroups.map((g) => ({ id: g.id, label: g.name }))];
  const audience = groupOptions.find((o) => o.id === form.groupId)?.label || localityName;
  // The poll type cannot be changed once people may have voted.
  const typeOptions = editing ? POST_TYPES.filter((t) => (editing.type === 'poll' ? t.id === 'poll' : t.id !== 'poll')) : POST_TYPES;

  return (
    <Screen
      keyboard
      header={<AppHeader title={editing ? 'Edit post' : 'New post'} subtitle={editing ? undefined : `Visible to ${audience}`} />}
      footer={
        <PrimaryButton label={editing ? 'Save changes' : `Post to ${audience}`} icon={editing ? Check : Send} onPress={submit} loading={pending} />
      }
    >
      <FormSection>
        <SelectField label="What kind of post?" required options={typeOptions} iconKind="post" value={form.type} onChange={set('type')} error={errors.type} />
        <FormField
          label={form.type === 'poll' ? 'Your question' : "What's happening?"}
          required
          multiline
          value={form.text}
          onChangeText={set('text')}
          error={errors.text}
          placeholder={
            form.type === 'announcement'
              ? 'e.g. Water supply off tomorrow 10 am to 2 pm in B and C blocks'
              : 'Share an update, ask a question or recommend something'
          }
          maxLength={800}
          style={styles.bigInput}
        />

        {form.type === 'poll' && !editing ? (
          <View>
            {form.pollOptions.map((option, index) => (
              <FormField
                key={index}
                label={`Option ${index + 1}`}
                value={option}
                onChangeText={(value) => set('pollOptions')(form.pollOptions.map((o, i) => (i === index ? value : o)))}
                error={index === 0 ? errors.pollOptions : undefined}
                maxLength={40}
              />
            ))}
            {form.pollOptions.length < MAX_POLL_OPTIONS ? (
              <TextButton label="Add another option" icon={Plus} onPress={() => set('pollOptions')([...form.pollOptions, ''])} />
            ) : null}
          </View>
        ) : null}

        {form.type === 'poll' ? null : (
          <ImagePickerField
            label={form.type === 'image' ? 'Photo (required)' : 'Photo (optional)'}
            images={form.images}
            onChange={set('images')}
            max={1}
            error={errors.images}
          />
        )}

        {editing ? null : <SelectField label="Visible to" options={groupOptions} value={form.groupId} onChange={set('groupId')} />}
      </FormSection>
    </Screen>
  );
};

const styles = createStyles(() => ({
  postWrap: { padding: spacing.lg, paddingBottom: 0 },
  poll: { marginTop: spacing.md, gap: spacing.sm },
  pollOption: {
    minHeight: touchTarget,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  pollOptionSelected: { borderColor: colors.primary },
  pollFill: { ...StyleSheet.absoluteFillObject, right: undefined, backgroundColor: colors.surfaceAlt },
  pollFillSelected: { backgroundColor: colors.primaryBorder },
  pollContent: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md },
  comment: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.xs },
  reply: { marginLeft: spacing.xxl },
  replyIcon: { marginTop: spacing.sm },
  commentBubble: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderTopLeftRadius: 4,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    gap: 2,
  },
  replyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.lg,
    backgroundColor: colors.primaryTint,
    borderTopWidth: 1,
    borderTopColor: colors.primaryBorder,
  },
  composerSpace: { height: spacing.lg },
  notice: { marginHorizontal: spacing.lg, marginTop: spacing.xl },
  bigInput: { minHeight: 140 },
}));
