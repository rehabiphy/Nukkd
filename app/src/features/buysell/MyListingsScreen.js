import React, { useState } from 'react';
import { View } from 'react-native';
import { CircleCheck, Clock, EllipsisVertical, Eye, Pencil, Plus, Tag, Trash2 } from 'lucide-react-native';
import {
  ActionMenu,
  AppHeader,
  ChipRow,
  ConfirmDialog,
  EmptyState,
  IconButton,
  ListingCard,
  Loadable,
  Screen,
  useAction,
  useRemote,
  HeaderAction,
} from '../../core/components';
import { useNav } from '../../core/navigation/NavigationContext';
import { layout, spacing, createStyles } from '../../core/theme';
import { LISTING_STATUS_LABELS } from '../../data/catalog';
import { listingsRepository } from '../../data/repositories';
import { useAppState } from '../../data/store';

const STATUS_ICONS = { active: Tag, reserved: Clock, sold: CircleCheck };
const STATUS_TABS = ['active', 'reserved', 'sold'].map((id) => ({ id, label: LISTING_STATUS_LABELS[id], icon: STATUS_ICONS[id] }));

export const MyListingsScreen = () => {
  const nav = useNav();
  const state = useAppState();
  const { run, pending } = useAction();
  const [status, setStatus] = useState(null);
  const [menuFor, setMenuFor] = useState(null);
  const [deleteFor, setDeleteFor] = useState(null);

  const all = listingsRepository.mine(state);
  const listings = status ? all.filter((l) => l.status === status) : all;
  const remote = useRemote(() => listingsRepository.loadMine(), [], { cached: all.length > 0, enabled: !!state.currentUserId });

  const statusActions = (listing) =>
    STATUS_TABS.filter((s) => s.id !== listing.status).map((s) => ({
      label: `Mark as ${s.label.toLowerCase()}`,
      icon: Tag,
      onPress: () => run(() => listingsRepository.setStatus(listing.id, s.id), { success: `Marked as ${s.label.toLowerCase()}` }),
    }));

  return (
    <Screen
      header={
        <AppHeader
          title="My listings"
          subtitle={`${all.length} on the market`}
          right={<HeaderAction label="Sell" icon={Plus} accessibilityLabel="Sell an item" onPress={() => nav.navigate('ListingForm')} />}
        />
      }
    >
      <ChipRow items={STATUS_TABS} selectedId={status} onSelect={setStatus} allLabel={`All (${all.length})`} style={styles.tabs} />
      <Loadable remote={remote}>
        {listings.length === 0 ? (
          <EmptyState
            icon={Tag}
            title={status ? `No ${LISTING_STATUS_LABELS[status].toLowerCase()} listings` : 'You have not listed anything yet'}
            message={status ? 'Listings move here when you change their status.' : 'Sell something you no longer need to a neighbour.'}
            actionLabel={status ? undefined : 'Sell an item'}
            onAction={() => nav.navigate('ListingForm')}
          />
        ) : (
          <View style={[layout.list, styles.list]}>
            {listings.map((listing) => (
              <ListingCard
                key={listing.id}
                listing={listing}
                layout="row"
                trailing={
                  <IconButton icon={EllipsisVertical} label={`Options for ${listing.title}`} onPress={() => setMenuFor(listing)} />
                }
              />
            ))}
          </View>
        )}
      </Loadable>

      <ActionMenu
        visible={!!menuFor}
        title={menuFor?.title}
        onClose={() => setMenuFor(null)}
        actions={
          menuFor
            ? [
                { label: 'View listing', icon: Eye, onPress: () => nav.navigate('ListingDetails', { listingId: menuFor.id }) },
                { label: 'Edit', icon: Pencil, onPress: () => nav.navigate('ListingForm', { listingId: menuFor.id }) },
                ...statusActions(menuFor),
                { label: 'Delete', icon: Trash2, destructive: true, onPress: () => setDeleteFor(menuFor) },
              ]
            : []
        }
      />
      <ConfirmDialog
        visible={!!deleteFor}
        title="Delete this listing?"
        message={deleteFor ? `“${deleteFor.title}” will be removed.` : ''}
        confirmLabel="Delete"
        destructive
        busy={pending}
        onCancel={() => setDeleteFor(null)}
        onConfirm={() =>
          run(() => listingsRepository.remove(deleteFor.id), {
            success: 'Listing deleted',
            onSuccess: () => setDeleteFor(null),
          })
        }
      />
    </Screen>
  );
};

const styles = createStyles(() => ({
  tabs: { paddingTop: spacing.md },
  list: { marginTop: spacing.md },
}));
