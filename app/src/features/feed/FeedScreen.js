import React, { useState } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Bell, Bookmark, ChevronDown, CircleQuestionMark, Megaphone, MessagesSquare, Newspaper, Search, UsersRound } from 'lucide-react-native';
import { Avatar, ChipRow, EmptyState, HeaderAction, LoadMore, Loadable, PostCard, Screen, usePaged, useRemote } from '../../core/components';
import { iconFor } from '../../core/modules';
import { useNav } from '../../core/navigation/NavigationContext';
import { colors, layout, radius, spacing, type, createStyles } from '../../core/theme';
import { pluralize } from '../../core/utils/format';
import { FEED_FILTERS } from '../../data/catalog';
import { communityRepository, notificationsRepository, profileRepository } from '../../data/repositories';
import { useAppState } from '../../data/store';
import { InboxButton, ProfileButton } from '../common/HeaderBits';

const FILTER_ICONS = { updates: Newspaper, alerts: Megaphone, questions: CircleQuestionMark };
const FILTER_CHIPS = FEED_FILTERS.map((f) => ({ ...f, icon: FILTER_ICONS[f.id] }));

// "Gomti Nagar / What's new around you" with alerts, messages and you on the
// right. Tapping the locality name changes it.
const FeedHeader = () => {
  const nav = useNav();
  const state = useAppState();
  const locality = profileRepository.selectedLocality(state);
  const unread = notificationsRepository.unreadCount(state);
  // Keeps the alerts badge current; quiet, as the badge is not essential.
  useRemote(() => notificationsRepository.loadUnreadCount(), [], {
    cached: true,
    silent: true,
    enabled: profileRepository.isSignedIn(state),
  });
  return (
    <View style={styles.header}>
      <TouchableOpacity
        style={styles.flex}
        onPress={() => nav.navigate('Locality')}
        accessibilityRole="button"
        accessibilityLabel={`Locality: ${locality.name}. Tap to change.`}
      >
        <View style={layout.row}>
          <Text style={styles.title} numberOfLines={1}>
            {locality.name}
          </Text>
          <ChevronDown size={18} color={colors.textSecondary} strokeWidth={2.4} />
        </View>
        <Text style={styles.subtitle}>What's new around you</Text>
      </TouchableOpacity>
      <HeaderAction
        icon={Bell}
        label={unread > 0 ? pluralize(unread, 'alert') : undefined}
        tone={unread > 0 ? 'primary' : 'neutral'}
        onPress={() => nav.navigate('Notifications')}
        accessibilityLabel={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
      />
      <InboxButton />
      <ProfileButton />
    </View>
  );
};

// Tappable "Share something…" box that opens the post form, with shortcuts
// for the kinds of post people make most.
const Composer = () => {
  const nav = useNav();
  const me = profileRepository.me(useAppState());
  return (
    <View style={styles.composer}>
      <View style={layout.row}>
        <Avatar name={me?.displayName || 'You'} uri={me?.avatarUri} size={38} />
        <TouchableOpacity
          style={styles.composerInput}
          onPress={() => nav.navigate('PostForm')}
          accessibilityRole="button"
          accessibilityLabel="New post"
        >
          <Text style={styles.composerPlaceholder} numberOfLines={1}>
            Share something with your neighbours…
          </Text>
        </TouchableOpacity>
      </View>
      <View style={styles.composerActions}>
        {[
          { type: 'announcement', label: 'Alert' },
          { type: 'question', label: 'Question' },
          { type: 'poll', label: 'Poll' },
          { type: 'image', label: 'Photo' },
        ].map((item) => {
          const Icon = iconFor('post', item.type);
          return (
            <TouchableOpacity
              key={item.type}
              style={styles.composerAction}
              onPress={() => nav.navigate('PostForm', { type: item.type })}
              accessibilityRole="button"
              accessibilityLabel={`New ${item.label.toLowerCase()}`}
            >
              <Icon size={14} color={colors.primaryText} strokeWidth={2.4} />
              <Text style={styles.composerActionText}>{item.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

export const FeedScreen = ({ route }) => {
  const nav = useNav();
  const state = useAppState();
  const [filter, setFilter] = useState(route.filter || 'all');
  const types = FEED_FILTERS.find((f) => f.id === filter)?.types || null;
  const posts = communityRepository.feed(state, { types });
  const paged = usePaged(posts, 6);
  // Reloads when the area changes: the Feed is that area and 15 km around it.
  const remote = useRemote(() => communityRepository.load({ types }), [filter, state.selectedLocalityId], {
    cached: posts.length > 0,
  });

  return (
    <Screen header={<FeedHeader />}>
      <ChipRow items={FILTER_CHIPS} selectedId={filter} onSelect={(id) => setFilter(id || 'all')} style={styles.chips} />
      <View style={layout.block}>
        <Composer />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[layout.hScroll, styles.links]}>
        <HeaderAction label="Search" icon={Search} tone="neutral" onPress={() => nav.navigate('Search')} />
        <HeaderAction label="Groups" icon={UsersRound} tone="neutral" onPress={() => nav.navigate('Groups')} />
        <HeaderAction label="Saved" icon={Bookmark} tone="neutral" onPress={() => nav.navigate('Saved')} />
      </ScrollView>

      <Loadable remote={remote}>
        {posts.length === 0 ? (
          <EmptyState
            icon={MessagesSquare}
            title={filter === 'all' ? 'Your feed is quiet' : 'Nothing here yet'}
            message="Post an update or ask a question to get things started."
            actionLabel="New post"
            onAction={() => nav.navigate('PostForm', { type: types?.[0] })}
          />
        ) : (
          <>
            <View style={[layout.list, styles.feed]}>
              {paged.visible.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </View>
            <LoadMore hasMore={paged.hasMore} remaining={paged.remaining} onPress={paged.loadMore} />
          </>
        )}
      </Loadable>
    </Screen>
  );
};

const styles = createStyles(() => ({
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    backgroundColor: colors.background,
  },
  title: { ...type.display, flexShrink: 1 },
  subtitle: { ...type.body, fontSize: 13, lineHeight: 18, marginTop: 2 },
  chips: { paddingTop: spacing.sm },
  composer: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  composerInput: {
    flex: 1,
    minHeight: 42,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
  },
  composerPlaceholder: { fontSize: 14, color: colors.textMuted },
  composerActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  composerAction: {
    flex: 1,
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderRadius: radius.sm,
    backgroundColor: colors.primaryTint,
  },
  composerActionText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    color: colors.primaryText,
  },
  links: { paddingTop: spacing.md, gap: spacing.sm },
  feed: { marginTop: spacing.md },
}));
