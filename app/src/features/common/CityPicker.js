import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Text, TouchableOpacity, View } from 'react-native';
import { Building2, Check, LocateFixed, MapPin, Settings } from 'lucide-react-native';
import { BottomSheet, GlobalSearchBar, SecondaryButton, TextButton } from '../../core/components';
import { colors, radius, spacing, type, createStyles } from '../../core/theme';
import { POPULAR_CITIES } from '../../data/catalog';
import { detectCity, openLocationSettings, sameCity, searchCities } from '../../core/location';

// Why the city could not be found, and what the main button then does.
const PROBLEMS = {
  denied: { text: 'Location permission was not given. Allow it, or choose your city from the list.', action: 'Use my location' },
  blocked: { text: 'Location is not allowed for Nukkd. Allow it in Settings, or choose your city.', action: 'Open settings', settings: true },
  off: { text: "Your phone's location is switched off. Turn it on, or choose your city.", action: 'Turn on location', settings: true },
  unknown: { text: "We couldn't tell which city you're in. Choose it from the list.", action: 'Try again' },
  error: { text: "We couldn't find your city right now. Try again, or choose it from the list.", action: 'Try again' },
};

// The user's city: found from the phone's location (when `autoDetect` and no
// city yet), with "Change" to pick any city instead. `value` is
// { city, state } or null; `onChange` gets the new { city, state }.
export const CityCard = ({ value, onChange, autoDetect = false, style }) => {
  const [status, setStatus] = useState('idle');
  const [detected, setDetected] = useState(false);
  const [open, setOpen] = useState(false);
  const mounted = useRef(true);
  const statusRef = useRef(status);
  statusRef.current = status;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const detect = useCallback(async () => {
    setStatus('detecting');
    const result = await detectCity();
    if (!mounted.current) {
      return;
    }
    setStatus(result.status);
    if (result.status === 'found') {
      setDetected(true);
      onChangeRef.current(result.city);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    if (autoDetect && !value?.city) {
      detect();
    }
    return () => {
      mounted.current = false;
    };
    // Detect once, when the card first shows.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Back from Settings with location turned on: try again by itself.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active' && PROBLEMS[statusRef.current]?.settings) {
        detect();
      }
    });
    return () => subscription.remove();
  }, [detect]);

  const choose = (place) => {
    setOpen(false);
    setDetected(false);
    setStatus('idle');
    onChange(place);
  };

  const detecting = status === 'detecting';
  const problem = !value?.city ? PROBLEMS[status] : null;

  return (
    <View style={[styles.card, style]}>
      <View style={styles.row}>
        <View style={styles.icon}>
          <MapPin size={20} color={colors.primaryText} />
        </View>
        <View style={styles.flex} accessibilityLiveRegion="polite">
          {detecting ? (
            <>
              <Text style={type.bodyStrong}>Finding your city…</Text>
              <Text style={type.caption}>Using your approximate location</Text>
            </>
          ) : value?.city ? (
            <>
              <Text style={type.h3}>{value.area ? `${value.area}, ${value.city}` : value.city}</Text>
              <Text style={type.caption}>
                {[value.state && value.state !== value.city ? value.state : null, detected ? 'Found from your location' : null]
                  .filter(Boolean)
                  .join(' · ') || 'Your city'}
              </Text>
            </>
          ) : (
            <>
              <Text style={type.bodyStrong}>Choose your city</Text>
              <Text style={type.caption}>{problem?.text || 'Use your location, or pick your city from the list.'}</Text>
            </>
          )}
        </View>
        {detecting ? <ActivityIndicator color={colors.primary} /> : null}
        {!detecting && value?.city ? <TextButton label="Change" onPress={() => setOpen(true)} /> : null}
      </View>

      {!detecting && !value?.city ? (
        <View style={styles.actions}>
          <SecondaryButton
            size="sm"
            style={styles.flex}
            icon={problem?.settings ? Settings : LocateFixed}
            label={problem?.action || 'Use my location'}
            onPress={() => (problem?.settings ? openLocationSettings(status) : detect())}
          />
          <SecondaryButton size="sm" variant="outline" style={styles.flex} icon={Building2} label="Choose city" onPress={() => setOpen(true)} />
        </View>
      ) : null}

      <CityPickerSheet
        visible={open}
        value={value}
        onClose={() => setOpen(false)}
        onChoose={choose}
        onUseLocation={() => {
          setOpen(false);
          detect();
        }}
      />
    </View>
  );
};

