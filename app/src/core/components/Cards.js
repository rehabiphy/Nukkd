import React from 'react';
import { Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { BadgeCheck, ChevronRight, Heart, MessageSquare, Share2, Star } from 'lucide-react-native';
import { labelFor } from '../../data/catalog';
import {
  activitiesRepository,
  communityRepository,
  connectionsRepository,
  profileRepository,
  shopsRepository,
} from '../../data/repositories';
import { useAppState } from '../../data/store';
import { iconFor } from '../modules';
import { useNav } from '../navigation/NavigationContext';
import { colors, radius, spacing, type, createStyles } from '../theme';
import { formatPrice, formatWhen, pluralize, timeAgo } from '../utils/format';
import { PrimaryButton, SecondaryButton } from './Buttons';
import { SaveButton } from './Controls';
import { useAction } from '../hooks';
import { ProgressBar, StatusPill } from './Layout';
import { AppImage, Avatar, AvatarStack } from './Media';

const cardBase = () => ({
  backgroundColor: colors.surface,
  borderRadius: radius.xl,
  borderWidth: 1,
  borderColor: colors.border,
});

// ---- Listing card ----------------------------------------------------------

const LISTING_STATUS_TONE = { reserved: 'warning', sold: 'neutral', draft: 'neutral' };

export const ListingCard = ({ listing, layout = 'grid', onPress, trailing }) => {
  const nav = useNav();
  const state = useAppState();
  const open = onPress || (() => nav.navigate('ListingDetails', { listingId: listing.id }));
  const locality = profileRepository.localityName(state, listing.localityId);
  const Icon = iconFor('listing', listing.category);
  const statusPill =
    listing.status !== 'active' ? <StatusPill label={listing.status} tone={LISTING_STATUS_TONE[listing.status]} /> : null;
  const label = `${listing.title}, ${formatPrice(listing.price)}, ${locality}`;

  if (layout === 'row') {
    return (
      <TouchableOpacity style={styles.rowCard} onPress={open} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={label}>
        <AppImage uri={listing.images[0]} icon={Icon} style={styles.rowThumb} />
        <View style={styles.rowBody}>
          <Text style={type.bodyStrong} numberOfLines={2}>
            {listing.title}
          </Text>
          <Text style={styles.price}>{formatPrice(listing.price)}</Text>
          <Text style={type.caption} numberOfLines={1}>
            {locality} · {timeAgo(listing.createdAt)}
          </Text>
          {statusPill}
        </View>
        {trailing || <SaveButton kind="listing" targetId={listing.id} />}
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      style={[styles.gridCard, layout === 'tile' && styles.listingTile]}
      onPress={open}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <View>
        <AppImage uri={listing.images[0]} icon={Icon} style={styles.gridImage} />
        <SaveButton kind="listing" targetId={listing.id} floating />
        {statusPill ? <View style={styles.gridStatus}>{statusPill}</View> : null}
      </View>
      <View style={styles.gridBody}>
        <Text style={type.bodyStrong} numberOfLines={1}>
          {listing.title}
        </Text>
        <Text style={styles.price}>{formatPrice(listing.price)}</Text>
        <Text style={type.caption} numberOfLines={1}>
          {locality} · {timeAgo(listing.createdAt)}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

// ---- Shop cards ------------------------------------------------------------

// "★ 4.6" with an OPEN / CLOSED tag, as on the shop list.
export const ShopMeta = ({ shop }) => {
  const state = useAppState();
  const rating = shopsRepository.rating(state, shop.id);
  const openNow = shopsRepository.isOpenNow(shop);
  return (
    <View style={styles.metaRow}>
      <Star size={13} color={colors.star} fill={rating.count ? colors.star : 'none'} />
      <Text style={styles.ratingText}>{rating.count ? rating.average.toFixed(1) : 'New'}</Text>
      <StatusPill label={openNow ? 'Open' : 'Closed'} tone={openNow ? 'success' : 'neutral'} />
    </View>
  );
};

export const ShopCard = ({ shop, layout = 'row', onPress }) => {
  const nav = useNav();
  const state = useAppState();
  const open = onPress || (() => nav.navigate('ShopDetails', { shopId: shop.id }));
  const openNow = shopsRepository.isOpenNow(shop);
  const Icon = iconFor('shop', shop.category);
  const label = `${shop.name}, ${labelFor('shopCategory', shop.category)}, ${openNow ? 'open now' : 'closed'}`;

  const name = (
    <View style={styles.nameRow}>
      <Text style={[type.h3, styles.shrink]} numberOfLines={1}>
        {shop.name}
      </Text>
      {shop.verification === 'verified' ? <BadgeCheck size={15} color={colors.info} /> : null}
    </View>
  );

  if (layout === 'tile') {
    return (
      <TouchableOpacity style={styles.shopTile} onPress={open} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={label}>
        <AppImage uri={shop.coverUri} icon={Icon} style={styles.shopTileImage} />
        <View style={styles.gridBody}>
          {name}
          <Text style={type.caption} numberOfLines={1}>
            {labelFor('shopCategory', shop.category)}
          </Text>
          <ShopMeta shop={shop} />
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity style={styles.rowCard} onPress={open} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={label}>
      <AppImage uri={shop.coverUri} icon={Icon} style={styles.shopThumb} />
      <View style={styles.rowBody}>
        {name}
        <Text style={type.caption} numberOfLines={1}>
          {labelFor('shopCategory', shop.category)} · {profileRepository.localityName(state, shop.localityId)}
        </Text>
        <ShopMeta shop={shop} />
      </View>
      <SaveButton kind="shop" targetId={shop.id} />
    </TouchableOpacity>
  );
};

export const ShopProductCard = ({ product, onPress }) => {
  const nav = useNav();
  const open = onPress || (() => nav.navigate('ShopProductDetails', { productId: product.id }));
  return (
    <TouchableOpacity
      style={styles.gridCard}
      onPress={open}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={`${product.name}, ${formatPrice(product.price)} ${product.unit}${product.inStock ? '' : ', out of stock'}`}
    >
      <AppImage uri={product.imageUri} icon={iconFor('shop', 'other')} style={styles.productImage} />
      <View style={styles.gridBody}>
        <Text style={type.bodyStrong} numberOfLines={2}>
          {product.name}
        </Text>
        <Text style={styles.price}>
          {formatPrice(product.price)} <Text style={type.caption}>{product.unit}</Text>
        </Text>
        {product.inStock ? null : <StatusPill label="Out of stock" tone="neutral" />}
      </View>
    </TouchableOpacity>
  );
};

// ---- Game and event cards --------------------------------------------------

const useActivityInfo = (activity) => {
  const state = useAppState();
  const goingCount = activitiesRepository.goingCount(state, activity.id);
  return {
    state,
    goingCount,
    full: activitiesRepository.isFull(state, activity),
    going: activitiesRepository.isGoing(state, activity.id),
    hosting: activitiesRepository.isOrganiser(state, activity),
    spots: activitiesRepository.spotsLeft(state, activity),
    cancelled: activity.visibility === 'cancelled',
    past: activity.endAt < Date.now(),
    organiser: profileRepository.getUser(state, activity.organiserId),
  };
};

const statusTag = (info) => {
  if (info.cancelled) {
    return { label: 'Cancelled', tone: 'danger' };
  }
  if (info.past) {
    return { label: 'Past', tone: 'neutral' };
  }
  if (info.hosting) {
    return { label: 'Hosting', tone: 'primary' };
  }
  if (info.going) {
    return { label: 'Going', tone: 'success' };
  }
  if (info.full) {
    return { label: 'Full', tone: 'danger' };
  }
  return null;
};

// Join straight from a game card. Paid events go to the details screen,
// which explains how to pay the organiser.
const JoinButton = ({ activity, info, onOpen }) => {
  const { run, pending } = useAction();
  if (info.hosting || info.going) {
    return <SecondaryButton size="sm" label={info.hosting ? 'Manage' : 'Joined'} onPress={onOpen} />;
  }
  if (info.full || info.cancelled || info.past) {
    return <SecondaryButton size="sm" label="View" onPress={onOpen} />;
  }
  return (
    <PrimaryButton
      size="sm"
      label="Join"
      loading={pending}
      accessibilityLabel={`Join ${activity.title}`}
      onPress={() => {
        if (activity.fee > 0) {
          onOpen();
          return;
        }
        run(() => activitiesRepository.rsvp(activity.id), { success: "You're in! See you there." });
      }}
    />
  );
};

// layout:
// - "game": Play list. Photo with title, spots tag, date, progress, host, Join.
// - "feature": Events list. Big photo, FREE/PAID tag, date, venue, who's going.
// - "tile": a narrower feature card for horizontal strips.
// - "row": compact row for My games and search results.
export const EventCard = ({ activity, layout = 'row', onPress }) => {
  const nav = useNav();
  const info = useActivityInfo(activity);
  const open = onPress || (() => nav.navigate('ActivityDetails', { activityId: activity.id }));
  const Icon = iconFor('activity', activity.category);
  const when = formatWhen(activity.startAt);
  const label = `${activity.title}, ${when}, ${activity.venue}`;
  const tag = statusTag(info);

  if (layout === 'game') {
    const spotsLabel = info.full ? 'Full' : `${pluralize(info.spots, 'spot')} left`;
    return (
      <View style={styles.gameCard}>
        <TouchableOpacity onPress={open} activeOpacity={0.9} accessibilityRole="button" accessibilityLabel={label}>
          <View>
            <AppImage uri={activity.coverUri} icon={Icon} style={styles.gameImage} />
            <View style={styles.imageScrim} />
            <View style={styles.imageTagRight}>
              <StatusPill label={tag && !info.full ? tag.label : spotsLabel} tone={tag && !info.full ? tag.tone : info.full ? 'danger' : 'light'} />
            </View>
            <Text style={styles.imageTitle} numberOfLines={2}>
              {activity.title}
            </Text>
          </View>
          <View style={styles.gameBody}>
            <Text style={styles.when}>{when}</Text>
            <Text style={type.caption} numberOfLines={1}>
              {activity.venue}
            </Text>
            <ProgressBar value={info.goingCount} max={activity.capacity} style={styles.progress} />
            <Text style={type.caption}>
              {info.goingCount} of {activity.capacity} players joined
            </Text>
          </View>
        </TouchableOpacity>
        <View style={styles.gameFooter}>
          <Avatar name={info.organiser?.displayName || 'Host'} uri={info.organiser?.avatarUri} size={28} />
          <Text style={[type.caption, styles.flex]} numberOfLines={1}>
            Hosted by <Text style={styles.strong}>{info.hosting ? 'you' : info.organiser?.displayName || 'a neighbour'}</Text>
          </Text>
          <JoinButton activity={activity} info={info} onOpen={open} />
        </View>
      </View>
    );
  }

  if (layout === 'feature' || layout === 'tile') {
    const attendees = activitiesRepository
      .participants(info.state, activity.id)
      .map((id) => info.state.users.find((u) => u.id === id))
      .filter(Boolean);
    return (
      <TouchableOpacity
        style={[styles.featureCard, layout === 'tile' && styles.featureTile]}
        onPress={open}
        activeOpacity={0.88}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <View>
          <AppImage uri={activity.coverUri} icon={Icon} style={layout === 'tile' ? styles.tileImage : styles.featureImage} />
          <View style={styles.imageTagLeft}>
            <StatusPill label={activity.fee > 0 ? 'Paid' : 'Free'} tone={activity.fee > 0 ? 'solid' : 'success'} />
          </View>
          {tag ? (
            <View style={styles.imageTagRight}>
              <StatusPill label={tag.label} tone="light" />
            </View>
          ) : null}
        </View>
        <View style={styles.featureBody}>
          <Text style={type.h2} numberOfLines={2}>
            {activity.title}
          </Text>
          <Text style={styles.when}>
            {when}
            {activity.fee > 0 ? ` · ${formatPrice(activity.fee)}` : ''}
          </Text>
          <Text style={type.caption} numberOfLines={1}>
            {activity.venue}
          </Text>
          <View style={styles.goingRow}>
            {attendees.length ? <AvatarStack users={attendees} max={3} size={24} /> : null}
            <Text style={type.caption}>{info.goingCount ? `${info.goingCount} going` : 'Be the first to go'}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity style={styles.rowCard} onPress={open} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={label}>
      <AppImage uri={activity.coverUri} icon={Icon} style={styles.eventThumb} />
      <View style={styles.rowBody}>
        <Text style={type.bodyStrong} numberOfLines={2}>
          {activity.title}
        </Text>
        <Text style={styles.whenSmall}>{when}</Text>
        <Text style={type.caption} numberOfLines={1}>
          {activity.venue}
        </Text>
        <View style={styles.metaRow}>
          {tag ? <StatusPill label={tag.label} tone={tag.tone} /> : null}
          <StatusPill label={activity.fee > 0 ? formatPrice(activity.fee) : 'Free'} tone={activity.fee > 0 ? 'primary' : 'success'} />
          {!tag && !info.full ? <StatusPill label={`${pluralize(info.spots, 'spot')} left`} tone="neutral" /> : null}
        </View>
      </View>
    </TouchableOpacity>
  );
};

// ---- Feed post card --------------------------------------------------------

// Only these types carry a tag; plain updates and photos do not.
const POST_TAGS = {
  announcement: { label: 'Alert', tone: 'danger' },
  question: { label: 'Question', tone: 'info' },
  poll: { label: 'Poll', tone: 'primary' },
  recommendation: { label: 'Tip', tone: 'success' },
};

export const PostCard = ({ post, onPress, full }) => {
  const nav = useNav();
  const state = useAppState();
  const author = profileRepository.getUser(state, post.authorId);
  const isMe = profileRepository.isMe(state, post.authorId);
  const group = post.groupId ? communityRepository.getGroup(state, post.groupId) : null;
  const liked = communityRepository.isLiked(state, post.id);
  const likes = communityRepository.likeCount(state, post);
  const comments = communityRepository.commentCount(state, post.id);
  const open = onPress || (() => nav.navigate('PostDetails', { postId: post.id }));
  const where = group ? group.name : profileRepository.localityName(state, post.localityId);
  const authorName = isMe ? 'You' : author?.displayName || 'Member';
  const tag = POST_TAGS[post.type];
  // The like shows at once; a refusal undoes it and explains in a toast.
  const { run } = useAction();

  return (
    <View style={styles.post}>
      <View style={styles.postHeader}>
        <Avatar
          name={author?.displayName || 'Member'}
          uri={author?.avatarUri}
          size={40}
          onPress={() => nav.navigate('PublicProfile', { userId: post.authorId })}
        />
        <View style={styles.flex}>
          <Text style={type.bodyStrong} numberOfLines={1}>
            {authorName}
          </Text>
          <Text style={type.caption} numberOfLines={1}>
            {timeAgo(post.createdAt)} · {where}
            {post.editedAt ? ' · Edited' : ''}
          </Text>
        </View>
        {tag ? <StatusPill label={tag.label} tone={tag.tone} /> : null}
      </View>

      <TouchableOpacity
        onPress={open}
        disabled={full}
        activeOpacity={0.85}
        accessibilityRole={full ? 'text' : 'button'}
        accessibilityLabel={`${labelFor('postType', post.type)} by ${authorName}: ${post.text}`}
      >
        <Text style={styles.postText} numberOfLines={full ? undefined : 4}>
          {post.text}
        </Text>
        {post.imageUri ? <AppImage uri={post.imageUri} style={styles.postImage} label="Photo attached to this post" /> : null}
        {post.type === 'poll' && !full ? (
          <Text style={styles.pollHint}>
            {pluralize(communityRepository.pollResults(state, post).total, 'vote')} · Tap to vote
          </Text>
        ) : null}
      </TouchableOpacity>

      {post.moderationStatus === 'under_review' ? <StatusPill label="Under review" tone="warning" style={styles.postPill} /> : null}

      <View style={styles.postActions}>
        <TouchableOpacity
          style={styles.postAction}
          onPress={() => run(() => communityRepository.toggleLike(post.id))}
          accessibilityRole="button"
          accessibilityState={{ selected: liked }}
          accessibilityLabel={liked ? `Unlike. ${likes} likes` : `Like. ${likes} likes`}
        >
          <Heart size={17} color={liked ? colors.primary : colors.textSecondary} fill={liked ? colors.primary : 'none'} />
          <Text style={[styles.postActionText, liked && { color: colors.primaryText }]}>
            {likes} {likes === 1 ? 'Like' : 'Likes'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.postAction}
          onPress={open}
          disabled={full}
          accessibilityRole="button"
          accessibilityLabel={pluralize(comments, 'comment')}
        >
          <MessageSquare size={17} color={colors.textSecondary} />
          <Text style={styles.postActionText}>
            {comments} {comments === 1 ? 'Comment' : 'Comments'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.postAction}
          onPress={() => Share.share({ message: `${authorName} on Nukkd: ${post.text}` }).catch(() => {})}
          accessibilityRole="button"
          accessibilityLabel="Share post"
        >
          <Share2 size={16} color={colors.textSecondary} />
          <Text style={styles.postActionText}>Share</Text>
        </TouchableOpacity>
        <View style={styles.flex} />
        <SaveButton kind="post" targetId={post.id} size={18} />
      </View>
    </View>
  );
};

// ---- People ----------------------------------------------------------------

const CONNECTION_PILLS = {
  connected: { label: 'Friends', tone: 'success' },
  outgoing: { label: 'Requested', tone: 'warning' },
  incoming: { label: 'Wants to connect', tone: 'primary' },
};

export const LocalProfileCard = ({ user, onPress, trailing }) => {
  const nav = useNav();
  const state = useAppState();
  const open = onPress || (() => nav.navigate('PublicProfile', { userId: user.id }));
  const shared = connectionsRepository.sharedInterests(state, user.id);
  const pill = CONNECTION_PILLS[connectionsRepository.statusWith(state, user.id)];
  const locality = user.showLocality ? profileRepository.localityName(state, user.localityId) : 'Locality hidden';
  const interests = shared.length > 0 ? shared : user.interests.slice(0, 3);

  return (
    <TouchableOpacity
      style={styles.rowCard}
      onPress={open}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={`${user.displayName}, ${locality}, ${pluralize(shared.length, 'shared interest')}`}
    >
      <Avatar name={user.displayName} uri={user.avatarUri} size={52} />
      <View style={styles.rowBody}>
        <View style={styles.nameRow}>
          <Text style={[type.h3, styles.shrink]} numberOfLines={1}>
            {user.displayName}
          </Text>
          {pill ? <StatusPill label={pill.label} tone={pill.tone} /> : null}
        </View>
        <Text style={type.caption}>{locality}</Text>
        <View style={styles.metaRow}>
          {interests.slice(0, 3).map((id) => (
            <View key={id} style={styles.interestChip}>
              <Text style={styles.interestText}>{labelFor('interest', id)}</Text>
            </View>
          ))}
        </View>
      </View>
      {trailing || <ChevronRight size={18} color={colors.textMuted} />}
    </TouchableOpacity>
  );
};

export const GroupCard = ({ group, onPress }) => {
  const nav = useNav();
  const state = useAppState();
  const open = onPress || (() => nav.navigate('GroupDetails', { groupId: group.id }));
  const members = communityRepository.memberCount(state, group.id);
  const joined = communityRepository.isMember(state, group.id);
  const Icon = iconFor('interest', group.interestId);
  return (
    <TouchableOpacity
      style={styles.rowCard}
      onPress={open}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={`${group.name}, ${pluralize(members, 'member')}${joined ? ', joined' : ''}`}
    >
      <AppImage uri={group.coverUri} icon={Icon} style={styles.groupThumb} />
      <View style={styles.rowBody}>
        <Text style={type.h3} numberOfLines={1}>
          {group.name}
        </Text>
        <Text style={type.caption} numberOfLines={2}>
          {group.description}
        </Text>
        <View style={styles.metaRow}>
          <Text style={styles.membersText}>{pluralize(members, 'member')}</Text>
          {joined ? <StatusPill label="Joined" tone="success" /> : null}
        </View>
      </View>
      <ChevronRight size={18} color={colors.textMuted} />
    </TouchableOpacity>
  );
};

// Compact person row for member, participant and seller lists.
export const UserRow = ({ userId, caption, trailing, onPress, last = true }) => {
  const nav = useNav();
  const state = useAppState();
  const user = profileRepository.getUser(state, userId);
  if (!user) {
    return null;
  }
  const isMe = profileRepository.isMe(state, userId);
  return (
    <TouchableOpacity
      style={[styles.userRow, !last && styles.userRowBorder]}
      onPress={onPress || (() => nav.navigate('PublicProfile', { userId }))}
      accessibilityRole="button"
      accessibilityLabel={`Open profile of ${user.displayName}`}
    >
      <Avatar name={user.displayName} uri={user.avatarUri} size={42} />
      <View style={styles.flex}>
        <Text style={type.bodyStrong} numberOfLines={1}>
          {isMe ? `${user.displayName} (you)` : user.displayName}
        </Text>
        <Text style={type.caption} numberOfLines={1}>
          {caption || (user.showLocality ? profileRepository.localityName(state, user.localityId) : 'Locality hidden')}
        </Text>
      </View>
      {trailing || <ChevronRight size={18} color={colors.textMuted} />}
    </TouchableOpacity>
  );
};

const styles = createStyles(() => ({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  strong: { fontWeight: '700', color: colors.text },
  rowCard: { ...cardBase(), flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  rowThumb: { width: 76, height: 76, borderRadius: radius.md },
  shopThumb: { width: 64, height: 64, borderRadius: radius.md },
  eventThumb: { width: 72, height: 72, borderRadius: radius.md },
  groupThumb: { width: 60, height: 60, borderRadius: radius.md },
  rowBody: { flex: 1, gap: 3 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ratingText: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: colors.text, marginRight: 4 },
  price: { fontSize: 15, lineHeight: 20, fontWeight: '800', color: colors.primaryText },
  gridCard: { ...cardBase(), flex: 1, overflow: 'hidden' },
  listingTile: { flex: 0, width: 160 },
  gridImage: { height: 140, borderRadius: 0 },
  productImage: { height: 120, borderRadius: 0 },
  gridBody: { padding: spacing.md, paddingTop: spacing.sm + 2, gap: 2 },
  gridStatus: { position: 'absolute', left: spacing.sm, top: spacing.sm },
  shopTile: { ...cardBase(), width: 220, overflow: 'hidden' },
  shopTileImage: { height: 112, borderRadius: 0 },
  gameCard: { ...cardBase(), overflow: 'hidden' },
  gameImage: { height: 150, borderRadius: 0 },
  imageScrim: { ...StyleSheet.absoluteFillObject, top: '45%', backgroundColor: 'rgba(0,0,0,0.32)' },
  imageTitle: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.md,
    fontSize: 19,
    lineHeight: 24,
    fontWeight: '800',
    letterSpacing: -0.3,
    color: colors.white,
  },
  imageTagRight: { position: 'absolute', top: spacing.md, right: spacing.md },
  imageTagLeft: { position: 'absolute', top: spacing.md, left: spacing.md },
  gameBody: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: 3 },
  progress: { marginTop: spacing.sm, marginBottom: 2 },
  gameFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  when: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: colors.primaryText },
  whenSmall: { fontSize: 12, lineHeight: 17, fontWeight: '700', color: colors.primaryText },
  featureCard: { ...cardBase(), overflow: 'hidden' },
  featureTile: { width: 260 },
  featureImage: { height: 170, borderRadius: 0 },
  tileImage: { height: 130, borderRadius: 0 },
  featureBody: { padding: spacing.lg, paddingTop: spacing.md, gap: 3 },
  goingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm },
  post: { ...cardBase(), padding: spacing.lg },
  postHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  postText: { marginTop: spacing.md, color: colors.text, fontSize: 14, lineHeight: 21 },
  postImage: { height: 180, marginTop: spacing.md },
  postPill: { marginTop: spacing.sm },
  pollHint: { marginTop: spacing.sm, fontSize: 13, color: colors.primaryText, fontWeight: '700' },
  postActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    marginTop: spacing.sm,
  },
  postAction: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 5 },
  postActionText: { fontSize: 13, lineHeight: 18, fontWeight: '600', color: colors.textSecondary },
  interestChip: { paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.primaryTint },
  interestText: { fontSize: 11, lineHeight: 15, fontWeight: '700', color: colors.primaryText },
  membersText: { ...type.caption, fontWeight: '600' },
  userRow: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  userRowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderStrong },
}));
