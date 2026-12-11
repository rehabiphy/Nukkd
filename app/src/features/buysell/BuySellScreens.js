import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Bookmark, Check, HandCoins, ListChecks, PackageSearch, Plus, RotateCcw, Search, SlidersHorizontal } from 'lucide-react-native';
import {
  AppHeader,
  BottomSheet,
  ButtonRow,
  CardGrid,
  ChipRow,
  EmptyState,
  FilterSortBar,
  FormField,
  GlobalSearchBar,
  HeaderAction,
  IconButton,
  ListingCard,
  LoadMore,
  Loadable,
  MultiSelectField,
  PrimaryButton,
  Screen,
  SecondaryButton,
  SwitchRow,
  usePaged,
  useRemote,
} from '../../core/components';
import { iconFor } from '../../core/modules';
import { useNav } from '../../core/navigation/NavigationContext';
import { layout, spacing, createStyles } from '../../core/theme';
import { pluralize } from '../../core/utils/format';
import { LISTING_CATEGORIES, LISTING_CONDITIONS, LISTING_SORTS, shortLabel } from '../../data/catalog';
import { listingsRepository } from '../../data/repositories';
import { useAppState } from '../../data/store';
import { ProfileButton } from '../common/HeaderBits';

const CATEGORY_CHIPS = LISTING_CATEGORIES.map((c) => ({ id: c.id, label: shortLabel(c), icon: iconFor('listing', c.id) }));

// ---- Reuse tab (route "Market") ------------------------------------------

export const MarketScreen = () => {
  const nav = useNav();
  const state = useAppState();
  const [category, setCategory] = useState(null);
  const listings = listingsRepository.query(state, { category });
  const paged = usePaged(listings, 8);
  const remote = useRemote(() => listingsRepository.load({ category }), [category, state.selectedLocalityId], { cached: listings.length > 0 });

  return (
    <Screen
      header={
        <AppHeader
          title="Reuse"
          subtitle="Buy and sell with neighbours"
          right={
            <>
              <IconButton
                icon={Search}
                label="Search Reuse"
                size={20}
                filled
                onPress={() => nav.navigate('ListingResults', { focus: true })}
              />
              <HeaderAction label="Sell" icon={Plus} accessibilityLabel="Sell an item" onPress={() => nav.navigate('ListingForm')} />
              <ProfileButton />
            </>
          }
        />
      }
    >
      <ChipRow items={CATEGORY_CHIPS} selectedId={category} onSelect={setCategory} allLabel="All" style={styles.chips} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[layout.hScroll, styles.links]}>
        <HeaderAction label="My listings" icon={ListChecks} tone="neutral" onPress={() => nav.navigate('MyListings')} />
        <HeaderAction label="Saved" icon={Bookmark} tone="neutral" accessibilityLabel="Saved products" onPress={() => nav.navigate('Saved', { kind: 'listing' })} />
        <HeaderAction label="Filters" icon={SlidersHorizontal} tone="neutral" onPress={() => nav.navigate('ListingResults', { category })} />
      </ScrollView>

      <Loadable variant="grid" remote={remote}>
        {listings.length === 0 ? (
          <EmptyState
            icon={PackageSearch}
            title={category ? 'Nothing in this category yet' : 'No listings nearby yet'}
            message="Be the first to list something in your neighbourhood."
            actionLabel="Sell an item"
            onAction={() => nav.navigate('ListingForm')}
          />
        ) : (
          <>
            <CardGrid items={paged.visible} renderItem={(listing) => <ListingCard listing={listing} />} style={styles.grid} />
            <LoadMore hasMore={paged.hasMore} remaining={paged.remaining} onPress={paged.loadMore} />
          </>
        )}
      </Loadable>
    </Screen>
  );
};

// ---- Search results, category browsing and filters --------------------------

const EMPTY_FILTERS = { conditions: [], minPrice: '', maxPrice: '', negotiableOnly: false };

const countFilters = (filters) =>
  (filters.conditions.length > 0 ? 1 : 0) +
  (filters.minPrice !== '' || filters.maxPrice !== '' ? 1 : 0) +
  (filters.negotiableOnly ? 1 : 0);

