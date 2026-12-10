import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import {
  ArrowUpDown,
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  ChevronRight,
  MapPin,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react-native';
import { profileRepository, savedRepository } from '../../data/repositories';
import { useAppState } from '../../data/store';
import { colors, radius, spacing, touchTarget, type, createStyles } from '../theme';
import { timeAgo } from '../utils/format';
import { SecondaryButton } from './Buttons';
import { useAction } from '../hooks';
import { BottomSheet, OptionList } from './Dialogs';
import { AppImage, Avatar, PhotoGallery } from './Media';

// ---- Brand -----------------------------------------------------------------
// The only place the logo is drawn: the lowercase "nukkd" wordmark from the
// design. Swap this component to change the brand mark.
export const NukkdLogo = ({ size = 24, color = colors.primary }) => (
  <View style={styles.logo} accessible accessibilityRole="image" accessibilityLabel="Nukkd">
    <Text style={[styles.logoText, { fontSize: size, lineHeight: size * 1.2, color }]}>nukkd</Text>
  </View>
);

// ---- Search bar ------------------------------------------------------------
// With `onPress` it is a tappable entry point; otherwise it is a live input.
export const GlobalSearchBar = ({ value, onChangeText, onSubmit, onPress, placeholder = 'Search', autoFocus, style }) => {
  if (onPress) {
    return (
      <TouchableOpacity
        style={[styles.search, style]}
        onPress={onPress}
        activeOpacity={0.85}
        accessibilityRole="search"
        accessibilityLabel={placeholder}
      >
        <Search size={18} color={colors.textMuted} />
        <Text style={styles.searchPlaceholder} numberOfLines={1}>
          {placeholder}
        </Text>
      </TouchableOpacity>
    );
  }
  return (
    <View style={[styles.search, style]}>
      <Search size={18} color={colors.textMuted} />
      <TextInput
        style={styles.searchInput}
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={() => onSubmit && onSubmit(value)}
        placeholder={placeholder}
        placeholderTextColor={colors.placeholder}
        returnKeyType="search"
        autoFocus={autoFocus}
        autoCorrect={false}
        accessibilityLabel={placeholder}
      />
      {value ? (
        <TouchableOpacity onPress={() => onChangeText('')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Clear search">
          <X size={18} color={colors.textMuted} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

// ---- Chips -----------------------------------------------------------------

export const CategoryChip = ({ label, selected, onPress, icon: Icon }) => (
  <TouchableOpacity
    style={[styles.chip, selected && styles.chipSelected]}
    onPress={onPress}
    accessibilityRole="button"
    accessibilityState={{ selected: !!selected }}
    accessibilityLabel={label}
  >
    {Icon ? <Icon size={14} color={selected ? colors.onPrimary : colors.textSecondary} /> : null}
    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
  </TouchableOpacity>
);

// Horizontal single-select row. Pass `allLabel` to prepend a clear-filter chip.
export const ChipRow = ({ items, selectedId, onSelect, allLabel, style }) => (
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.chipRow, style]}>
    {allLabel ? <CategoryChip label={allLabel} selected={!selectedId} onPress={() => onSelect(null)} /> : null}
    {items.map((item) => (
      <CategoryChip
        key={item.id}
        label={item.label}
        icon={item.icon}
        selected={item.id === selectedId}
        onPress={() => onSelect(item.id)}
      />
    ))}
  </ScrollView>
);

// Photo tile with a title and count underneath, two to a row: the Shops
// category grid and the Groups hub. `item` = { id, label, imageUri, icon, count }.
export const PhotoTile = ({ item, onPress, height = 104 }) => (
  <TouchableOpacity
    style={styles.photoTile}
    onPress={onPress}
    activeOpacity={0.85}
    accessibilityRole="button"
    accessibilityLabel={item.count ? `${item.label}, ${item.count}` : item.label}
  >
    <AppImage uri={item.imageUri} icon={item.icon} style={[styles.photoTileImage, { height }]} />
    <View style={styles.photoTileBody}>
      <Text style={type.h3} numberOfLines={1}>
        {item.label}
      </Text>
      {item.count ? (
        <Text style={type.caption} numberOfLines={1}>
          {item.count}
        </Text>
      ) : null}
    </View>
  </TouchableOpacity>
);

export const PhotoTileGrid = ({ items, onSelect, height }) => {
  const rows = [];
  for (let i = 0; i < items.length; i += 2) {
    rows.push(items.slice(i, i + 2));
  }
  return (
    <View style={styles.photoGrid}>
      {rows.map((row) => (
        <View key={row[0].id} style={styles.photoGridRow}>
          {row.map((item) => (
            <View key={item.id} style={styles.flex}>
              <PhotoTile item={item} height={height} onPress={() => onSelect(item.id)} />
            </View>
          ))}
          {row.length === 1 ? <View style={styles.flex} /> : null}
        </View>
      ))}
    </View>
  );
};

// Icon tiles used for category browsing. `scroll` lays them out as one
// horizontal strip, so the content below stays above the fold.
export const CategoryGrid = ({ items, onSelect, tint, color, scroll }) => {
  const tiles = items.map((item) => (
    <TouchableOpacity
      key={item.id}
      style={scroll ? styles.categoryTileScroll : styles.categoryTile}
      onPress={() => onSelect(item.id)}
      accessibilityRole="button"
      accessibilityLabel={item.label}
    >
      <View style={[styles.categoryIcon, { backgroundColor: tint }]}>
        <item.icon size={22} color={color} />
      </View>
      <Text style={styles.categoryLabel} numberOfLines={scroll ? 1 : 2} adjustsFontSizeToFit={scroll} minimumFontScale={0.8}>
        {item.shortLabel || item.label}
      </Text>
    </TouchableOpacity>
  ));
  if (scroll) {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryStrip}>
        {tiles}
      </ScrollView>
    );
  }
  return <View style={styles.categoryGrid}>{tiles}</View>;
};

// ---- Filter and sort -------------------------------------------------------

export const FilterSortBar = ({ resultLabel, filterCount = 0, onFilter, sortOptions, sortId, onSort }) => {
  const [sortOpen, setSortOpen] = useState(false);
  const sortLabel = sortOptions?.find((o) => o.id === sortId)?.label;
  return (
    <View style={styles.filterBar}>
      <Text style={[type.caption, styles.flex]} numberOfLines={1}>
        {resultLabel}
      </Text>
      {sortOptions ? (
        <TouchableOpacity
          style={styles.filterButton}
          onPress={() => setSortOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`Sort, currently ${sortLabel}`}
        >
          <ArrowUpDown size={15} color={colors.primaryText} />
          <Text style={styles.filterButtonText}>Sort</Text>
        </TouchableOpacity>
      ) : null}
      {onFilter ? (
        <TouchableOpacity
          style={[styles.filterButton, filterCount > 0 && styles.filterButtonActive]}
          onPress={onFilter}
          accessibilityRole="button"
          accessibilityLabel={filterCount > 0 ? `Filters, ${filterCount} applied` : 'Filters'}
        >
          <SlidersHorizontal size={15} color={filterCount > 0 ? colors.onPrimary : colors.primaryText} />
          <Text style={[styles.filterButtonText, filterCount > 0 && { color: colors.onPrimary }]}>
            {filterCount > 0 ? `Filters (${filterCount})` : 'Filters'}
          </Text>
        </TouchableOpacity>
      ) : null}
      {sortOptions ? (
        <BottomSheet visible={sortOpen} title="Sort by" onClose={() => setSortOpen(false)}>
          <OptionList
            options={sortOptions}
            value={sortId}
            onChange={(id) => {
              onSort(id);
              setSortOpen(false);
            }}
          />
        </BottomSheet>
      ) : null}
    </View>
  );
};

// ---- Location selector -----------------------------------------------------

export const LocationSelector = ({ light }) => {
  const state = useAppState();
  const { run } = useAction();
  const [open, setOpen] = useState(false);
  const locality = profileRepository.selectedLocality(state);
  const color = light ? colors.onPrimary : colors.text;
  const options = useMemo(
    () => state.localities.map((l) => ({ id: l.id, label: l.name, description: l.city })),
    [state.localities],
  );
  return (
    <>
      <TouchableOpacity
        style={styles.location}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`Locality: ${locality.name}. Tap to change.`}
      >
        <MapPin size={16} color={light ? colors.onPrimaryMuted : colors.primaryLight} />
        <Text style={[type.bodyStrong, { color }]} numberOfLines={1}>
          {locality.name}
        </Text>
        <ChevronDown size={16} color={color} />
      </TouchableOpacity>
      <BottomSheet visible={open} title="Choose your locality" onClose={() => setOpen(false)}>
        <Text style={[type.caption, styles.sheetNote]}>
          Nukkd works at neighbourhood level. Your exact position is never shown to other people.
        </Text>
        <OptionList
          options={options}
          value={locality.id}
          onChange={(id) => {
            setOpen(false);
            if (id !== locality.id) {
              const name = state.localities.find((l) => l.id === id)?.name || 'your locality';
              run(() => profileRepository.setSelectedLocality(id), { success: `Showing ${name}` });
            }
          }}
        />
      </BottomSheet>
    </>
  );
};

// ---- Save / bookmark -------------------------------------------------------

const SAVE_NOUNS = { listing: 'listing', shop: 'shop', post: 'post', activity: 'activity', profile: 'profile' };

// `variant`: "icon" (plain bookmark), "button" (the light navy "Save" button next
// to a primary action) or `floating` (white circle on a photo).
export const SaveButton = ({ kind, targetId, floating, variant = 'icon', size = 20, style }) => {
  const state = useAppState();
  const { run } = useAction();
  const saved = savedRepository.isSaved(state, kind, targetId);
  const Icon = saved ? BookmarkCheck : Bookmark;
  // Flips at once; a refusal undoes it and explains in a toast.
  const onPress = () =>
    run(() => savedRepository.toggle(kind, targetId), { success: (nowSaved) => (nowSaved ? 'Saved' : 'Removed from Saved') });
  const a11y = {
    accessibilityRole: 'button',
    accessibilityState: { selected: saved },
    accessibilityLabel: saved ? `Remove ${SAVE_NOUNS[kind]} from Saved` : `Save ${SAVE_NOUNS[kind]}`,
  };
  if (variant === 'button') {
    return (
      <TouchableOpacity style={[styles.saveButton, style]} onPress={onPress} activeOpacity={0.85} {...a11y}>
        <Icon size={18} color={colors.primaryText} fill={saved ? colors.primaryText : 'none'} />
        <Text style={styles.saveButtonText}>{saved ? 'Saved' : 'Save'}</Text>
      </TouchableOpacity>
    );
  }
  return (
    <TouchableOpacity style={[styles.save, floating && styles.saveFloating, style]} onPress={onPress} {...a11y}>
      <Icon
        size={floating ? 18 : size}
        color={saved ? colors.primaryText : floating ? '#1E1A17' : colors.textSecondary}
        fill={saved ? colors.primaryTint : 'none'}
      />
    </TouchableOpacity>
  );
};

// ---- Ratings and reviews ---------------------------------------------------

export const RatingStars = ({ rating, count, size = 14, showValue = true }) => (
  <View
    style={styles.rating}
    accessible
    accessibilityLabel={count === 0 ? 'No reviews yet' : `Rated ${rating.toFixed(1)} out of 5${count != null ? ` from ${count} reviews` : ''}`}
  >
    <Star size={size} color={colors.star} fill={count === 0 ? 'none' : colors.star} />
    <Text style={[type.label, { fontSize: size - 1 }]}>
      {count === 0 ? 'New' : showValue ? rating.toFixed(1) : ''}
      {count > 0 ? <Text style={styles.ratingCount}> ({count})</Text> : null}
    </Text>
  </View>
);

export const RatingInput = ({ value, onChange }) => (
  <View style={styles.ratingInput} accessibilityRole="adjustable" accessibilityLabel={`Rating, ${value} of 5`}>
    {[1, 2, 3, 4, 5].map((star) => (
      <TouchableOpacity
        key={star}
        onPress={() => onChange(star)}
        style={styles.ratingInputStar}
        accessibilityRole="button"
        accessibilityLabel={`${star} star${star === 1 ? '' : 's'}`}
      >
        <Star size={30} color={colors.star} fill={star <= value ? colors.star : 'none'} />
      </TouchableOpacity>
    ))}
  </View>
);

export const ReviewItem = ({ review }) => {
  const state = useAppState();
  const author = profileRepository.getUser(state, review.authorId);
  return (
    <View style={styles.review}>
      <Avatar name={author?.displayName || 'Member'} uri={author?.avatarUri} size={36} />
      <View style={styles.flex}>
        <View style={styles.reviewHeader}>
          <Text style={[type.bodyStrong, styles.flex]} numberOfLines={1}>
            {profileRepository.isMe(state, review.authorId) ? 'You' : author?.displayName || 'Member'}
          </Text>
          <Text style={type.caption}>{timeAgo(review.createdAt)}</Text>
        </View>
        <View style={styles.reviewStars}>
          {[1, 2, 3, 4, 5].map((star) => (
            <Star key={star} size={12} color={colors.star} fill={star <= review.rating ? colors.star : 'none'} />
          ))}
        </View>
        <Text style={type.body}>{review.text}</Text>
        <PhotoGallery photos={review.images} size={72} label="Review photo" style={styles.reviewPhotos} />
      </View>
    </View>
  );
};

// ---- Pagination ------------------------------------------------------------

export const usePaged = (items, pageSize = 6) => {
  const [pages, setPages] = useState(1);
  const visible = items.slice(0, pages * pageSize);
  return {
    visible,
    hasMore: visible.length < items.length,
    remaining: items.length - visible.length,
    loadMore: () => setPages((p) => p + 1),
  };
};

export const LoadMore = ({ hasMore, remaining, onPress }) =>
  hasMore ? <SecondaryButton label={`Show more (${remaining})`} onPress={onPress} style={styles.loadMore} /> : null;

// ---- Message composer ------------------------------------------------------

// `onSend` may be async: resolve to false when sending failed and the text
// is put back so nothing is lost.
export const MessageComposer = ({ onSend, placeholder = 'Write a message', disabled, disabledReason }) => {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const canSend = text.trim().length > 0 && !disabled && !sending;
  const send = async () => {
    const draft = text;
    setText('');
    setSending(true);
    try {
      const result = await onSend(draft);
      if (result === false) {
        setText((current) => current || draft);
      }
    } finally {
      setSending(false);
    }
  };
  if (disabled && disabledReason) {
    return (
      <View style={styles.composerDisabled}>
        <Text style={styles.composerDisabledText}>{disabledReason}</Text>
      </View>
    );
  }
  return (
    <View style={styles.composer}>
      <TextInput
        style={styles.composerInput}
        value={text}
        onChangeText={setText}
        placeholder={placeholder}
        placeholderTextColor={colors.placeholder}
        multiline
        maxLength={1000}
        accessibilityLabel={placeholder}
      />
      <TouchableOpacity
        style={[styles.composerSend, !canSend && styles.composerSendDisabled]}
        disabled={!canSend}
        onPress={send}
        accessibilityRole="button"
        accessibilityLabel="Send"
        accessibilityState={{ disabled: !canSend }}
      >
        <Text style={[styles.composerSendText, !canSend && { color: colors.textMuted }]}>Send</Text>
      </TouchableOpacity>
    </View>
  );
};

// ---- Menu row (profile / settings lists) -----------------------------------

// A row in a grouped settings card: label, optional value on the right and a
// chevron. `last` drops the hairline under the final row of a group.
export const MenuRow = ({ icon: Icon, label, description, value, onPress, right, destructive, last }) => (
  <TouchableOpacity
    style={[styles.menuRow, !last && styles.menuRowBorder]}
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={label}
  >
    {Icon ? <Icon size={19} color={destructive ? colors.danger : colors.textSecondary} strokeWidth={2} /> : null}
    <View style={styles.flex}>
      <Text style={[styles.menuLabel, destructive && { color: colors.danger }]}>{label}</Text>
      {description ? <Text style={type.caption}>{description}</Text> : null}
    </View>
    {value ? (
      <Text style={styles.menuValue} numberOfLines={1}>
        {value}
      </Text>
    ) : null}
    {right || <ChevronRight size={18} color={colors.textMuted} />}
  </TouchableOpacity>
);

// White card that holds MenuRows, as on Settings and Profile.
export const MenuGroup = ({ title, children, style }) => (
  <View style={style}>
    {title ? <Text style={styles.menuGroupTitle}>{title}</Text> : null}
    <View style={styles.menuGroup}>{children}</View>
  </View>
);

const styles = createStyles(() => ({
  flex: { flex: 1 },
  logo: { flexDirection: 'row', alignItems: 'center' },
  logoText: { fontWeight: '800', letterSpacing: -1 },
  search: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchPlaceholder: { flex: 1, fontSize: 14, color: colors.placeholder },
  searchInput: { flex: 1, fontSize: 14, color: colors.text, paddingVertical: spacing.sm },
  chip: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...type.label, color: colors.text },
  chipTextSelected: { color: colors.onPrimary },
  chipRow: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.xs },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: spacing.md },
  categoryTile: { width: '25%', alignItems: 'center', paddingHorizontal: spacing.xs, paddingVertical: spacing.sm, gap: 6 },
  categoryStrip: { paddingHorizontal: spacing.md, gap: spacing.xs },
  categoryTileScroll: { width: 84, alignItems: 'center', paddingVertical: spacing.xs, gap: 6 },
  categoryIcon: { width: 54, height: 54, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  photoTile: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  photoTileImage: { width: '100%', borderRadius: 0 },
  photoTileBody: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm + 2 },
  photoGrid: { paddingHorizontal: spacing.lg, gap: spacing.md },
  photoGridRow: { flexDirection: 'row', gap: spacing.md },
  categoryLabel: { ...type.caption, color: colors.textSecondary, textAlign: 'center', fontWeight: '600' },
  filterBar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  filterButton: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  filterButtonActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterButtonText: { ...type.label, color: colors.primaryText },
  location: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  sheetNote: { marginBottom: spacing.sm },
  save: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  saveFloating: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.white,
  },
  saveButton: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.primaryTint,
  },
  saveButtonText: { ...type.button, color: colors.primaryText },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ratingCount: { color: colors.textMuted, fontWeight: '400' },
  ratingInput: { flexDirection: 'row', gap: spacing.xs },
  ratingInputStar: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  review: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.md },
  reviewHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  reviewStars: { flexDirection: 'row', gap: 2, marginVertical: 4 },
  reviewPhotos: { paddingHorizontal: 0, marginTop: spacing.sm },
  loadMore: { marginHorizontal: spacing.lg, marginTop: spacing.lg },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  composerInput: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    fontSize: 14,
    color: colors.text,
  },
  composerSend: {
    minWidth: 64,
    height: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composerSendDisabled: { backgroundColor: colors.skeleton },
  composerSendText: { ...type.button, fontSize: 14, color: colors.onPrimary },
  composerDisabled: { padding: spacing.lg, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  composerDisabledText: { ...type.caption, textAlign: 'center' },
  menuRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  menuRowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderStrong },
  menuLabel: { fontSize: 15, lineHeight: 21, fontWeight: '600', color: colors.text },
  menuValue: { ...type.body, maxWidth: 140 },
  menuGroupTitle: { ...type.overline, marginBottom: spacing.sm, marginLeft: spacing.xs },
  menuGroup: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
  },
}));
