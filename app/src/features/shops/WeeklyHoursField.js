import React, { useState } from 'react';
import { Switch, Text, TouchableOpacity, View } from 'react-native';
import { CircleAlert, Copy, Plus, X } from 'lucide-react-native';
import { BottomSheet, IconButton, PrimaryButton, TextButton } from '../../core/components';
import { colors, radius, spacing, type, createStyles } from '../../core/theme';
import {
  DAY_NAMES,
  DEFAULT_RANGE,
  MAX_RANGES_PER_DAY,
  MINUTES_IN_DAY,
  WEEK,
  formatTime,
} from '../../core/utils/hours';

const HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTES = [0, 15, 30, 45];

// A second range starts an hour after the last one ends, if the day has room.
const nextRange = (list) => {
  const last = list[list.length - 1];
  if (!last) {
    return DEFAULT_RANGE;
  }
  if (last.closesAt <= last.opensAt || last.closesAt > MINUTES_IN_DAY - 120) {
    return null;
  }
  const opensAt = last.closesAt + 60;
  return { opensAt, closesAt: Math.min(opensAt + 180, MINUTES_IN_DAY) };
};

// Opening hours like Google Business Profile: each day open or closed, with
// up to three time ranges (e.g. a lunch break). `days` is { 0: [ranges], ... }.
export const WeeklyHoursField = ({ days, onChange, error, note }) => {
  // The time being picked: { day, index, field: 'opensAt' | 'closesAt' }.
  const [picking, setPicking] = useState(null);

  const setDay = (day, list) => onChange({ ...days, [day]: list });

  // A day that opens copies the nearest open day before it, as most shops keep
  // the same hours all week.
  const toggleDay = (day, open) => {
    if (!open) {
      setDay(day, []);
      return;
    }
    const position = WEEK.indexOf(day);
    const before = [...WEEK.slice(0, position)].reverse().find((d) => days[d]?.length);
    const after = WEEK.slice(position + 1).find((d) => days[d]?.length);
    const source = days[before ?? after];
    setDay(day, source?.length ? source.map((r) => ({ ...r })) : [{ ...DEFAULT_RANGE }]);
  };

  const firstOpen = WEEK.find((d) => days[d]?.length);
  const copyToAll = () => {
    const source = days[firstOpen];
    onChange(Object.fromEntries(WEEK.map((d) => [d, days[d]?.length ? source.map((r) => ({ ...r })) : []])));
  };

  const updateTime = (minutes) => {
    const { day, index, field } = picking;
    setDay(
      day,
      days[day].map((r, i) => (i === index ? { ...r, [field]: minutes } : r)),
    );
    setPicking(null);
  };

  const pickedValue = picking ? days[picking.day][picking.index][picking.field] : 0;

  return (
    <View>
      {note ? (
        <View style={styles.note}>
          <Text style={type.caption}>Your hours were saved as text: “{note}”. Set them below so customers can see when you are open.</Text>
        </View>
      ) : null}

      {WEEK.map((day) => {
        const list = days[day] || [];
        const open = list.length > 0;
        const more = open && list.length < MAX_RANGES_PER_DAY ? nextRange(list) : null;
        return (
          <View key={day} style={styles.day}>
            <View style={styles.dayHeader}>
              <Text style={[type.bodyStrong, styles.flex]}>{DAY_NAMES[day]}</Text>
              <Text style={[type.caption, styles.dayState]}>{open ? 'Open' : 'Closed'}</Text>
              <Switch
                value={open}
                onValueChange={(value) => toggleDay(day, value)}
                trackColor={{ false: colors.borderStrong, true: colors.successFill }}
                thumbColor={colors.white}
                accessibilityLabel={`Open on ${DAY_NAMES[day]}`}
              />
            </View>
            {list.map((range, index) => (
              <View key={index} style={styles.rangeRow}>
                <TimeButton
                  caption="Opens at"
                  value={formatTime(range.opensAt)}
                  onPress={() => setPicking({ day, index, field: 'opensAt' })}
                  label={`${DAY_NAMES[day]} opens at ${formatTime(range.opensAt)}. Change.`}
                />
                <Text style={styles.dash}>–</Text>
                <TimeButton
                  caption={range.closesAt <= range.opensAt ? 'Closes (next day)' : 'Closes at'}
                  value={range.closesAt === MINUTES_IN_DAY ? 'Midnight' : formatTime(range.closesAt)}
                  onPress={() => setPicking({ day, index, field: 'closesAt' })}
                  label={`${DAY_NAMES[day]} closes at ${formatTime(range.closesAt)}. Change.`}
                />
                {list.length > 1 ? (
                  <IconButton
                    icon={X}
                    size={18}
                    color={colors.textSecondary}
                    label={`Remove ${DAY_NAMES[day]} hours ${index + 1}`}
                    onPress={() => setDay(day, list.filter((_, i) => i !== index))}
                  />
                ) : (
                  <View style={styles.removeSpace} />
                )}
              </View>
            ))}
            {more ? (
              <TextButton
                label={`Add hours on ${DAY_NAMES[day]}`}
                icon={Plus}
                onPress={() => setDay(day, [...list, more])}
                style={styles.addHours}
              />
            ) : null}
          </View>
        );
      })}

      {firstOpen !== undefined ? (
        <TextButton label={`Use ${DAY_NAMES[firstOpen]}'s hours on every open day`} icon={Copy} onPress={copyToAll} style={styles.copy} />
      ) : null}

      {error ? (
        <View style={styles.errorRow} accessibilityLiveRegion="polite">
          <CircleAlert size={13} color={colors.danger} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <TimeSheet
        visible={!!picking}
        title={picking ? `${picking.field === 'opensAt' ? 'Opens at' : 'Closes at'} · ${DAY_NAMES[picking.day]}` : ''}
        value={pickedValue}
        closing={picking?.field === 'closesAt'}
        onClose={() => setPicking(null)}
        onDone={updateTime}
      />
    </View>
  );
};

const TimeButton = ({ caption, value, onPress, label }) => (
  <TouchableOpacity style={styles.timeButton} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
    <Text style={styles.timeCaption}>{caption}</Text>
    <Text style={type.bodyStrong}>{value}</Text>
  </TouchableOpacity>
);

// Hour, minutes and AM/PM as taps, so no scrolling through a long list.
// For a closing time, 12 AM means midnight at the end of the day.
const TimeSheet = ({ visible, title, value, closing, onClose, onDone }) => {
  const [draft, setDraft] = useState(null);
  const current = draft ?? value;
  const h24 = Math.floor((current % MINUTES_IN_DAY) / 60);
  const hour12 = ((h24 + 11) % 12) + 1;
  const minute = current % 60;
  const pm = h24 >= 12;

  const compose = (next) => {
    const hour = next.hour12 ?? hour12;
    const mins = next.minute ?? minute;
    const isPm = next.pm ?? pm;
    const total = ((hour % 12) + (isPm ? 12 : 0)) * 60 + mins;
    setDraft(closing && total === 0 ? MINUTES_IN_DAY : total);
  };

  const close = () => {
    setDraft(null);
    onClose();
  };
  const done = () => {
    onDone(current);
    setDraft(null);
  };

  return (
    <BottomSheet
      visible={visible}
      title={title}
      onClose={close}
      footer={<PrimaryButton label={`Set ${current === MINUTES_IN_DAY ? 'midnight' : formatTime(current)}`} onPress={done} />}
    >
      <Text style={[type.label, styles.sheetLabel]}>Hour</Text>
      <View style={styles.grid}>
        {HOURS_12.map((h) => (
          <Choice key={h} label={String(h)} selected={h === hour12} onPress={() => compose({ hour12: h })} accessibilityLabel={`${h} o'clock`} />
        ))}
      </View>
      <Text style={[type.label, styles.sheetLabel]}>Minutes</Text>
      <View style={styles.grid}>
        {MINUTES.map((m) => (
          <Choice key={m} label={`:${String(m).padStart(2, '0')}`} selected={m === minute} onPress={() => compose({ minute: m })} accessibilityLabel={`${m} minutes`} />
        ))}
      </View>
      <View style={[styles.grid, styles.ampm]}>
        <Choice label="AM" selected={!pm} onPress={() => compose({ pm: false })} wide />
        <Choice label="PM" selected={pm} onPress={() => compose({ pm: true })} wide />
      </View>
      {closing ? <Text style={[type.caption, styles.sheetHint]}>12 AM closes at midnight. A time before opening means the next day.</Text> : null}
    </BottomSheet>
  );
};

const Choice = ({ label, selected, onPress, wide, accessibilityLabel }) => (
  <TouchableOpacity
    style={[styles.choice, wide && styles.choiceWide, selected && styles.choiceSelected]}
    onPress={onPress}
    accessibilityRole="button"
    accessibilityState={{ selected }}
    accessibilityLabel={accessibilityLabel || label}
  >
    <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{label}</Text>
  </TouchableOpacity>
);

const styles = createStyles(() => ({
  flex: { flex: 1 },
  note: { padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.warningTint, marginBottom: spacing.sm },
  day: { paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  dayHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 },
  dayState: { marginRight: spacing.xs },
  rangeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  timeButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
  },
  timeCaption: { fontSize: 11, fontWeight: '600', color: colors.textSecondary, marginBottom: 2 },
  dash: { color: colors.textSecondary },
  removeSpace: { width: 22 },
  addHours: { alignSelf: 'flex-start', marginTop: spacing.xs },
  copy: { alignSelf: 'flex-start', marginTop: spacing.md },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.sm },
  errorText: { fontSize: 13, color: colors.danger, flex: 1 },
  sheetLabel: { marginTop: spacing.sm, marginBottom: spacing.sm },
  sheetHint: { marginTop: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  ampm: { marginTop: spacing.lg },
  choice: {
    minWidth: 60,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  choiceWide: { flex: 1 },
  choiceSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  choiceText: { fontSize: 16, fontWeight: '600', color: colors.text },
  choiceTextSelected: { color: colors.onPrimary },
}));
