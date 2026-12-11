import React, { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import {
  Baby,
  CalendarCheck,
  CalendarRange,
  CalendarX,
  ChevronRight,
  Dumbbell,
  Gift,
  History,
  Megaphone,
  Plus,
  Search,
  Sun,
  Ticket,
  Trophy,
  Users,
} from 'lucide-react-native';
import {
  AppHeader,
  CategoryChip,
  ChipRow,
  EmptyState,
  EventCard,
  FilterSortBar,
  GlobalSearchBar,
  HeaderAction,
  IconButton,
  LoadMore,
  Loadable,
  useRemote,
  Screen,
  usePaged,
} from '../../core/components';
import { iconFor } from '../../core/modules';
import { useNav } from '../../core/navigation/NavigationContext';
import { colors, layout, radius, spacing, type, createStyles } from '../../core/theme';
import { pluralize } from '../../core/utils/format';
import { ACTIVITY_CATEGORIES, ACTIVITY_WHEN, isGameCategory } from '../../data/catalog';
import { activitiesRepository, communityRepository } from '../../data/repositories';
import { useAppState } from '../../data/store';
import { ProfileButton } from '../common/HeaderBits';

// A white card with an icon, a title and a count, linking to a sub-section.
const ShortcutCard = ({ icon: Icon, title, caption, onPress }) => (
  <TouchableOpacity style={styles.shortcut} onPress={onPress} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={title}>
    <View style={styles.shortcutIcon}>
      <Icon size={18} color={colors.primaryText} />
    </View>
    <View style={styles.flex}>
      <Text style={type.h3}>{title}</Text>
      <Text style={type.caption} numberOfLines={1}>
        {caption}
      </Text>
    </View>
    <ChevronRight size={16} color={colors.textMuted} />
  </TouchableOpacity>
);

const CATEGORY_CHIPS = ACTIVITY_CATEGORIES.map((c) => ({ ...c, icon: iconFor('activity', c.id) }));

const PLAY_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'today', label: 'Today', icon: Sun },
  { id: 'week', label: 'This week', icon: CalendarRange },
  { id: 'sports', label: 'Sports', icon: Trophy },
  { id: 'fitness', label: 'Fitness', icon: Dumbbell },
];

const playQuery = (filter) => {
  if (filter === 'today' || filter === 'week') {
    return { kind: 'game', when: filter };
  }
  if (filter === 'sports' || filter === 'fitness') {
    return { kind: 'game', category: filter };
  }
  return { kind: 'game' };
};

// Activities tab: pickup games and fitness meetups to join.
export const PlayScreen = () => {
  const nav = useNav();
  const state = useAppState();
  const [filter, setFilter] = useState('all');
  const games = activitiesRepository.query(state, playQuery(filter));
  const paged = usePaged(games, 5);
  const remote = useRemote(() => activitiesRepository.load(playQuery(filter)), [filter, state.selectedLocalityId], { cached: games.length > 0 });
  const mine = activitiesRepository.mine(state);
  const myGames = [...mine.hosting, ...mine.attending].filter((a) => isGameCategory(a.category) && a.endAt >= Date.now());
  const myGroups = communityRepository.groups(state, { mineOnly: true });

  return (
    <Screen
      header={
        <AppHeader
          title="Activities"
          subtitle="Games near you"
          right={
            <>
              <HeaderAction label="New game" icon={Plus} onPress={() => nav.navigate('ActivityForm', { kind: 'game' })} />
              <ProfileButton />
            </>
          }
        />
      }
    >
      <View style={[layout.px, styles.shortcuts]}>
        <ShortcutCard
          icon={Trophy}
          title="My games"
          caption={myGames.length ? `${pluralize(myGames.length, 'game')} coming up` : 'Nothing joined yet'}
          onPress={() => nav.navigate('MyActivities')}
        />
        <ShortcutCard
          icon={Users}
          title="Groups"
          caption={myGroups.length ? `You're in ${myGroups.length}` : 'Find your people'}
          onPress={() => nav.navigate('Groups')}
        />
      </View>
      <ChipRow items={PLAY_FILTERS} selectedId={filter} onSelect={(id) => setFilter(id || 'all')} style={styles.chips} />

      <Loadable remote={remote}>
        {games.length === 0 ? (
          <EmptyState
            icon={CalendarX}
            title={filter === 'all' ? 'No games nearby yet' : 'No games match'}
            message="Start one and neighbours can join in a tap."
            actionLabel="New game"
            onAction={() => nav.navigate('ActivityForm', { kind: 'game' })}
          />
        ) : (
          <>
            <View style={[layout.list, styles.list]}>
              {paged.visible.map((activity) => (
                <EventCard key={activity.id} activity={activity} layout="game" />
              ))}
            </View>
            <LoadMore hasMore={paged.hasMore} remaining={paged.remaining} onPress={paged.loadMore} />
          </>
        )}
      </Loadable>
    </Screen>
  );
};

