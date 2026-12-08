import React, { useState } from 'react';
import { Dimensions, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { CircleCheck, Clock, ChevronLeft, EllipsisVertical, Flag, HandCoins, Lock, MessageCircle, PackageX, Pencil, Sparkles, Trash2 } from 'lucide-react-native';
import {
  ActionMenu,
  AppHeader,
  AppImage,
  ButtonRow,
  Card,
  ConfirmDialog,
  DemoNotice,
  DetailList,
  EmptyState,
  HeroIconButton,
  NotFoundGate,
  PrimaryButton,
  RatingStars,
  ReportDialog,
  SaveButton,
  Screen,
  SecondaryButton,
  SelectField,
  StatusPill,
  UserRow,
  useAction,
  useRemote,
} from '../../core/components';
import { iconFor } from '../../core/modules';
import { useNav } from '../../core/navigation/NavigationContext';
import { colors, layout, radius, spacing, type, createStyles } from '../../core/theme';
import { formatPrice, timeAgo } from '../../core/utils/format';
import { LISTING_STATUS_LABELS, labelFor } from '../../data/catalog';
import { inboxRepository, listingsRepository, profileRepository } from '../../data/repositories';
import { useAppState } from '../../data/store';

const WIDTH = Dimensions.get('window').width;
const STATUS_OPTIONS = ['active', 'reserved', 'sold'].map((id) => ({ id, label: LISTING_STATUS_LABELS[id] }));

// Shared between the details screen and the create/edit preview step.
// `heroRight` adds buttons on the photo; `onBack` shows the white Back pill.
export const ListingBody = ({ listing, sellerId, heroRight, onBack }) => {
  const state = useAppState();
  const [page, setPage] = useState(0);
  const Icon = iconFor('listing', listing.category);
  const images = listing.images.length > 0 ? listing.images : [null];
  const reputation = profileRepository.reputation(state, sellerId);
  const seller = profileRepository.getUser(state, sellerId);

  return (
    <>
      <View>
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / WIDTH))}
        >
          {images.map((uri, index) => (
            <AppImage key={`${uri}-${index}`} uri={uri} icon={Icon} style={styles.image} label={`Photo ${index + 1} of ${images.length}`} />
          ))}
        </ScrollView>
        <View style={styles.heroTop}>
          {onBack ? (
            <TouchableOpacity onPress={onBack} style={styles.backPill} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go back">
              <ChevronLeft size={16} color="#1E1A17" strokeWidth={2.6} />
              <Text style={styles.backText}>Back</Text>
            </TouchableOpacity>
          ) : (
            <View />
          )}
          <View style={layout.row}>{heroRight}</View>
        </View>
        {images.length > 1 ? (
          <View style={styles.counter}>
            <Text style={styles.counterText}>
              {page + 1}/{images.length}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.body}>
        <View style={layout.wrap}>
          <StatusPill label={labelFor('condition', listing.condition)} icon={Sparkles} tone="neutral" />
          {listing.negotiable ? (
            <StatusPill label="Negotiable" icon={HandCoins} tone="success" />
          ) : (
            <StatusPill label="Fixed price" icon={Lock} tone="neutral" />
          )}
          {listing.status && listing.status !== 'active' ? (
            <StatusPill
              label={LISTING_STATUS_LABELS[listing.status]}
              icon={listing.status === 'reserved' ? Clock : CircleCheck}
              tone={listing.status === 'reserved' ? 'warning' : 'neutral'}
            />
          ) : null}
        </View>
        <Text style={styles.title}>{listing.title}</Text>
        <Text style={styles.price}>{formatPrice(Number(listing.price))}</Text>
        <Text style={[type.body, styles.description]}>{listing.description}</Text>
      </View>

      <DetailList
        style={styles.card}
        rows={[
          { label: 'Category', value: [labelFor('listingCategory', listing.category), listing.subcategory].filter(Boolean).join(' · ') },
          { label: 'Condition', value: labelFor('condition', listing.condition) },
          { label: 'Area', value: profileRepository.localityName(state, listing.localityId) },
          listing.createdAt ? { label: 'Posted', value: timeAgo(listing.createdAt) } : null,
        ]}
      />

      <Text style={styles.sectionLabel}>SELLER</Text>
      <Card style={styles.sellerCard}>
        <UserRow
          userId={sellerId}
          caption={seller?.joinedAt ? `Neighbour since ${new Date(seller.joinedAt).getFullYear()}` : undefined}
          trailing={<RatingStars rating={reputation.average} count={reputation.count} />}
        />
      </Card>
    </>
  );
};

