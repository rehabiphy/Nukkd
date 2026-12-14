import React, { useState } from 'react';
import { Text, View } from 'react-native';
import {
  Ban,
  Bookmark,
  CalendarDays,
  Clock,
  EllipsisVertical,
  EyeOff,
  Flag,
  Lock,
  MapPin,
  MessageCircle,
  Newspaper,
  Pencil,
  Store,
  Tag,
  UserCheck,
  UserPlus,
  UserX,
} from 'lucide-react-native';
import {
  ActionMenu,
  AppHeader,
  Avatar,
  BlockUserDialog,
  ButtonRow,
  Card,
  CardGrid,
  ConfirmDialog,
  DemoNotice,
  EmptyState,
  EventCard,
  IconButton,
  ListingCard,
  NotFoundGate,
  PostCard,
  PrimaryButton,
  RatingStars,
  ReportDialog,
  Screen,
  SecondaryButton,
  SectionHeading,
  ShopCard,
  StatusPill,
  useAction,
  useRemote,
} from '../../core/components';
import { iconFor } from '../../core/modules';
import { useNav } from '../../core/navigation/NavigationContext';
import { colors, layout, radius, spacing, type, createStyles } from '../../core/theme';
import { formatDate, pluralize } from '../../core/utils/format';
import { labelFor } from '../../data/catalog';
import {
  activitiesRepository,
  communityRepository,
  connectionsRepository,
  inboxRepository,
  listingsRepository,
  moderationRepository,
  profileRepository,
  savedRepository,
  shopsRepository,
} from '../../data/repositories';
import { useAppState } from '../../data/store';
import { badgeIcon } from '../referrals/ReferralScreens';