const EVENT_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'week', label: 'This week', icon: CalendarRange },
  { id: 'free', label: 'Free', icon: Gift },
  { id: 'paid', label: 'Paid', icon: Ticket },
  { id: 'family', label: 'Kids', icon: Baby },
];

const eventQuery = (filter) => {
  switch (filter) {
    case 'week':
      return { kind: 'event', when: 'week' };
    case 'free':
      return { kind: 'event', freeOnly: true };
    case 'paid':
      return { kind: 'event', paidOnly: true };
    case 'family':
      return { kind: 'event', category: 'family' };
    default:
      return { kind: 'event' };
  }
};

// Events tab: cultural evenings, markets, workshops and other happenings.
export const EventsScreen = () => {
  const nav = useNav();
  const state = useAppState();
  const [filter, setFilter] = useState('all');
  const events = activitiesRepository.query(state, eventQuery(filter));
  const paged = usePaged(events, 5);
  const remote = useRemote(() => activitiesRepository.load(eventQuery(filter)), [filter, state.selectedLocalityId], { cached: events.length > 0 });

  return (
    <Screen
      header={
        <AppHeader
          title="Events"
          subtitle="Happening around you"
          right={
            <>
              <IconButton
                icon={Search}
                label="Search events"
                size={20}
                filled
                onPress={() => nav.navigate('ActivityResults', { focus: true })}
              />
              <HeaderAction label="Create" icon={Plus} onPress={() => nav.navigate('ActivityForm', { kind: 'event' })} />
              <ProfileButton />
            </>
          }
        />
      }
    >
      <ChipRow items={EVENT_FILTERS} selectedId={filter} onSelect={(id) => setFilter(id || 'all')} style={styles.chips} />

      <Loadable remote={remote}>
        {events.length === 0 ? (
          <EmptyState
            icon={CalendarX}
            title={filter === 'all' ? 'Nothing scheduled nearby' : 'No events match'}
            message="Create an event and invite your neighbours."
            actionLabel="Create event"
            onAction={() => nav.navigate('ActivityForm', { kind: 'event' })}
          />
        ) : (
          <>
            <View style={[layout.list, styles.list]}>
              {paged.visible.map((activity) => (
                <EventCard key={activity.id} activity={activity} layout="feature" />
              ))}
            </View>
            <LoadMore hasMore={paged.hasMore} remaining={paged.remaining} onPress={paged.loadMore} />
          </>
        )}
      </Loadable>
    </Screen>
  );
};

