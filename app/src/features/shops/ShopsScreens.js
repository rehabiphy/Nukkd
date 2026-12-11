import React, { useState } from 'react';
import { View } from 'react-native';
import { BadgeCheck, Clock, Flame, LayoutGrid, Navigation, Plus, Star, Store, StoreIcon } from 'lucide-react-native';
import {
  AppHeader,
  ChipRow,
  EmptyState,
  GlobalSearchBar,
  HeaderAction,
  LoadMore,
  Loadable,
  PhotoTileGrid,
  Screen,
  SectionHeading,
  ShopCard,
  usePaged,
  useRemote,
} from '../../core/components';
import { iconFor } from '../../core/modules';
import { useNav } from '../../core/navigation/NavigationContext';
import { layout, spacing, createStyles } from '../../core/theme';
import { pluralize } from '../../core/utils/format';
import { SHOP_CATEGORIES, shortLabel } from '../../data/catalog';
import { shopsRepository } from '../../data/repositories';
import { useAppState } from '../../data/store';
import { ProfileButton } from '../common/HeaderBits';

// Shops tab: a photo tile per category, then shops near you.
export const ShopsScreen = () => {
  const nav = useNav();
  const state = useAppState();
  const myShop = shopsRepository.mine(state);
  const all = shopsRepository.query(state, { sort: 'rating' });
  const paged = usePaged(all, 5);
  const remote = useRemote(() => shopsRepository.load({ sort: 'rating' }), [state.selectedLocalityId], { cached: all.length > 0 });
  // Whether you have a shop decides "Register" or "My shop".
  useRemote(() => shopsRepository.loadMine(), [], { cached: true, silent: true, enabled: !!state.currentUserId });
  const tiles = SHOP_CATEGORIES.map((c) => {
    const count = all.filter((shop) => shop.category === c.id).length;
    return { id: c.id, label: shortLabel(c), imageUri: c.imageUri, icon: iconFor('shop', c.id), count: pluralize(count, 'shop') };
  });

  return (
    <Screen
      header={
        <AppHeader
          title="Shops"
          subtitle="Local shops near you"
          right={
            <>
              <HeaderAction
                label={myShop ? 'My shop' : 'List shop'}
                icon={myShop ? Store : Plus}
                onPress={() => nav.navigate(myShop ? 'ManageShop' : 'ShopForm')}
              />
              <ProfileButton />
            </>
          }
        />
      }
    >
      <View style={[layout.px, styles.search]}>
        <GlobalSearchBar placeholder="Search shops, items, services" onPress={() => nav.navigate('ShopResults', { focus: true })} />
      </View>

      <SectionHeading title="Categories" icon={LayoutGrid} style={styles.firstHeading} />
      <PhotoTileGrid items={tiles} height={96} onSelect={(category) => nav.navigate('ShopResults', { category })} />

      <Loadable remote={remote}>
        {all.length === 0 ? (
          <EmptyState
            icon={StoreIcon}
            title="No shops listed nearby yet"
            message="Know a great local store? Ask the owner to list it."
          />
        ) : (
          <>
            <SectionHeading title="Popular near you" icon={Flame} actionLabel="See all" onAction={() => nav.navigate('ShopResults')} />
            <View style={layout.list}>
              {paged.visible.map((shop) => (
                <ShopCard key={shop.id} shop={shop} />
              ))}
            </View>
            <LoadMore hasMore={paged.hasMore} remaining={paged.remaining} onPress={paged.loadMore} />
          </>
        )}
      </Loadable>
    </Screen>
  );
};

const RESULT_FILTERS = [
  { id: 'nearest', label: 'Nearest', icon: Navigation },
  { id: 'open', label: 'Open now', icon: Clock },
  { id: 'rated', label: 'Top rated', icon: Star },
  { id: 'verified', label: 'Verified', icon: BadgeCheck },
];

export const ShopResultsScreen = ({ route }) => {
  const state = useAppState();
  const [query, setQuery] = useState(route.query || '');
  const [category, setCategory] = useState(route.category || null);
  const [filter, setFilter] = useState(route.openNow ? 'open' : 'nearest');
  const openNow = filter === 'open';
  const verifiedOnly = filter === 'verified';
  const sort = filter === 'rated' ? 'rating' : 'name';

  const results = shopsRepository.query(state, { query, category, openNow, verifiedOnly, sort });
  const paged = usePaged(results, 8);
  const remote = useRemote(
    () => shopsRepository.load({ query, category, openNow, verifiedOnly, sort }),
    [query, category, openNow, verifiedOnly, sort, state.selectedLocalityId],
    { cached: state.shops.length > 0 },
  );
  const hasCriteria = !!query || !!category || openNow || verifiedOnly;
  const categoryItem = SHOP_CATEGORIES.find((c) => c.id === category);

  return (
    <Screen
      header={
        <AppHeader
          title={categoryItem ? shortLabel(categoryItem) : 'All shops'}
          subtitle={`${pluralize(results.length, 'shop')} near you`}
          backLabel="Categories"
        />
      }
    >
      <View style={[layout.px, styles.search]}>
        <GlobalSearchBar value={query} onChangeText={setQuery} placeholder="Search shops" autoFocus={!!route.focus} />
      </View>
      <ChipRow items={RESULT_FILTERS} selectedId={filter} onSelect={(id) => setFilter(id || 'nearest')} style={styles.chips} />
      {category ? null : (
        <ChipRow
          items={SHOP_CATEGORIES.map((c) => ({ id: c.id, label: shortLabel(c), icon: iconFor('shop', c.id) }))}
          selectedId={category}
          onSelect={setCategory}
          allLabel="All"
          style={styles.toggles}
        />
      )}

      <Loadable remote={remote}>
        {results.length === 0 ? (
          <EmptyState
            icon={StoreIcon}
            title="No shops match"
            message={hasCriteria ? 'Try a different category or turn off a filter.' : 'There are no shops listed nearby yet.'}
            actionLabel={hasCriteria ? 'Clear search and filters' : undefined}
            onAction={() => {
              setQuery('');
              setCategory(null);
              setFilter('nearest');
            }}
          />
        ) : (
          <>
            <View style={[layout.list, styles.list]}>
              {paged.visible.map((shop) => (
                <ShopCard key={shop.id} shop={shop} />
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
  search: { marginTop: spacing.sm },
  firstHeading: { marginTop: spacing.lg },
  chips: { paddingTop: spacing.md },
  toggles: { paddingTop: spacing.sm },
  list: { marginTop: spacing.md },
}));