export const ListingDetailsScreen = ({ route }) => {
  const nav = useNav();
  const state = useAppState();
  const { run, pending } = useAction();
  const chat = useAction();
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const listing = listingsRepository.getById(state, route.listingId);
  const remote = useRemote(() => listingsRepository.loadOne(route.listingId), [route.listingId], {
    cached: !!listing,
    enabled: !!route.listingId,
  });
  // The seller's reputation and join date, for the seller card.
  useRemote(() => profileRepository.loadUser(listing.sellerId), [listing?.sellerId], {
    cached: true,
    silent: true,
    enabled: !!listing,
  });

  if (!listing) {
    return (
      <Screen header={<AppHeader title="Listing" />}>
        <NotFoundGate remote={remote}>
          <EmptyState
            icon={PackageX}
            title="This listing is no longer available"
            message="It may have been removed by the seller."
          />
        </NotFoundGate>
      </Screen>
    );
  }

  const mine = profileRepository.isMe(state, listing.sellerId);
  const seller = profileRepository.getUser(state, listing.sellerId);

  const messageSeller = () =>
    chat.run(
      () =>
        inboxRepository.startConversation(listing.sellerId, {
          type: 'listing',
          id: listing.id,
          title: listing.title,
        }),
      { onSuccess: (conversationId) => nav.navigate('Conversation', { conversationId }) },
    );

  const footer = mine ? (
    <ButtonRow>
      <SecondaryButton
        label="Edit"
        icon={Pencil}
        onPress={() => nav.navigate('ListingForm', { listingId: listing.id })}
        style={layout.flex}
      />
      <SecondaryButton label="Delete" icon={Trash2} tone="danger" onPress={() => setDeleteOpen(true)} style={layout.flex} />
    </ButtonRow>
  ) : (
    <ButtonRow>
      <PrimaryButton
        label={listing.status === 'sold' ? 'Sold' : 'Chat with seller'}
        accessibilityLabel={listing.status === 'sold' ? 'Sold' : `Message ${seller?.displayName?.split(' ')[0] || 'seller'}`}
        icon={MessageCircle}
        onPress={messageSeller}
        loading={chat.pending}
        disabled={listing.status === 'sold'}
        style={styles.chat}
      />
      <SaveButton kind="listing" targetId={listing.id} variant="button" style={layout.flex} />
    </ButtonRow>
  );

  return (
    <Screen footer={footer}>
      <ListingBody
        listing={listing}
        sellerId={listing.sellerId}
        onBack={nav.goBack}
        heroRight={mine ? null : <HeroIconButton icon={EllipsisVertical} label="More options" onPress={() => setMenuOpen(true)} />}
      />

      {mine ? (
        <Card style={styles.card}>
          <SelectField
            label="Listing status"
            options={STATUS_OPTIONS}
            value={listing.status}
            onChange={(status) => {
              if (status !== listing.status) {
                run(() => listingsRepository.setStatus(listing.id, status), {
                  success: `Marked as ${LISTING_STATUS_LABELS[status].toLowerCase()}`,
                });
              }
            }}
            helper="Sold listings are hidden from other people."
          />
        </Card>
      ) : (
        <DemoNotice
          style={styles.notice}
          title="Stay safe"
          text="Meet in a public place, check the item before you pay, and never pay in advance. Nukkd does not handle payments."
        />
      )}

      <ActionMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        actions={[{ label: 'Report listing', icon: Flag, destructive: true, onPress: () => setReportOpen(true) }]}
      />
      <ReportDialog visible={reportOpen} targetType="listing" targetId={listing.id} onClose={() => setReportOpen(false)} />
      <ConfirmDialog
        visible={deleteOpen}
        title="Delete this listing?"
        message="It will be removed from the Market and from anyone's Saved items."
        confirmLabel="Delete"
        destructive
        busy={pending}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() =>
          run(() => listingsRepository.remove(listing.id), {
            success: 'Listing deleted',
            onSuccess: () => {
              setDeleteOpen(false);
              nav.goBack();
            },
          })
        }
      />
    </Screen>
  );
};

const styles = createStyles(() => ({
  image: { width: WIDTH, height: 300, borderRadius: 0 },
  heroTop: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 34,
    paddingLeft: spacing.sm,
    paddingRight: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
  },
  backText: { fontSize: 13, fontWeight: '700', color: '#1E1A17' },
  counter: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.md,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(30, 26, 23, 0.7)',
  },
  counterText: { fontSize: 12, fontWeight: '700', color: colors.white },
  body: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
  title: { ...type.h1, marginTop: spacing.md },
  price: { fontSize: 22, lineHeight: 28, fontWeight: '800', color: colors.primaryText, marginTop: 2 },
  description: { marginTop: spacing.md, fontSize: 14, lineHeight: 22 },
  sectionLabel: { ...type.overline, marginHorizontal: spacing.lg, marginTop: spacing.xl, marginBottom: spacing.sm },
  sellerCard: { marginHorizontal: spacing.lg, paddingVertical: spacing.xs },
  card: { marginHorizontal: spacing.lg, marginTop: spacing.lg },
  notice: { marginHorizontal: spacing.lg, marginTop: spacing.lg },
  chat: { flex: 1.6 },
}));