export const ActivityResultsScreen = ({ route }) => {
  const state = useAppState();
  const [query, setQuery] = useState(route.query || '');
  const [category, setCategory] = useState(route.category || null);
  const [when, setWhen] = useState(route.when || 'any');
  const [freeOnly, setFreeOnly] = useState(false);

  const results = activitiesRepository.query(state, { query, category, when, freeOnly });
  const paged = usePaged(results, 8);
  const remote = useRemote(() => activitiesRepository.load({ query, category, when, freeOnly }), [query, category, when, freeOnly, state.selectedLocalityId], {
    cached: state.activities.length > 0,
  });
  const hasCriteria = !!query || !!category || when !== 'any' || freeOnly;

  return (
    <Screen header={<AppHeader title="Find games and events" />}>
      <View style={[layout.px, styles.search]}>
        <GlobalSearchBar value={query} onChangeText={setQuery} placeholder="Search games and events" autoFocus={!!route.focus} />
      </View>
      <ChipRow items={CATEGORY_CHIPS} selectedId={category} onSelect={setCategory} allLabel="All" style={styles.chips} />
      <View style={[layout.wrap, layout.px, styles.toggles]}>
        {ACTIVITY_WHEN.map((option) => (
          <CategoryChip key={option.id} label={option.label} selected={when === option.id} onPress={() => setWhen(option.id)} />
        ))}
        <CategoryChip label="Free only" selected={freeOnly} onPress={() => setFreeOnly((v) => !v)} />
      </View>
      <FilterSortBar resultLabel={`${pluralize(results.length, 'result')}, soonest first`} />

      <Loadable remote={remote}>
        {results.length === 0 ? (
          <EmptyState
            icon={CalendarX}
            title="Nothing matches"
            message={hasCriteria ? 'Try a different category or date range.' : 'There is nothing scheduled nearby yet.'}
            actionLabel={hasCriteria ? 'Clear search and filters' : undefined}
            onAction={() => {
              setQuery('');
              setCategory(null);
              setWhen('any');
              setFreeOnly(false);
            }}
          />
        ) : (
          <>
            <View style={layout.list}>
              {paged.visible.map((activity) => (
                <EventCard key={activity.id} activity={activity} />
              ))}
            </View>
            <LoadMore hasMore={paged.hasMore} remaining={paged.remaining} onPress={paged.loadMore} />
          </>
        )}
      </Loadable>
    </Screen>
  );
};

// My games: everything you host or joined, split into upcoming, hosting and past.
export const MyActivitiesScreen = () => {
  const nav = useNav();
  const state = useAppState();
  const [tab, setTab] = useState('upcoming');
  const now = Date.now();
  const mine = state.activities
    .filter((a) => activitiesRepository.isOrganiser(state, a) || activitiesRepository.isGoing(state, a.id))
    .sort((a, b) => a.startAt - b.startAt);
  const lists = {
    upcoming: mine.filter((a) => a.endAt >= now && a.visibility !== 'cancelled'),
    hosting: mine.filter((a) => activitiesRepository.isOrganiser(state, a) && a.endAt >= now),
    past: mine.filter((a) => a.endAt < now || a.visibility === 'cancelled').reverse(),
  };
  const tabs = [
    { id: 'upcoming', label: `Upcoming (${lists.upcoming.length})`, icon: CalendarCheck },
    { id: 'hosting', label: `Hosting (${lists.hosting.length})`, icon: Megaphone },
    { id: 'past', label: 'Past', icon: History },
  ];
  const list = lists[tab];
  const remote = useRemote(() => activitiesRepository.loadMine(), [], { cached: mine.length > 0, enabled: !!state.currentUserId });

  return (
    <Screen
      header={
        <AppHeader
          title="My games"
          subtitle="Games and events you're part of"
          right={<HeaderAction label="New" icon={Plus} onPress={() => nav.navigate('ActivityForm', { kind: 'game' })} />}
        />
      }
    >
      <ChipRow items={tabs} selectedId={tab} onSelect={(id) => setTab(id || 'upcoming')} style={styles.chips} />
      <Loadable remote={remote}>
        {list.length === 0 ? (
          <EmptyState
            icon={CalendarX}
            title={tab === 'hosting' ? 'You are not hosting anything' : tab === 'past' ? 'Nothing here yet' : 'You have not joined anything yet'}
            message={tab === 'hosting' ? 'Start a game or an event for your neighbours.' : 'Find a game or an event happening nearby.'}
            actionLabel={tab === 'hosting' ? 'New game' : 'Browse games'}
            onAction={() => (tab === 'hosting' ? nav.navigate('ActivityForm', { kind: 'game' }) : nav.switchTab('play'))}
          />
        ) : (
          <View style={[layout.list, styles.list]}>
            {list.map((activity) => (
              <EventCard key={activity.id} activity={activity} />
            ))}
          </View>
        )}
      </Loadable>
    </Screen>
  );
};

const styles = createStyles(() => ({
  flex: { flex: 1 },
  search: { marginTop: spacing.sm },
  chips: { paddingTop: spacing.md },
  toggles: { marginTop: spacing.sm },
  list: { marginTop: spacing.md },
  shortcuts: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm },
  shortcut: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  shortcutIcon: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
