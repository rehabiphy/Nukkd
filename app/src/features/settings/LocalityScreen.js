import React, { useState } from 'react';
import { LocateFixed, MapPinCheck } from 'lucide-react-native';
import { AppHeader, DemoNotice, PrimaryButton, Screen, SecondaryButton, useAction, useRemote, useToast } from '../../core/components';
import { detectCity, openLocationSettings } from '../../core/location';
import { useNav } from '../../core/navigation/NavigationContext';
import { spacing, createStyles } from '../../core/theme';
import { profileRepository } from '../../data/repositories';
import { useAppState } from '../../data/store';
import { LocalityList } from '../common/LocalityList';

// Why the location could not be used.
const LOCATION_PROBLEMS = {
  denied: 'Location permission was not given. Allow it to find your neighbourhood.',
  blocked: 'Location is not allowed for Nukkd. Allow it in Settings.',
  off: "Your phone's location is switched off. Turn it on and try again.",
  unknown: "We couldn't tell where you are. Choose your area from the list.",
  error: "We couldn't find your area right now. Try again.",
};

// Change the neighbourhood the Feed, Activities, Events, Shops, Reuse and Meet
// show: found from the phone's location, or picked from the areas in your city.
export const LocalityScreen = () => {
  const nav = useNav();
  const state = useAppState();
  const toast = useToast();
  const { run, pending } = useAction();
  const located = useAction();
  const [finding, setFinding] = useState(false);
  const current = profileRepository.selectedLocality(state);
  const [selected, setSelected] = useState(current.id);
  const signedIn = profileRepository.isSignedIn(state);

  // The areas in the user's city, now that the server knows it.
  useRemote(() => profileRepository.loadLocalities(), [], { cached: true, silent: true });

  const useMyLocation = async () => {
    setFinding(true);
    const result = await detectCity();
    setFinding(false);
    if (result.status !== 'found') {
      toast.show(LOCATION_PROBLEMS[result.status] || LOCATION_PROBLEMS.error, 'error');
      if (result.status === 'blocked' || result.status === 'off') {
        openLocationSettings(result.status);
      }
      return;
    }
    const place = result.city;
    located.run(() => profileRepository.update({ city: place.city, state: place.state || '', area: place.area || '' }), {
      success: `Area set to ${[place.area, place.city].filter(Boolean).join(', ')}`,
      error: 'Could not save your area.',
      onSuccess: () => nav.goBack(),
    });
  };

  return (
    <Screen
      contentStyle={styles.content}
      header={<AppHeader title="Your locality" subtitle="Nukkd shows what's happening here" />}
      footer={
        <PrimaryButton
          label="Save locality"
          icon={MapPinCheck}
          disabled={!selected || selected === current.id}
          loading={pending}
          onPress={() =>
            run(() => profileRepository.setSelectedLocality(selected), {
              success: 'Locality updated',
              error: 'Could not change your locality.',
              onSuccess: () => nav.goBack(),
            })
          }
        />
      }
    >
      {signedIn ? (
        <SecondaryButton
          label={finding || located.pending ? 'Finding your area…' : 'Use my current location'}
          icon={LocateFixed}
          disabled={finding || located.pending}
          onPress={useMyLocation}
          style={styles.locate}
        />
      ) : null}
      <DemoNotice
        tone="success"
        style={styles.notice}
        text="Only the locality name is shown to neighbours. Your exact address and live location are never shared."
      />
      <LocalityList
        localities={state.localities}
        selectedId={selected}
        currentId={current.id}
        onSelect={setSelected}
        onWaitlist={(locality) => toast.show(`Thanks! We'll let you know when Nukkd opens in ${locality.name}.`)}
      />
    </Screen>
  );
};

const styles = createStyles(() => ({
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xxxl },
  locate: { marginBottom: spacing.md },
  notice: { marginBottom: spacing.lg },
}));
