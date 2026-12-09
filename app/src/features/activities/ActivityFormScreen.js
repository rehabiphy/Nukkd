import React, { useMemo, useState } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { CalendarPlus, CalendarX, Check, MapPinned, Send } from 'lucide-react-native';
import {
  AppHeader,
  DemoNotice,
  EmptyState,
  FormField,
  FormSection,
  ImagePickerField,
  MapPreview,
  NotFoundGate,
  PrimaryButton,
  Screen,
  SelectField,
  StepperField,
  useAction,
  useRemote,
  useToast,
} from '../../core/components';
import { useNav } from '../../core/navigation/NavigationContext';
import { colors, radius, spacing, type, createStyles } from '../../core/theme';
import { formatDayDate, formatTimeRange } from '../../core/utils/format';
import { maxLength, minLength, numeric, required, validate } from '../../core/utils/validation';
import { ACTIVITY_CATEGORIES, isGameCategory } from '../../data/catalog';

const GAME_CATEGORIES = ACTIVITY_CATEGORIES.filter((c) => isGameCategory(c.id)).map((c) => ({ ...c, label: c.id === 'fitness' ? 'Fitness' : c.label }));
const EVENT_CATEGORIES = ACTIVITY_CATEGORIES.filter((c) => !isGameCategory(c.id));
const PRICING = [
  { id: 'free', label: 'Free' },
  { id: 'paid', label: 'Paid' },
];
import { activitiesRepository, profileRepository } from '../../data/repositories';
import { getState, useAppState } from '../../data/store';
import { placeArea } from '../../core/location';
import { VenuePicker } from '../common/VenuePicker';

const DAY = 24 * 3600000;
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAYS_AHEAD = 21;

const TIME_SLOTS = [];
for (let minutes = 6 * 60; minutes <= 21 * 60; minutes += 30) {
  const hour = Math.floor(minutes / 60);
  const label = `${hour % 12 === 0 ? 12 : hour % 12}:${minutes % 60 === 0 ? '00' : '30'} ${hour < 12 ? 'AM' : 'PM'}`;
  TIME_SLOTS.push({ id: String(minutes), label });
}

const DURATIONS = [
  { id: '60', label: '1 hr' },
  { id: '90', label: '1.5 hrs' },
  { id: '120', label: '2 hrs' },
  { id: '180', label: '3 hrs' },
  { id: '300', label: '5 hrs' },
];