const FilterSheet = ({ visible, filters, onApply, onClose }) => {
  const [draft, setDraft] = useState(filters);
  const [error, setError] = useState(null);

  // Re-seed the draft each time the sheet opens.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setDraft(filters);
      setError(null);
    }
  }

  const apply = () => {
    const min = draft.minPrice === '' ? null : Number(draft.minPrice);
    const max = draft.maxPrice === '' ? null : Number(draft.maxPrice);
    if ((min != null && Number.isNaN(min)) || (max != null && Number.isNaN(max))) {
      setError('Enter prices as numbers.');
      return;
    }
    if (min != null && max != null && min > max) {
      setError('Minimum price cannot be higher than maximum price.');
      return;
    }
    onApply(draft);
  };

  return (
    <BottomSheet
      visible={visible}
      title="Filters"
      onClose={onClose}
      footer={
        <ButtonRow>
          <SecondaryButton label="Clear all" icon={RotateCcw} onPress={() => onApply(EMPTY_FILTERS)} style={layout.flex} />
          <PrimaryButton label="Apply" icon={Check} onPress={apply} style={layout.flex} />
        </ButtonRow>
      }
    >
      <MultiSelectField
        label="Condition"
        options={LISTING_CONDITIONS}
        values={draft.conditions}
        onToggle={(id) =>
          setDraft((d) => ({
            ...d,
            conditions: d.conditions.includes(id) ? d.conditions.filter((c) => c !== id) : [...d.conditions, id],
          }))
        }
      />
      <View style={styles.priceRow}>
        <View style={layout.flex}>
          <FormField
            label="Min price"
            prefix="₹"
            keyboardType="number-pad"
            value={draft.minPrice}
            onChangeText={(minPrice) => setDraft((d) => ({ ...d, minPrice }))}
            placeholder="0"
          />
        </View>
        <View style={layout.flex}>
          <FormField
            label="Max price"
            prefix="₹"
            keyboardType="number-pad"
            value={draft.maxPrice}
            onChangeText={(maxPrice) => setDraft((d) => ({ ...d, maxPrice }))}
            placeholder="Any"
            error={error}
          />
        </View>
      </View>
      <SwitchRow
        icon={HandCoins}
        label="Negotiable only"
        description="Show listings where the seller is open to offers."
        value={draft.negotiableOnly}
        onValueChange={(negotiableOnly) => setDraft((d) => ({ ...d, negotiableOnly }))}
      />
    </BottomSheet>
  );
};

export const ListingResultsScreen = ({ route }) => {
  const state = useAppState();
  const [query, setQuery] = useState(route.query || '');
  const [category, setCategory] = useState(route.category || null);
  const [sort, setSort] = useState('newest');
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);

  const results = listingsRepository.query(state, { query, category, sort, ...filters });
  const paged = usePaged(results, 8);
  const remote = useRemote(
    () => listingsRepository.load({ query, category, sort, ...filters }),
    [query, category, sort, JSON.stringify(filters), state.selectedLocalityId],
    { cached: state.listings.length > 0 },
  );
  const hasCriteria = !!query || !!category || countFilters(filters) > 0;

  const clearAll = () => {
    setQuery('');
    setCategory(null);
    setFilters(EMPTY_FILTERS);
  };

  return (
    <Screen header={<AppHeader title="Search Reuse" />}>
      <View style={[layout.px, styles.search]}>
        <GlobalSearchBar value={query} onChangeText={setQuery} placeholder="Search products" autoFocus={!!route.focus} />
      </View>
      <ChipRow items={CATEGORY_CHIPS} selectedId={category} onSelect={setCategory} allLabel="All" style={styles.chips} />
      <FilterSortBar
        resultLabel={pluralize(results.length, 'listing')}
        filterCount={countFilters(filters)}
        onFilter={() => setFilterOpen(true)}
        sortOptions={LISTING_SORTS}
        sortId={sort}
        onSort={setSort}
      />

      <Loadable variant="grid" remote={remote}>
        {results.length === 0 ? (
          <EmptyState
            icon={PackageSearch}
            title="No listings match"
            message={hasCriteria ? 'Try removing a filter or searching for something else.' : 'There are no listings nearby yet.'}
            actionLabel={hasCriteria ? 'Clear search and filters' : undefined}
            onAction={clearAll}
          />
        ) : (
          <>
            <CardGrid items={paged.visible} renderItem={(listing) => <ListingCard listing={listing} />} />
            <LoadMore hasMore={paged.hasMore} remaining={paged.remaining} onPress={paged.loadMore} />
          </>
        )}
      </Loadable>

      <FilterSheet
        visible={filterOpen}
        filters={filters}
        onClose={() => setFilterOpen(false)}
        onApply={(next) => {
          setFilters(next);
          setFilterOpen(false);
        }}
      />
    </Screen>
  );
};

const styles = createStyles(() => ({
  search: { marginTop: spacing.sm },
  chips: { paddingTop: spacing.sm },
  links: { paddingTop: spacing.md, paddingBottom: spacing.md, gap: spacing.sm },
  grid: { marginTop: spacing.xs },
  priceRow: { flexDirection: 'row', gap: spacing.md },
}));
