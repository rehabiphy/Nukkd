import React, { useState } from 'react';
import { Check } from 'lucide-react-native';
import { AppHeader, DemoNotice, PrimaryButton, Screen, useAction } from '../../core/components';
import { useNav } from '../../core/navigation/NavigationContext';
import { spacing, createStyles } from '../../core/theme';
import { profileRepository } from '../../data/repositories';
import { useAppState } from '../../data/store';
import { CityCard } from '../common/CityPicker';
import { cityLabel } from '../../core/location';

// Settings > City: find the city again from the phone's location, or pick
// another one. Saved to the profile.
export const CityScreen = () => {
  const nav = useNav();
  const state = useAppState();
  const { run, pending } = useAction();
  const me = profileRepository.me(state);
  const saved = me?.city ? { city: me.city, state: me.state || '' } : null;
  const [city, setCity] = useState(saved);
  const unchanged = !city || (city.city === saved?.city && (city.state || '') === (saved?.state || ''));

  return (
    <Screen
      contentStyle={styles.content}
      header={<AppHeader title="Your city" subtitle="Saved to your profile" />}
      footer={
        <PrimaryButton
          label="Save city"
          icon={Check}
          disabled={unchanged}
          loading={pending}
          onPress={() =>
            run(() => profileRepository.update({ city: city.city, state: city.state || '' }), {
              success: `City set to ${cityLabel(city)}`,
              error: 'Could not save your city.',
              onSuccess: () => nav.goBack(),
            })
          }
        />
      }
    >
      <CityCard value={city} onChange={setCity} autoDetect={!saved} style={styles.card} />
      <DemoNotice
        tone="success"
        text="Your location is only used to find your city. Neighbours never see your exact position or address."
      />
    </Screen>
  );
};

const styles = createStyles(() => ({
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xxxl },
  card: { marginBottom: spacing.lg },
}));
