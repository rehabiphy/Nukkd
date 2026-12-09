import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ban, CalendarDays, CheckCheck, ChevronRight, EllipsisVertical, Flag, Mail, MessageCircleOff, Store, Tag, User } from 'lucide-react-native';
import {
  ActionMenu,
  AppHeader,
  Avatar,
  Badge,
  BlockUserDialog,
  ChipRow,
  DemoNotice,
  EmptyState,
  IconButton,
  Loadable,
  MessageComposer,
  NotFoundGate,
  ReportDialog,
  Screen,
  useAction,
  useRemote,
} from '../../core/components';
import { useNav } from '../../core/navigation/NavigationContext';
import { colors, layout, radius, spacing, type, createStyles } from '../../core/theme';
import { formatDayDate, formatTime, timeAgo } from '../../core/utils/format';
import { inboxRepository, moderationRepository, profileRepository } from '../../data/repositories';
import { useAppState } from '../../data/store';

const CONTEXT = {
  listing: { icon: Tag, label: 'About listing', open: (nav, id) => nav.navigate('ListingDetails', { listingId: id }) },
  shop: { icon: Store, label: 'About shop', open: (nav, id) => nav.navigate('ShopDetails', { shopId: id }) },
  activity: { icon: CalendarDays, label: 'About activity', open: (nav, id) => nav.navigate('ActivityDetails', { activityId: id }) },
};

const FILTERS = [{ id: 'unread', label: 'Unread', icon: Mail }];

// ---- Conversation list -----------------------------------------------------