// Everything shown here is what the person chose to make public: display
// name, avatar, bio, interests and a general locality. No phone number, email
// or precise location is ever rendered.
export const PublicProfileScreen = ({ route }) => {
  const nav = useNav();
  const state = useAppState();
  const { run, pending } = useAction();
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);

  const userId = route.userId || state.currentUserId;
  const user = profileRepository.getUser(state, userId);

  // The person first; what they sell, host and post comes in alongside.
  const remote = useRemote(
    async () => {
      await profileRepository.loadUser(userId);
      await Promise.allSettled([
        listingsRepository.load({ sellerId: userId }),
        shopsRepository.load({ ownerId: userId }),
        activitiesRepository.load({ organiserId: userId }),
        communityRepository.load({ authorId: userId }),
      ]);
    },
    [userId],
    { cached: !!user },
  );

  if (!user) {
    return (
      <Screen header={<AppHeader title="Profile" />}>
        <NotFoundGate remote={remote}>
          <EmptyState icon={UserX} title="This profile is not available" />
        </NotFoundGate>
      </Screen>
    );
  }

  const isMe = profileRepository.isMe(state, userId);
  const firstName = user.displayName.split(' ')[0];

  if (moderationRepository.isBlocked(state, userId)) {
    return (
      <Screen header={<AppHeader title="Profile" />}>
        <EmptyState
          icon={Ban}
          title={`You blocked ${user.displayName}`}
          message="Their profile and content are hidden from you, and they cannot message you."
          actionLabel={pending ? 'Unblocking...' : 'Unblock'}
          onAction={() => {
            if (!pending) {
              run(() => moderationRepository.unblockUser(userId), {
                success: `${user.displayName} is unblocked`,
                onSuccess: () => remote.retry(),
              });
            }
          }}
        />
      </Screen>
    );
  }

  const status = connectionsRepository.statusWith(state, userId);
  const shared = connectionsRepository.sharedInterests(state, userId);
  const reputation = profileRepository.reputation(state, userId);
  const listings = listingsRepository.bySeller(state, userId).slice(0, 4);
  const shop = state.shops.find((s) => s.ownerId === userId) || null;
  const hosting = activitiesRepository.query(state, { organiserId: userId }).slice(0, 3);
  const posts = communityRepository.feed(state, { authorId: userId }).slice(0, 2);
  const saved = savedRepository.isSaved(state, 'profile', userId);
  const hiddenFromFeed = connectionsRepository.isHidden(state, userId);

  const message = () =>
    run(() => inboxRepository.startConversation(userId), {
      error: 'Could not open the chat.',
      onSuccess: (conversationId) => nav.navigate('Conversation', { conversationId }),
    });

  const connect = () => run(() => connectionsRepository.sendRequest(userId), { success: `Request sent to ${firstName}` });

  let connectionAction = null;
  if (!isMe) {
    if (status === 'none') {
      connectionAction =
        user.connectionPreference === 'closed' ? (
          <SecondaryButton label="Not accepting requests" icon={Lock} disabled style={layout.flex} />
        ) : (
          <PrimaryButton label="Connect" icon={UserPlus} onPress={connect} loading={pending} style={layout.flex} />
        );
    } else if (status === 'outgoing') {
      connectionAction = (
        <SecondaryButton
          label="Cancel request"
          icon={Clock}
          style={layout.flex}
          loading={pending}
          onPress={() => run(() => connectionsRepository.cancelRequest(userId), { success: 'Request cancelled' })}
        />
      );
    } else if (status === 'incoming') {
      connectionAction = (
        <PrimaryButton
          label="Accept request"
          icon={UserCheck}
          style={layout.flex}
          loading={pending}
          onPress={() => run(() => connectionsRepository.accept(userId), { success: `You are now connected with ${firstName}` })}
        />
      );
    } else {
      connectionAction = <SecondaryButton label="Connected" icon={UserCheck} onPress={() => setRemoveOpen(true)} style={layout.flex} />;
    }
  }

  const footer = isMe ? (
    <PrimaryButton label="Edit profile" icon={Pencil} onPress={() => nav.navigate('EditProfile')} />
  ) : (
    <ButtonRow>
      {connectionAction}
      <SecondaryButton label="Message" icon={MessageCircle} onPress={message} style={layout.flex} />
    </ButtonRow>
  );

  const menuActions = [
    {
      label: saved ? 'Remove from Saved' : 'Save profile',
      icon: Bookmark,
      onPress: () =>
        run(() => savedRepository.toggle('profile', userId), { success: (nowSaved) => (nowSaved ? 'Saved' : 'Removed from Saved') }),
    },
    {
      label: hiddenFromFeed ? 'Show in Meet again' : 'Hide from my suggestions',
      icon: EyeOff,
      onPress: () =>
        hiddenFromFeed
          ? run(() => connectionsRepository.unhideProfile(userId), { success: `${firstName} can appear in your suggestions again` })
          : run(() => connectionsRepository.hideProfile(userId), { success: `${firstName} is hidden from your suggestions` }),
    },
    { label: `Block ${firstName}`, icon: Ban, destructive: true, onPress: () => setBlockOpen(true) },
    { label: 'Report profile', icon: Flag, destructive: true, onPress: () => setReportOpen(true) },
  ];

  return (
    <Screen
      header={
        <AppHeader
          title={isMe ? 'How others see you' : user.displayName}
          right={isMe ? null : <IconButton icon={EllipsisVertical} label="More options" size={20} filled onPress={() => setMenuOpen(true)} />}
        />
      }
      footer={footer}
    >
      {isMe ? <DemoNotice tone="success" style={styles.block} text="This is what other people see. Your phone number, email and address are never shown." /> : null}

      <View style={styles.hero}>
        <View style={styles.cover} />
        <View style={styles.avatarWrap}>
          <Avatar name={user.displayName} uri={user.avatarUri} size={92} />
        </View>
        <Text style={[type.h1, styles.center]}>{user.displayName}</Text>
        <View style={layout.row}>
          <MapPin size={14} color={colors.textMuted} />
          <Text style={type.body}>
            {user.showLocality ? profileRepository.localityName(state, user.localityId) : 'Locality not shared'}
          </Text>
        </View>
        <View style={layout.wrap}>
          <RatingStars rating={reputation.average} count={reputation.count} />
          <Text style={type.caption}>· Member since {formatDate(user.joinedAt)} {new Date(user.joinedAt).getFullYear()}</Text>
        </View>
        {user.referralBadge ? (
          <StatusPill label={user.referralBadge.name} icon={badgeIcon(user.referralBadge.id)} tone="success" style={styles.centerSelf} />
        ) : null}
        {status === 'incoming' ? <StatusPill label={`${firstName} wants to connect`} icon={UserPlus} tone="primary" style={styles.centerSelf} /> : null}
        {status === 'outgoing' ? <StatusPill label="Request sent" icon={Clock} tone="warning" style={styles.centerSelf} /> : null}
        {status === 'connected' ? <StatusPill label="Connected" icon={UserCheck} tone="success" style={styles.centerSelf} /> : null}
      </View>

      {user.bio ? (
        <Card style={styles.block}>
          <Text style={type.h3}>About</Text>
          <Text style={[type.body, styles.gap]}>{user.bio}</Text>
          {user.publicDetails ? <Text style={[type.body, styles.gap]}>{user.publicDetails}</Text> : null}
        </Card>
      ) : null}

      <Card style={styles.block}>
        <Text style={type.h3}>Interests</Text>
        {!isMe && shared.length > 0 ? <Text style={type.caption}>You share {pluralize(shared.length, 'interest')}</Text> : null}
        <View style={[layout.wrap, styles.gap]}>
          {user.interests.length === 0 ? <Text style={type.body}>No interests added yet.</Text> : null}
          {user.interests.map((id) => (
            <StatusPill
              key={id}
              label={labelFor('interest', id)}
              icon={iconFor('interest', id)}
              tone={!isMe && shared.includes(id) ? 'primary' : 'neutral'}
            />
          ))}
        </View>
      </Card>

      {shop ? (
        <>
          <SectionHeading title="Shop" icon={Store} />
          <View style={layout.px}>
            <ShopCard shop={shop} />
          </View>
        </>
      ) : null}

      {listings.length > 0 ? (
        <>
          <SectionHeading title="Listings" icon={Tag} />
          <CardGrid items={listings} renderItem={(listing) => <ListingCard listing={listing} />} />
        </>
      ) : null}

      {hosting.length > 0 ? (
        <>
          <SectionHeading title="Hosting" icon={CalendarDays} />
          <View style={layout.list}>
            {hosting.map((activity) => (
              <EventCard key={activity.id} activity={activity} />
            ))}
          </View>
        </>
      ) : null}

      {posts.length > 0 ? (
        <>
          <SectionHeading title="Recent posts" icon={Newspaper} />
          <View style={layout.list}>
            {posts.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </View>
        </>
      ) : null}

      <ActionMenu visible={menuOpen} onClose={() => setMenuOpen(false)} actions={menuActions} />
      <ReportDialog visible={reportOpen} targetType="user" targetId={userId} onClose={() => setReportOpen(false)} />
      <BlockUserDialog visible={blockOpen} user={user} onClose={() => setBlockOpen(false)} />
      <ConfirmDialog
        visible={removeOpen}
        title={`Remove ${firstName} from your connections?`}
        message="You can send a new request later."
        confirmLabel="Remove"
        destructive
        onCancel={() => setRemoveOpen(false)}
        busy={pending}
        onConfirm={() =>
          run(() => connectionsRepository.removeConnection(userId), {
            success: 'Connection removed',
            onSuccess: () => setRemoveOpen(false),
          })
        }
      />
    </Screen>
  );
};

const styles = createStyles(() => ({
  hero: {
    alignItems: 'center',
    gap: spacing.xs,
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cover: { alignSelf: 'stretch', height: 84, marginHorizontal: -spacing.lg, backgroundColor: colors.primaryTint },
  avatarWrap: { marginTop: -46, padding: 4, borderRadius: 50, backgroundColor: colors.surface },
  center: { textAlign: 'center', marginTop: spacing.xs },
  centerSelf: { alignSelf: 'center', marginTop: spacing.xs },
  block: { marginHorizontal: spacing.lg, marginTop: spacing.lg },
  gap: { marginTop: spacing.sm },
}));
