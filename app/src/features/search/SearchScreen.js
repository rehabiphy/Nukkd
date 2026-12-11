import React, { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { ArrowUpRight, ChevronLeft, History, Search, SearchX, X } from 'lucide-react-native';
import {
  ChipRow,
  EmptyState,
  EventCard,
  GlobalSearchBar,
  IconButton,
  ListingCard,
  LocalProfileCard,
  PostCard,
  Screen,
  SectionHeading,
  ShopCard,
  TextButton,
  useAction,
  useRemote,
} from '../../core/components';
import { MODULES, moduleById } from '../../core/modules';
import { useNav } from '../../core/navigation/NavigationContext';
import { colors, layout, spacing, touchTarget, type, createStyles } from '../../core/theme';
import { pluralize } from '../../core/utils/format';
import { SEARCH_MODULES, searchRepository } from '../../data/repositories';
import { useAppState } from '../../data/store';

const PREVIEW_COUNT = 3;
const MODULE_CHIPS = SEARCH_MODULES.map((m) => ({ ...m, icon: moduleById(m.id)?.icon }));

const RENDERERS = {
  buysell: (item) => <ListingCard key={item.id} listing={item} layout="row" />,
  shops: (item) => <ShopCard key={item.id} shop={item} />,
  community: (item) => <PostCard key={item.id} post={item} />,
  activities: (item) => <EventCard key={item.id} activity={item} />,
  meetlocals: (item) => <LocalProfileCard key={item.id} user={item} />,
};

const SuggestionRow = ({ icon: Icon, label, onPress, accessibilityLabel }) => (
  <TouchableOpacity style={styles.suggestion} onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel}>
    <Icon size={18} color={colors.textMuted} />
    <Text style={[type.body, layout.flex, { color: colors.text }]} numberOfLines={1}>
      {label}
    </Text>
    <ArrowUpRight size={16} color={colors.textMuted} />
  </TouchableOpacity>
);

export const SearchScreen = ({ route }) => {
  const nav = useNav();
  const state = useAppState();
  const [query, setQuery] = useState(route.query || '');
  const [module, setModule] = useState(route.module || 'all');
  const [expanded, setExpanded] = useState(null);
  // The server keeps every search it answers in your recent searches, so it
  // is asked on submit; while typing, matches already on this device show.
  const [submitted, setSubmitted] = useState((route.query || '').trim());
  const { run } = useAction();
  const signedIn = !!state.currentUserId;

  const trimmed = query.trim();
  const results = searchRepository.search(state, { query: trimmed, module });
  const suggestions = searchRepository.suggestions(state, trimmed).filter((s) => s.toLowerCase() !== trimmed.toLowerCase());
  const recent = searchRepository.recent(state);

  const remote = useRemote(() => searchRepository.load({ query: submitted, module }), [submitted, module, state.selectedLocalityId], {
    cached: true,
    enabled: submitted.length > 0,
  });
  useRemote(() => searchRepository.loadSuggestions(trimmed), [trimmed], { cached: true, silent: true, enabled: trimmed.length >= 2 });
  useRemote(searchRepository.loadRecent, [], { cached: true, silent: true, enabled: signedIn });

  const runSearch = (text) => {
    const next = (text || '').trim();
    setQuery(text);
    setExpanded(null);
    if (!next) {
      return;
    }
    setSubmitted(next);
    searchRepository.addRecent(next);
  };
  const searching = remote.refreshing && submitted === trimmed;

  const header = (
    <View style={styles.header}>
      <IconButton icon={ChevronLeft} label="Go back" onPress={nav.goBack} />
      <GlobalSearchBar
        value={query}
        onChangeText={setQuery}
        onSubmit={runSearch}
        placeholder="Search posts, games, shops, items"
        autoFocus={!route.query}
        style={layout.flex}
      />
    </View>
  );

  return (
    <Screen header={header}>
      <ChipRow items={MODULE_CHIPS} selectedId={module} onSelect={(id) => setModule(id || 'all')} style={styles.filters} />

      {trimmed.length === 0 ? (
        <>
          {recent.length > 0 ? (
            <>
              <View style={[layout.rowBetween, layout.px, styles.recentHeader]}>
                <Text style={type.h3}>Recent searches</Text>
                <TextButton
                  label="Clear"
                  icon={X}
                  onPress={() => run(searchRepository.clearRecent, { success: 'Recent searches cleared' })}
                />
              </View>
              <View style={layout.px}>
                {recent.map((item) => (
                  <SuggestionRow
                    key={item}
                    icon={History}
                    label={item}
                    onPress={() => runSearch(item)}
                    accessibilityLabel={`Search again for ${item}`}
                  />
                ))}
              </View>
            </>
          ) : null}
          <EmptyState
            icon={Search}
            compact
            title="Search your neighbourhood"
            message="Find posts, games, events, shops, items and people nearby."
          />
        </>
      ) : (
        <>
          {suggestions.length > 0 ? (
            <View style={layout.px}>
              {suggestions.map((item) => (
                <SuggestionRow key={item} icon={Search} label={item} onPress={() => runSearch(item)} accessibilityLabel={`Search for ${item}`} />
              ))}
            </View>
          ) : null}

          {results.total === 0 && searching ? (
            <Text style={[type.caption, layout.px, styles.count]}>Searching…</Text>
          ) : results.total === 0 ? (
            <EmptyState
              icon={SearchX}
              title={`No matches for “${trimmed}”`}
              message={
                submitted !== trimmed
                  ? 'Press search to look across your whole neighbourhood.'
                  : module === 'all'
                    ? 'Check the spelling or try a more general word.'
                    : 'Nothing in this section. Try searching everything.'
              }
              actionLabel={module === 'all' ? undefined : 'Search everything'}
              onAction={() => setModule('all')}
            />
          ) : (
            <>
              <Text style={[type.caption, layout.px, styles.count]}>
                {pluralize(results.total, 'result')} for “{trimmed}”
              </Text>
              {MODULES.filter((m) => results[m.id].length > 0).map((m) => {
                const items = results[m.id];
                const showAll = expanded === m.id || module === m.id;
                const visible = showAll ? items : items.slice(0, PREVIEW_COUNT);
                return (
                  <View key={m.id}>
                    <SectionHeading
                      title={`${m.title} (${items.length})`}
                      icon={m.icon}
                      actionLabel={!showAll && items.length > PREVIEW_COUNT ? 'Show all' : undefined}
                      onAction={() => setExpanded(m.id)}
                    />
                    <View style={layout.list}>{visible.map(RENDERERS[m.id])}</View>
                  </View>
                );
              })}
            </>
          )}
        </>
      )}
    </Screen>
  );
};

const styles = createStyles(() => ({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: colors.background,
  },
  filters: { paddingTop: spacing.md },
  recentHeader: { marginTop: spacing.md },
  suggestion: { minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  count: { marginTop: spacing.md },
}));