export const InboxScreen = () => {
  const nav = useNav();
  const state = useAppState();
  const [filter, setFilter] = useState(null);

  const all = inboxRepository.conversations(state);
  const conversations = filter === 'unread' ? all.filter((c) => c.unread > 0) : all;
  const remote = useRemote(() => inboxRepository.loadConversations(), [], {
    cached: all.length > 0,
    enabled: profileRepository.isSignedIn(state),
  });

  return (
    <Screen header={<AppHeader title="Messages" subtitle="Neighbours, sellers and shops" />}>
      <ChipRow items={FILTERS} selectedId={filter} onSelect={setFilter} allLabel={`All (${all.length})`} style={styles.filters} />
      <Loadable remote={remote}>
        {conversations.length === 0 ? (
          <EmptyState
            icon={MessageCircleOff}
            title={filter === 'unread' ? 'You are all caught up' : 'No conversations yet'}
            message={
              filter === 'unread'
                ? 'There are no unread messages.'
                : 'Message a seller, a shop or someone from Meet and the conversation appears here.'
            }
            actionLabel={filter === 'unread' ? 'Show all' : 'Browse Reuse'}
            onAction={() => (filter === 'unread' ? setFilter(null) : nav.switchTab('market'))}
          />
        ) : (
          <View style={styles.list}>
            {conversations.map((conversation) => {
              const other = profileRepository.getUser(state, inboxRepository.otherMemberId(state, conversation));
              const last = conversation.lastMessage;
              const fromMe = last && profileRepository.isMe(state, last.senderId);
              const unread = conversation.unread > 0;
              return (
                <TouchableOpacity
                  key={conversation.id}
                  style={[styles.row, unread && styles.rowUnread]}
                  activeOpacity={0.7}
                  onPress={() => nav.navigate('Conversation', { conversationId: conversation.id })}
                  accessibilityRole="button"
                  accessibilityLabel={`Conversation with ${other?.displayName}. ${unread ? `${conversation.unread} unread. ` : ''}${last ? last.text : 'No messages yet'}`}
                >
                  <Avatar name={other?.displayName || 'Member'} uri={other?.avatarUri} size={50} />
                  <View style={layout.flex}>
                    <View style={layout.rowBetween}>
                      <Text style={[type.bodyStrong, layout.flex]} numberOfLines={1}>
                        {other?.displayName || 'Member'}
                      </Text>
                      <Text style={[type.caption, unread && styles.unreadText]}>{timeAgo(conversation.lastActivityAt)}</Text>
                    </View>
                    {conversation.context ? (
                      <Text style={styles.contextLine} numberOfLines={1}>
                        {conversation.context.title}
                      </Text>
                    ) : null}
                    <View style={layout.rowBetween}>
                      <Text style={[type.body, layout.flex, unread && styles.unreadPreview]} numberOfLines={1}>
                        {last ? `${fromMe ? 'You: ' : ''}${last.text}` : 'No messages yet. Say hello.'}
                      </Text>
                      <Badge count={conversation.unread} />
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </Loadable>
    </Screen>
  );
};

// ---- Conversation details --------------------------------------------------

const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();

// New messages are fetched this often while a conversation is open.
const POLL_MS = 8000;

export const ConversationScreen = ({ route }) => {
  const nav = useNav();
  const state = useAppState();
  const scrollRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);

  const conversation = inboxRepository.getConversation(state, route.conversationId);
  const messages = conversation ? inboxRepository.messages(state, conversation.id) : [];
  const otherId = conversation ? inboxRepository.otherMemberId(state, conversation) : null;
  const other = otherId ? profileRepository.getUser(state, otherId) : null;
  const unread = conversation ? inboxRepository.unreadCount(state, conversation.id) : 0;
  const { run } = useAction();

  const remote = useRemote(() => inboxRepository.loadConversation(route.conversationId), [route.conversationId], {
    cached: !!conversation,
    enabled: !!route.conversationId,
  });
  const messagesRemote = useRemote(() => inboxRepository.loadMessages(route.conversationId), [route.conversationId], {
    cached: messages.length > 0,
    enabled: !!conversation,
  });

  // Checks for replies while the conversation is on screen. Hidden screens
  // (inside <Activity>) stop the timer.
  const hasConversation = !!conversation;
  useEffect(() => {
    if (!hasConversation) {
      return undefined;
    }
    const timer = setInterval(() => {
      inboxRepository.loadMessages(route.conversationId).catch(() => {});
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [hasConversation, route.conversationId]);

  // Opening the thread (or receiving while it is open) marks it read.
  useEffect(() => {
    if (conversation && unread > 0) {
      inboxRepository.markRead(conversation.id);
    }
  }, [conversation, unread]);

  if (!conversation || !other) {
    return (
      <Screen header={<AppHeader title="Conversation" />}>
        <NotFoundGate remote={remote}>
          <EmptyState icon={MessageCircleOff} title="This conversation is not available" />
        </NotFoundGate>
      </Screen>
    );
  }

  const blocked = moderationRepository.isBlocked(state, other.id);
  const context = conversation.context ? CONTEXT[conversation.context.type] : null;
  const openProfile = () => nav.navigate('PublicProfile', { userId: other.id });

  return (
    <Screen
      keyboard
      scroll={false}
      header={
        <AppHeader
          title={other.displayName}
          subtitle={conversation.context ? conversation.context.title : profileRepository.localityName(state, other.localityId)}
          right={
            <>
              <Avatar name={other.displayName} uri={other.avatarUri} size={34} onPress={openProfile} />
              <IconButton icon={EllipsisVertical} label="Conversation options" size={20} filled onPress={() => setMenuOpen(true)} />
            </>
          }
        />
      }
      dock={
        <MessageComposer
          disabled={blocked}
          disabledReason={`You blocked ${other.displayName}. Unblock them in Privacy settings to message again.`}
          onSend={async (text) => (await run(() => inboxRepository.sendMessage(conversation.id, text), { error: 'Message not sent. Please try again.' })).ok}
        />
      }
    >
      {context ? (
        <TouchableOpacity
          style={styles.context}
          onPress={() => context.open(nav, conversation.context.id)}
          accessibilityRole="button"
          accessibilityLabel={`${context.label}: ${conversation.context.title}`}
        >
          <context.icon size={16} color={colors.primaryText} />
          <View style={layout.flex}>
            <Text style={type.caption}>{context.label}</Text>
            <Text style={type.bodyStrong} numberOfLines={1}>
              {conversation.context.title}
            </Text>
          </View>
          <ChevronRight size={18} color={colors.textMuted} />
        </TouchableOpacity>
      ) : null}

      <ScrollView
        ref={scrollRef}
        style={layout.flex}
        contentContainerStyle={styles.thread}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
        // The list gets shorter when the keyboard opens: keep the latest message in view.
        onLayout={() => scrollRef.current?.scrollToEnd({ animated: false })}
        keyboardShouldPersistTaps="handled"
      >
        {conversation.context?.type === 'listing' ? (
          <DemoNotice
            title="Stay safe"
            text="Meet in a public place, check the item first, and never pay in advance or share OTPs."
          />
        ) : null}
        {messages.length === 0 && messagesRemote.status === 'loading' ? (
          <Text style={[type.caption, styles.threadEmpty]}>Loading messages…</Text>
        ) : messages.length === 0 ? (
          <Text style={[type.caption, styles.threadEmpty]}>No messages yet. Introduce yourself.</Text>
        ) : null}
        {messages.map((message, index) => {
          const mine = profileRepository.isMe(state, message.senderId);
          const showDay = index === 0 || !sameDay(messages[index - 1].createdAt, message.createdAt);
          return (
            <View key={message.id}>
              {showDay ? (
                <View style={styles.dayPill}>
                  <Text style={styles.dayText}>{formatDayDate(message.createdAt)}</Text>
                </View>
              ) : null}
              <View
                style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}
                accessible
                accessibilityLabel={`${mine ? 'You' : other.displayName}: ${message.text}. ${formatTime(message.createdAt)}`}
              >
                <Text style={[styles.bubbleText, mine && styles.bubbleTextMine]}>{message.text}</Text>
                <View style={styles.meta}>
                  <Text style={[styles.time, mine && styles.timeMine]}>{formatTime(message.createdAt)}</Text>
                  {mine ? (
                    message.readAt ? (
                      <CheckCheck size={13} color={colors.onPrimaryMuted} />
                    ) : (
                      <Text style={[styles.time, styles.timeMine]}>· Sent</Text>
                    )
                  ) : null}
                </View>
              </View>
            </View>
          );
        })}
      </ScrollView>

      <ActionMenu
        visible={menuOpen}
        title={other.displayName}
        onClose={() => setMenuOpen(false)}
        actions={[
          { label: 'View profile', icon: User, onPress: openProfile },
          blocked ? null : { label: `Block ${other.displayName.split(' ')[0]}`, icon: Ban, destructive: true, onPress: () => setBlockOpen(true) },
          { label: 'Report conversation', icon: Flag, destructive: true, onPress: () => setReportOpen(true) },
        ]}
      />
      <ReportDialog visible={reportOpen} targetType="conversation" targetId={conversation.id} onClose={() => setReportOpen(false)} />
      <BlockUserDialog visible={blockOpen} user={other} onClose={() => setBlockOpen(false)} onBlocked={nav.goBack} />
    </Screen>
  );
};

const styles = createStyles(() => ({
  filters: { paddingTop: spacing.md },
  list: {
    marginTop: spacing.md,
    marginHorizontal: spacing.lg,
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowUnread: { backgroundColor: colors.primaryTint },
  unreadText: { color: colors.primaryText, fontWeight: '700' },
  unreadPreview: { color: colors.text, fontWeight: '600' },
  contextLine: { fontSize: 12, lineHeight: 17, fontWeight: '600', color: colors.primaryText },
  context: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  thread: { padding: spacing.lg, gap: spacing.sm },
  threadEmpty: { textAlign: 'center', marginTop: spacing.xl },
  dayPill: {
    alignSelf: 'center',
    marginVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
  },
  dayText: { fontSize: 11, lineHeight: 15, fontWeight: '700', color: colors.textMuted },
  bubble: { maxWidth: '80%', paddingHorizontal: spacing.md + 2, paddingVertical: spacing.sm + 2, borderRadius: 18 },
  bubbleMine: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  bubbleTheirs: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomLeftRadius: 4,
  },
  bubbleText: { fontSize: 14, lineHeight: 20, color: colors.text },
  bubbleTextMine: { color: colors.onPrimary },
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4, marginTop: 2 },
  time: { fontSize: 10, color: colors.textMuted },
  timeMine: { color: colors.onPrimaryMuted },
}));
