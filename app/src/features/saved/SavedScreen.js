import React, { useState } from 'react';
import { View } from 'react-native';
import { Bookmark, CalendarDays, Newspaper, ShoppingBag, Store, Users } from 'lucide-react-native';
import {
  AppHeader,
  ChipRow,
  EmptyState,
  EventCard,
  ListingCard,
  Loadable,
  LocalProfileCard,
  PostCard,
  SaveButton,
  Screen,
  ShopCard,
  useRemote,
} from '../../core/components';
import { useNav } from '../../core/navigation/NavigationContext';
import { layout, spacing, createStyles } from '../../core/theme';
import { savedRepository } from '../../data/repositories';
import { useAppState } from '../../data/store';

const KINDS = [
  {
    id: 'listing',
    label: 'Products',
    icon: ShoppingBag,
    tab: 'market',
    empty: 'Save things from the Market to compare them later.',
    render: (item) => <ListingCard key={item.id} listing={item} layout="row" />,
  },
  {
    id: 'shop',
    label: 'Shops',
    icon: Store,
    tab: 'shops',
    empty: 'Save the local shops you visit most.',
    render: (item) => <ShopCard key={item.id} shop={item} />,
  },
  {
    id: 'post',
    label: 'Posts',
    icon: Newspaper,
    tab: 'feed',
    empty: 'Save useful tips and alerts from the Feed.',
    render: (item) => <PostCard key={item.id} post={item} />,
  },
  {
    id: 'activity',
    label: 'Events',
    icon: CalendarDays,
    tab: 'events',
    empty: 'Save games and events you are thinking about joining.',
    render: (item) => (
      <View key={item.id}>
        <EventCard activity={item} />
        <View style={styles.cornerSave}>
          <SaveButton kind="activity" targetId={item.id} />
        </View>
      </View>
    ),
  },
  {
    id: 'profile',
    label: 'People',
    icon: Users,
    tab: 'meet',
    empty: 'Save profiles from Meet to find them again.',
    render: (item) => <LocalProfileCard key={item.id} user={item} trailing={<SaveButton kind="profile" targetId={item.id} />} />,
  },
];

export const SavedScreen = ({ route }) => {
  const nav = useNav();
  const state = useAppState();
  const [kindId, setKindId] = useState(route.kind || 'listing');

  const kind = KINDS.find((k) => k.id === kindId) || KINDS[0];
  const items = savedRepository.list(state, kind.id);
  const tabs = KINDS.map((k) => ({ id: k.id, label: `${k.label} (${savedRepository.count(state, k.id)})`, icon: k.icon }));
  const remote = useRemote(() => savedRepository.load(kind.id), [kind.id], {
    cached: items.length > 0,
    enabled: !!state.currentUserId,
  });

  return (
    <Screen header={<AppHeader title="Saved" subtitle="Everything you bookmarked" />}>
      <ChipRow items={tabs} selectedId={kind.id} onSelect={(id) => setKindId(id || 'listing')} style={styles.tabs} />
      <Loadable remote={remote}>
        {items.length === 0 ? (
          <EmptyState
            icon={Bookmark}
            title={`No saved ${kind.label.toLowerCase()}`}
            message={kind.empty}
            actionLabel={`Browse ${kind.label.toLowerCase()}`}
            onAction={() => (kind.tab ? nav.switchTab(kind.tab) : nav.navigate(kind.route))}
          />
        ) : (
          <View style={[layout.list, styles.list]}>{items.map(kind.render)}</View>
        )}
      </Loadable>
    </Screen>
  );
};

const styles = createStyles(() => ({
  tabs: { paddingTop: spacing.md },
  list: { marginTop: spacing.md },
  cornerSave: { position: 'absolute', top: spacing.xs, right: spacing.xs },
}));
