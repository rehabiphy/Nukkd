import React, { useState } from 'react';
import { MapPinCheck } from 'lucide-react-native';
import { AppHeader, DemoNotice, PrimaryButton, Screen, useAction, useToast } from '../../core/components';
import { useNav } from '../../core/navigation/NavigationContext';
import { spacing, createStyles } from '../../core/theme';
import { profileRepository } from '../../data/repositories';
import { useAppState } from '../../data/store';
import { LocalityList } from '../common/LocalityList';

// Change the neighbourhood the Feed, Activities, Events, Shops, Market and Meet show.
export const LocalityScreen = () => {
  const nav = useNav();
  const state = useAppState();
  const toast = useToast();
  const { run, pending } = useAction();
  const current = profileRepository.selectedLocality(state);
  const [selected, setSelected] = useState(current.id);

  return (
    <Screen
      contentStyle={styles.content}
      header={<AppHeader title="Your locality" subtitle="Nukkd shows what's happening here" />}
      footer={
        <PrimaryButton
          label="Save locality" icon={MapPinCheck}
          disabled={selected === current.id}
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
  notice: { marginBottom: spacing.lg },
}));
