import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { ChevronRight, CircleAlert, MapPin, PenLine, Search } from 'lucide-react-native';
import { BottomSheet, GlobalSearchBar, useToast } from '../../core/components';
import { colors, radius, spacing, type, createStyles } from '../../core/theme';
import { getVenue, newSearchSession, searchVenues } from '../../core/location';

// The "Ground or court" / "Venue" field: searches Google Maps, and the picked
// place brings its area and city with it. A venue that is not on the map can
// still be used as typed.
//
// `value` is { venue, place } (place null for a typed venue). `onChange` gets
// { venue, place, localityId } where localityId is the Nukkd locality the
// place is in (null when none, undefined for a typed venue).
export const VenuePicker = ({ label, required, value, onChange, error, helper, city, placeholder }) => {
  const [open, setOpen] = useState(false);
  const chosen = value?.venue?.trim();

  return (
    <View style={styles.field}>
      <Text style={styles.label}>
        {label}
        {required ? <Text style={styles.required}> *</Text> : null}
      </Text>
      <TouchableOpacity
        style={[styles.box, error && styles.boxError]}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={chosen ? `${label}: ${chosen}. Tap to change.` : `${label}: search Google Maps`}
      >
        {chosen ? <MapPin size={18} color={colors.primaryText} /> : <Search size={18} color={colors.textMuted} />}
        <View style={styles.flex}>
          {chosen ? (
            <>
              <Text style={type.bodyStrong} numberOfLines={1}>
                {chosen}
              </Text>
              {value.place?.address ? (
                <Text style={type.caption} numberOfLines={1}>
                  {value.place.address}
                </Text>
              ) : null}
            </>
          ) : (
            <Text style={styles.placeholder} numberOfLines={1}>
              {placeholder || 'Search Google Maps'}
            </Text>
          )}
        </View>
        <ChevronRight size={18} color={colors.textMuted} />
      </TouchableOpacity>
      {error ? (
        <View style={styles.errorRow} accessibilityLiveRegion="polite">
          <CircleAlert size={13} color={colors.danger} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : helper ? (
        <Text style={styles.helper}>{helper}</Text>
      ) : null}

      <VenueSearchSheet
        visible={open}
        title={label}
        city={city}
        initialQuery={value?.place ? '' : value?.venue || ''}
        onClose={() => setOpen(false)}
        onPick={(picked) => {
          setOpen(false);
          onChange(picked);
        }}
      />
    </View>
  );
};

const VenueSearchSheet = ({ visible, title, city, initialQuery, onClose, onPick }) => {
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [picking, setPicking] = useState(null);
  const session = useRef(null);
  const latest = useRef(0);

  // Each opening is one search session.
  useEffect(() => {
    if (visible) {
      session.current = newSearchSession();
      setQuery(initialQuery || '');
    } else {
      setResults([]);
      setFailed(false);
      setPicking(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  useEffect(() => {
    const q = query.trim();
    const request = ++latest.current;
    if (!visible || q.length < 2) {
      setResults([]);
      setLoading(false);
      return undefined;
    }
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const items = await searchVenues(q, { city, session: session.current });
        if (request === latest.current) {
          setResults(items);
          setFailed(false);
        }
      } catch (err) {
        if (request === latest.current) {
          setResults([]);
          setFailed(true);
        }
      } finally {
        if (request === latest.current) {
          setLoading(false);
        }
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [query, visible, city]);

  const pick = async (item) => {
    setPicking(item.placeId);
    try {
      const { place, localityId } = await getVenue(item.placeId, { session: session.current });
      onPick({ venue: (place.name || item.name).slice(0, 120), place, localityId: localityId || null });
    } catch (err) {
      toast.show('Could not load that place. Try again, or use the name as typed.', 'error');
    } finally {
      setPicking(null);
    }
  };

  const typed = query.trim();

  return (
    <BottomSheet visible={visible} title={title} onClose={onClose}>
      <GlobalSearchBar value={query} onChangeText={setQuery} placeholder="Search a ground, park or hall" autoFocus style={styles.search} />

      <View style={styles.listHeading}>
        <Text style={type.overline}>{typed.length >= 2 ? 'FROM GOOGLE MAPS' : 'TYPE TO SEARCH GOOGLE MAPS'}</Text>
        {loading ? <ActivityIndicator size="small" color={colors.primary} /> : null}
      </View>
      {failed ? <Text style={[type.caption, styles.note]}>Map search isn't available right now. You can use the name as typed.</Text> : null}

      <View style={styles.list}>
        {results.map((item) => (
          <TouchableOpacity
            key={item.placeId}
            style={styles.option}
            onPress={() => pick(item)}
            disabled={!!picking}
            accessibilityRole="button"
            accessibilityLabel={item.address ? `${item.name}, ${item.address}` : item.name}
          >
            <MapPin size={18} color={colors.primaryText} />
            <View style={styles.flex}>
              <Text style={type.bodyStrong} numberOfLines={1}>
                {item.name}
              </Text>
              {item.address ? (
                <Text style={type.caption} numberOfLines={2}>
                  {item.address}
                </Text>
              ) : null}
            </View>
            {picking === item.placeId ? <ActivityIndicator size="small" color={colors.primary} /> : null}
          </TouchableOpacity>
        ))}
        {typed.length >= 2 && !loading && !failed && results.length === 0 ? (
          <Text style={[type.caption, styles.note]}>Nothing on the map called “{typed}”.</Text>
        ) : null}

        {typed.length >= 4 ? (
          <TouchableOpacity
            style={[styles.option, styles.typed]}
            onPress={() => onPick({ venue: typed.slice(0, 120), place: null, localityId: undefined })}
            disabled={!!picking}
            accessibilityRole="button"
            accessibilityLabel={`Use ${typed} as typed`}
          >
            <PenLine size={18} color={colors.textSecondary} />
            <View style={styles.flex}>
              <Text style={type.bodyStrong} numberOfLines={1}>
                Use “{typed}”
              </Text>
              <Text style={type.caption}>Not on the map? Use the name as typed and choose the locality yourself.</Text>
            </View>
          </TouchableOpacity>
        ) : null}
      </View>
    </BottomSheet>
  );
};

const styles = createStyles(() => ({
  flex: { flex: 1 },
  field: { marginTop: spacing.lg },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: colors.text, marginBottom: spacing.sm },
  required: { color: colors.danger },
  box: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  boxError: { borderColor: colors.danger },
  placeholder: { fontSize: 15, color: colors.placeholder },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: spacing.xs },
  errorText: { ...type.caption, color: colors.danger, flex: 1 },
  helper: { ...type.caption, marginTop: spacing.xs },
  search: { marginBottom: spacing.md },
  listHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  note: { marginBottom: spacing.sm },
  list: { gap: spacing.sm },
  option: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  typed: { borderStyle: 'dashed' },
}));