const matchesQuery = (place, query) => place.city.toLowerCase().includes(query.trim().toLowerCase());

// Search every Indian city by name; popular cities show before typing.
export const CityPickerSheet = ({ visible, value, onClose, onChoose, onUseLocation }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const latest = useRef(0);

  useEffect(() => {
    if (!visible) {
      setQuery('');
      setResults(null);
      setFailed(false);
    }
  }, [visible]);

  useEffect(() => {
    const q = query.trim();
    const request = ++latest.current;
    if (q.length < 2) {
      setResults(null);
      setLoading(false);
      return undefined;
    }
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const items = await searchCities(q);
        if (request === latest.current) {
          setResults(items);
          setFailed(false);
        }
      } catch (error) {
        if (request === latest.current) {
          // Offline or lookup down: the popular list still works.
          setResults(null);
          setFailed(true);
        }
      } finally {
        if (request === latest.current) {
          setLoading(false);
        }
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const searching = query.trim().length >= 2;
  const shown = results || (searching ? POPULAR_CITIES.filter((p) => matchesQuery(p, query)) : POPULAR_CITIES);

  return (
    <BottomSheet visible={visible} title="Choose your city" onClose={onClose}>
      <GlobalSearchBar value={query} onChangeText={setQuery} placeholder="Search any city in India" style={styles.search} />

      {onUseLocation ? (
        <TouchableOpacity style={styles.locate} onPress={onUseLocation} accessibilityRole="button">
          <LocateFixed size={18} color={colors.primaryText} />
          <Text style={[type.bodyStrong, styles.locateText]}>Use my current location</Text>
        </TouchableOpacity>
      ) : null}

      <View style={styles.listHeading}>
        <Text style={type.overline}>{searching ? 'CITIES' : 'POPULAR CITIES'}</Text>
        {loading ? <ActivityIndicator size="small" color={colors.primary} /> : null}
      </View>
      {failed ? <Text style={[type.caption, styles.note]}>City search isn't available right now. Showing popular cities.</Text> : null}

      <View style={styles.list} accessibilityRole="radiogroup">
        {shown.map((place) => {
          const selected = sameCity(place.city, value?.city) && (!value?.state || !place.state || place.state === value.state);
          return (
            <TouchableOpacity
              key={place.placeId || `${place.city}|${place.state}`}
              style={[styles.option, selected && styles.optionSelected]}
              onPress={() => onChoose({ city: place.city, state: place.state || '' })}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={place.state ? `${place.city}, ${place.state}` : place.city}
            >
              <View style={styles.flex}>
                <Text style={type.bodyStrong}>{place.city}</Text>
                {place.state && place.state !== place.city ? <Text style={type.caption}>{place.state}</Text> : null}
              </View>
              {selected ? <Check size={18} color={colors.primary} strokeWidth={2.6} /> : null}
            </TouchableOpacity>
          );
        })}
        {searching && !loading && shown.length === 0 ? (
          <Text style={[type.caption, styles.note]}>No city called “{query.trim()}”. Check the spelling.</Text>
        ) : null}
      </View>
    </BottomSheet>
  );
};

const styles = createStyles(() => ({
  flex: { flex: 1 },
  card: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.primaryBorder,
    backgroundColor: colors.surface,
    gap: spacing.md,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryTint,
  },
  actions: { flexDirection: 'row', gap: spacing.sm },
  search: { marginBottom: spacing.md },
  locate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.primaryTint,
    marginBottom: spacing.lg,
  },
  locateText: { color: colors.primaryText },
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
  optionSelected: { borderColor: colors.primary, backgroundColor: colors.primaryTint },
}));
