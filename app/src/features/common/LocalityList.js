import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { CircleCheck, Hourglass, MapPin, Rocket } from 'lucide-react-native';
import { AppImage, StatusPill } from '../../core/components';
import { colors, radius, spacing, type, createStyles } from '../../core/theme';

// Photo rows for choosing a neighbourhood. Pilot areas can be chosen;
// the others offer the waitlist. Used in onboarding and from Settings.
export const LocalityList = ({ localities, selectedId, currentId, onSelect, onWaitlist }) => (
  <View style={styles.list} accessibilityRole="radiogroup">
    {localities.map((locality) => {
      const selected = locality.id === selectedId;
      const live = locality.live !== false;
      let tag = null;
      if (locality.id === currentId) {
        tag = { label: 'Your area', tone: 'success', icon: CircleCheck };
      } else if (!live) {
        tag = { label: 'Join waitlist', tone: 'neutral', icon: Hourglass };
      } else if (selected) {
        tag = { label: locality.auto ? 'Selected' : 'Pilot area', tone: 'primary', icon: Rocket };
      }
      return (
        <TouchableOpacity
          key={locality.id}
          style={[styles.row, selected && styles.rowSelected]}
          onPress={() => (live ? onSelect(locality.id) : onWaitlist?.(locality))}
          activeOpacity={0.85}
          accessibilityRole="radio"
          accessibilityState={{ selected }}
          accessibilityLabel={live ? `${locality.name}, ${locality.city}` : `${locality.name}, coming soon. Join the waitlist.`}
        >
          <AppImage uri={locality.imageUri} icon={MapPin} style={styles.thumb} />
          <View style={styles.body}>
            <Text style={type.h3}>{locality.name}</Text>
            <Text style={type.caption}>
              {!live ? `${locality.city} · coming soon` : locality.auto ? locality.city : `${locality.city} · live now`}
            </Text>
          </View>
          {tag ? <StatusPill label={tag.label} icon={tag.icon} tone={tag.tone} /> : null}
        </TouchableOpacity>
      );
    })}
  </View>
);

const styles = createStyles(() => ({
  list: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
    paddingRight: spacing.md,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  rowSelected: { borderColor: colors.primary },
  thumb: { width: 56, height: 56, borderRadius: radius.md },
  body: { flex: 1, gap: 2 },
}));