const startOfDay = (timestamp) => {
  const d = new Date(timestamp);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

export const toTimestamps = ({ day, startMinutes, durationMinutes }) => {
  const startAt = day + Number(startMinutes) * 60000;
  return { startAt, endAt: startAt + Number(durationMinutes) * 60000 };
};

export const ACTIVITY_RULES = {
  title: [required('Give the activity a title.'), minLength(5), maxLength(80)],
  category: [required('Choose a category.')],
  description: [required('Describe the activity.'), minLength(20, 'Add a little more detail (at least 20 characters).')],
  day: [required('Choose a date.')],
  startMinutes: [
    required('Choose a start time.'),
    (value, values) =>
      values.day != null && toTimestamps(values).startAt <= Date.now() ? 'The start time must be in the future.' : null,
  ],
  venue: [required('Search for the venue on the map, or type its name.'), minLength(4)],
  // A place picked from the map sets the locality; a typed venue needs one.
  localityId: [(value, values) => (!values.place && !value ? 'Choose a locality.' : null)],
  capacity: [numeric({ min: 2, max: 500, integer: true, message: 'Capacity must be between 2 and 500.' })],
  fee: [numeric({ min: 0, max: 100000, message: 'Enter a valid fee, or 0 for free.' })],
};

const DayPicker = ({ value, onChange, error }) => {
  const days = useMemo(() => {
    const today = startOfDay(Date.now());
    return Array.from({ length: DAYS_AHEAD }, (_, index) => today + index * DAY);
  }, []);
  return (
    <View style={styles.field}>
      <Text style={type.label}>
        Date<Text style={{ color: colors.danger }}> *</Text>
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.days}>
        {days.map((day, index) => {
          const date = new Date(day);
          const selected = day === value;
          return (
            <TouchableOpacity
              key={day}
              style={[styles.day, selected && styles.daySelected]}
              onPress={() => onChange(day)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={formatDayDate(day)}
            >
              <Text style={[type.caption, selected && styles.dayTextSelected]}>{index === 0 ? 'Today' : DAY_NAMES[date.getDay()]}</Text>
              <Text style={[type.h3, selected && styles.dayTextSelected]}>{date.getDate()}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
};

const toForm = (activity) => {
  if (!activity) {
    return {
      title: '',
      category: null,
      description: '',
      day: null,
      startMinutes: null,
      durationMinutes: '60',
      venue: '',
      place: null,
      localityId: getState().selectedLocalityId,
      capacity: 10,
      fee: '0',
      registrationRequirements: '',
      images: [],
    };
  }
  const start = new Date(activity.startAt);
  return {
    title: activity.title,
    category: activity.category,
    description: activity.description,
    day: startOfDay(activity.startAt),
    startMinutes: String(start.getHours() * 60 + start.getMinutes()),
    durationMinutes: String(Math.round((activity.endAt - activity.startAt) / 60000)),
    venue: activity.venue,
    place: activity.place || null,
    localityId: activity.localityId,
    capacity: activity.capacity,
    fee: String(activity.fee),
    registrationRequirements: activity.registrationRequirements,
    images: activity.coverUri ? [activity.coverUri] : [],
  };
};

// Server field names -> this form's fields.
const SERVER_FIELDS = { startAt: 'startMinutes', endAt: 'durationMinutes', coverUri: 'images' };
const toFormErrors = (fieldErrors) =>
  Object.fromEntries(Object.entries(fieldErrors).map(([field, message]) => [SERVER_FIELDS[field] || field, message]));

export const ActivityFormScreen = ({ route }) => {
  const state = useAppState();
  const editing = route.activityId ? activitiesRepository.getById(state, route.activityId) : null;
  const remote = useRemote(() => activitiesRepository.loadOne(route.activityId), [route.activityId], {
    cached: !!editing,
    enabled: !!route.activityId,
  });
  if (route.activityId && !editing) {
    return (
      <Screen header={<AppHeader title="Edit" />}>
        <NotFoundGate remote={remote}>
          <EmptyState icon={CalendarX} title="This game or event is not available" message="It may have been removed." />
        </NotFoundGate>
      </Screen>
    );
  }
  return <ActivityForm route={route} editing={editing} />;
};

const ActivityForm = ({ route, editing }) => {
  const nav = useNav();
  const state = useAppState();
  const toast = useToast();
  const { run, pending } = useAction();
  const going = editing ? activitiesRepository.goingCount(state, editing.id) : 0;
  const kind = editing ? (isGameCategory(editing.category) ? 'game' : 'event') : route.kind || 'event';
  const game = kind === 'game';
  const noun = game ? 'game' : 'event';

  const [form, setForm] = useState(() => toForm(editing));
  const [pricing, setPricing] = useState(() => (Number(toForm(editing).fee) > 0 ? 'paid' : 'free'));
  const [errors, setErrors] = useState({});

  const set = (field) => (value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const durations = DURATIONS.some((d) => d.id === form.durationMinutes)
    ? DURATIONS
    : [...DURATIONS, { id: form.durationMinutes, label: `${form.durationMinutes} min` }];
  const timeSlots = !form.startMinutes || TIME_SLOTS.some((s) => s.id === form.startMinutes)
    ? TIME_SLOTS
    : [...TIME_SLOTS, { id: form.startMinutes, label: 'Current time' }];

  const me = profileRepository.me(state);

  // A place from the map brings its locality; a typed venue keeps the chosen one.
  const pickVenue = ({ venue, place, localityId }) => {
    setForm((f) => ({ ...f, venue, place, ...(place ? { localityId } : {}) }));
    setErrors((e) => ({ ...e, venue: undefined, localityId: undefined }));
  };

  const preview = form.day != null && form.startMinutes != null ? toTimestamps(form) : null;

  const submit = () => {
    const values = pricing === 'free' ? { ...form, fee: '0' } : form;
    const result = validate(ACTIVITY_RULES, values);
    if (pricing === 'paid' && !(Number(values.fee) > 0)) {
      result.errors.fee = 'Enter the price per person, or choose Free.';
      result.isValid = false;
    }
    if (editing && Number(form.capacity) < going) {
      result.errors.capacity = `${going} people have already RSVPed. Capacity cannot be lower than that.`;
      result.isValid = false;
    }
    setErrors(result.errors);
    if (!result.isValid) {
      toast.show('Fix the highlighted fields to continue.', 'error');
      return;
    }
    const payload = { ...values, ...toTimestamps(values), coverUri: values.images[0] || null };
    const onFieldErrors = (fieldErrors) => setErrors((e) => ({ ...e, ...toFormErrors(fieldErrors) }));
    if (editing) {
      run(() => activitiesRepository.update(editing.id, payload), {
        success: game ? 'Game updated' : 'Event updated',
        onFieldErrors,
        onSuccess: () => nav.goBack(),
      });
    } else {
      run(() => activitiesRepository.create(payload), {
        success: game ? 'Game posted. Neighbours can join now.' : 'Event created',
        onFieldErrors,
        onSuccess: (activity) => nav.replace('ActivityDetails', { activityId: activity.id }),
      });
    }
  };

  return (
    <Screen
      keyboard
      header={
        <AppHeader
          title={editing ? `Edit ${noun}` : game ? 'New game' : 'Create event'}
          subtitle={game ? 'Find players near you' : 'Bring the neighbourhood together'}
        />
      }
      footer={
        <PrimaryButton
          label={editing ? 'Save changes' : game ? 'Post game' : 'Create event'}
          icon={editing ? Check : game ? Send : CalendarPlus}
          onPress={submit}
          loading={pending}
        />
      }
    >
      <FormSection>
        <SelectField
          label={game ? 'Sport' : 'Type of event'}
          required
          options={game ? GAME_CATEGORIES : EVENT_CATEGORIES}
          iconKind="activity"
          value={form.category}
          onChange={set('category')}
          error={errors.category}
        />
        <FormField
          label="Title"
          required
          value={form.title}
          onChangeText={set('title')}
          error={errors.title}
          placeholder={game ? 'e.g. Sunday cricket, need 3 more' : 'e.g. Colony cultural evening'}
          maxLength={80}
        />
        <FormField
          label="Description"
          required
          multiline
          value={form.description}
          onChangeText={set('description')}
          error={errors.description}
          placeholder={game ? 'Format, level, and anything players should know' : 'What will happen, who it suits, and what to expect'}
          maxLength={600}
        />
      </FormSection>

      <FormSection title="When">
        <DayPicker value={form.day} onChange={set('day')} error={errors.day} />
        <SelectField label="Start time" required options={timeSlots} value={form.startMinutes} onChange={set('startMinutes')} error={errors.startMinutes} />
        <SelectField
          label="Duration"
          options={durations}
          value={form.durationMinutes}
          onChange={set('durationMinutes')}
          helper={preview ? `${formatDayDate(preview.startAt)}, ${formatTimeRange(preview.startAt, preview.endAt)}` : undefined}
        />
      </FormSection>

      <FormSection title="Where">
        <VenuePicker
          label={game ? 'Ground or court' : 'Venue'}
          required
          value={{ venue: form.venue, place: form.place }}
          onChange={pickVenue}
          error={errors.venue}
          city={me?.city}
          placeholder={game ? 'Search a ground, court or park' : 'Search a hall, park or venue'}
          helper="Use a public place, not a home address."
        />
        <MapPreview label={form.venue.trim() || 'Pick a public place'} style={styles.map} />
        {form.place ? (
          <View style={styles.areaRow} accessibilityLiveRegion="polite">
            <MapPinned size={18} color={colors.primaryText} />
            <View style={styles.flex}>
              <Text style={type.label}>Locality</Text>
              <Text style={type.body}>{placeArea(form.place) || 'From the map'}</Text>
            </View>
          </View>
        ) : (
          <SelectField
            label="Locality"
            required
            options={state.localities.map((l) => ({ id: l.id, label: l.name }))}
            value={form.localityId}
            onChange={set('localityId')}
            error={errors.localityId}
          />
        )}
      </FormSection>

      <FormSection title={game ? 'Players' : 'Tickets'}>
        <StepperField
          label={game ? 'Players needed' : 'How many can come'}
          value={Number(form.capacity)}
          onChange={set('capacity')}
          min={2}
          max={500}
          unit={game ? 'players' : 'people'}
          presets={game ? [4, 6, 10, 12, 22] : [10, 20, 50, 100, 200]}
          error={errors.capacity}
        />
        <SelectField label={game ? 'Cost to play' : 'Entry'} options={PRICING} value={pricing} onChange={setPricing} />
        {pricing === 'paid' ? (
          <FormField
            label="Price per person"
            required
            prefix="₹"
            keyboardType="number-pad"
            value={form.fee === '0' ? '' : form.fee}
            onChangeText={set('fee')}
            error={errors.fee}
            placeholder="100"
          />
        ) : null}
        <FormField
          label={pricing === 'paid' ? 'How to pay and what to bring' : 'What to bring'}
          multiline
          value={form.registrationRequirements}
          onChangeText={set('registrationRequirements')}
          placeholder={pricing === 'paid' ? 'e.g. Pay the organiser at the door, cash or UPI' : 'Anything people should bring or know'}
          maxLength={200}
        />
        {pricing === 'paid' ? (
          <DemoNotice
            style={styles.noticeInline}
            title="Payments"
            text="Nukkd does not collect money. People pay you directly, so say how in the note above."
          />
        ) : null}
      </FormSection>

      <FormSection title="Cover photo">
        <ImagePickerField label={null} images={form.images} onChange={set('images')} max={1} helper="A photo of the place helps people find it." />
      </FormSection>

    </Screen>
  );
};

const styles = createStyles(() => ({
  flex: { flex: 1 },
  map: { marginTop: spacing.md },
  areaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.primaryTint,
  },
  noticeInline: { marginTop: spacing.md },
  field: { marginTop: spacing.lg },
  days: { gap: spacing.sm, paddingTop: spacing.sm },
  day: {
    width: 58,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
  daySelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayTextSelected: { color: colors.onPrimary },
  error: { ...type.caption, color: colors.danger, marginTop: spacing.xs },
}));
