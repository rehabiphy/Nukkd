import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import {
  Check,
  EyeOff,
  Filter,
  MessageCircle,
  Send,
  Shield,
  Sparkles,
  UserCheck,
  UserRoundCheck,
  UserSearch,
  Users,
  X,
} from 'lucide-react-native';
import {
  AppHeader,
  Badge,
  ButtonRow,
  Card,
  CategoryChip,
  EmptyState,
  GlobalSearchBar,
  IconButton,
  Loadable,
  LocalProfileCard,
  NotFoundGate,
  PrimaryButton,
  Screen,
  SecondaryButton,
  SectionHeading,
  TextButton,
  UserRow,
  useAction,
  useRemote,
  DemoNotice,
  HeaderAction,
} from '../../core/components';
import { iconFor } from '../../core/modules';
import { useNav } from '../../core/navigation/NavigationContext';
import { useSession } from '../../core/session';
import { colors, layout, spacing, type, createStyles } from '../../core/theme';
import { pluralize } from '../../core/utils/format';
import { INTERESTS, VISIBILITY_OPTIONS, labelFor } from '../../data/catalog';
import { connectionsRepository, inboxRepository, profileRepository } from '../../data/repositories';
import { useAppState } from '../../data/store';
import { ProfileButton } from '../common/HeaderBits';
import { InviteCard } from '../referrals/ReferralScreens';

// ---- Meet tab: landing and discovery feed --------------------------------------------

export const MeetLocalsScreen = ({ route }) => {
  const nav = useNav();
  const state = useAppState();
  const { logout } = useSession();
  const [query, setQuery] = useState('');
  const [interestIds, setInterestIds] = useState(route.interestId ? [route.interestId] : []);

  const signedIn = profileRepository.isSignedIn(state);
  const me = profileRepository.me(state) || { visibility: 'everyone', interests: [] };
  const hidden = me.visibility === 'hidden';
  const people = connectionsRepository.discover(state, { query, interestIds });
  const requests = connectionsRepository.list(state);
  const remote = useRemote(
    () => connectionsRepository.loadDiscover({ query, interestIds }),
    [query, interestIds.join(','), state.selectedLocalityId],
    { cached: state.discoverIds.length > 0, enabled: signedIn && !hidden },
  );
  // Keeps the "Friends · 2" request count current.
  useRemote(() => connectionsRepository.loadList(), [], { cached: true, silent: true, enabled: signedIn });
  const visibilityLabel = VISIBILITY_OPTIONS.find((o) => o.id === me.visibility)?.label;

  // Filters start with the interests the user has, then the rest.
  const orderedInterests = [
    ...INTERESTS.filter((i) => (me.interests || []).includes(i.id)),
    ...INTERESTS.filter((i) => !(me.interests || []).includes(i.id)),
  ];

  const toggleInterest = (id) =>
    setInterestIds((current) => (current.includes(id) ? current.filter((i) => i !== id) : [...current, id]));

  return (
    <Screen
      header={
        <AppHeader
          title="Meet"
          subtitle="Neighbours who share your interests"
          right={
            <>
              <HeaderAction
                label={requests.incoming.length > 0 ? `Friends · ${requests.incoming.length}` : 'Friends'}
                icon={UserCheck}
                accessibilityLabel={
                  requests.incoming.length > 0 ? `Connections and requests, ${requests.incoming.length} unread` : 'Connections and requests'
                }
                onPress={() => nav.navigate('Connections')}
              />
              <ProfileButton />
            </>
          }
        />
      }
    >
      <Card style={styles.privacy}>
        <Text style={type.h3}>How it works</Text>
        {[
          'Only your locality is shown, never your address or live location.',
          `You choose who can find you. Right now: ${visibilityLabel}.`,
          'Connect first, then chat. Block or report anyone, any time.',
        ].map((line) => (
          <View key={line} style={styles.checkRow}>
            <View style={styles.check}>
              <Check size={13} color={colors.success} strokeWidth={3} />
            </View>
            <Text style={[type.body, layout.flex]}>{line}</Text>
          </View>
        ))}
        <TextButton label="Privacy and visibility settings" icon={Shield} onPress={() => nav.navigate('PrivacySettings')} style={styles.privacyLink} />
      </Card>

      {!signedIn ? (
        <EmptyState
          icon={UserSearch}
          title="Sign in to meet neighbours"
          message="Meet needs an account, so everyone you see has chosen to be found."
          actionLabel="Sign in"
          onAction={logout}
        />
      ) : hidden ? (
        <EmptyState
          icon={EyeOff}
          title="Your profile is hidden"
          message="Discovery works both ways. Make your profile visible to browse and connect with people nearby."
          actionLabel="Change visibility"
          onAction={() => nav.navigate('PrivacySettings')}
        />
      ) : (
        <>
          <View style={[layout.px, styles.search]}>
            <GlobalSearchBar value={query} onChangeText={setQuery} placeholder="Search people by name or bio" />
          </View>

          <SectionHeading
            title="Filter by interest"
            icon={Filter}
            actionLabel={interestIds.length > 0 ? 'Clear' : undefined}
            onAction={() => setInterestIds([])}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={layout.hScroll}>
            {orderedInterests.map((interest) => (
              <CategoryChip
                key={interest.id}
                label={interest.label}
                icon={iconFor('interest', interest.id)}
                selected={interestIds.includes(interest.id)}
                onPress={() => toggleInterest(interest.id)}
              />
            ))}
          </ScrollView>

          <View style={[layout.px, styles.groupsLink]}>
            <SecondaryButton label="Groups for your interests" icon={Users} onPress={() => nav.navigate('Groups', { sharedOnly: true })} />
          </View>

          <SectionHeading title={`Suggested locals (${people.length})`} icon={Sparkles} />
          <Loadable remote={remote}>
            {people.length === 0 ? (
              <EmptyState
                icon={UserSearch}
                title="No one matches yet"
                message="Try fewer interest filters, or switch locality from the Feed."
                actionLabel={interestIds.length > 0 || query ? 'Clear filters' : undefined}
                onAction={() => {
                  setInterestIds([]);
                  setQuery('');
                }}
              />
            ) : (
              <View style={layout.list}>
                {people.map((user) => (
                  <LocalProfileCard key={user.id} user={user} />
                ))}
              </View>
            )}
          </Loadable>
          <DemoNotice
            style={styles.safety}
            text="Meet new people in public places first. If anyone makes you uncomfortable, block or report them from their profile."
          />
        </>
      )}
    </Screen>
  );
};

// ---- Connections and request states ----------------------------------------

export const ConnectionsScreen = () => {
  const nav = useNav();
  const state = useAppState();
  const { run } = useAction();
  const { incoming, outgoing, connected } = connectionsRepository.list(state);
  const nameOf = (userId) => profileRepository.getUser(state, userId)?.displayName || 'this person';
  const remote = useRemote(() => connectionsRepository.loadList(), [], {
    cached: incoming.length + outgoing.length + connected.length > 0,
    enabled: profileRepository.isSignedIn(state),
  });

  const message = (userId) =>
    run(() => inboxRepository.startConversation(userId), {
      onSuccess: (conversationId) => nav.navigate('Conversation', { conversationId }),
    });

  const empty = incoming.length + outgoing.length + connected.length === 0;

  return (
    <Screen header={<AppHeader title="Friends" subtitle={`${pluralize(connected.length, 'friend')} nearby`} />}>
      <InviteCard />
      {empty && remote.status !== 'ready' ? (
        <NotFoundGate remote={remote} />
      ) : empty ? (
        <EmptyState
          icon={UserSearch}
          title="No connections yet"
          message="Invite friends with your code, or find people nearby who share your interests."
          actionLabel="Find people"
          onAction={() => nav.switchTab('meet')}
        />
      ) : null}

      {incoming.length > 0 ? (
        <>
          <View style={[layout.row, styles.heading]}>
            <Text style={type.h2}>Requests for you</Text>
            <Badge count={incoming.length} />
          </View>
          {incoming.map((userId) => (
            <Card key={userId} style={styles.card}>
              <UserRow
                userId={userId}
                caption={`${pluralize(connectionsRepository.sharedInterests(state, userId).length, 'shared interest')}`}
              />
              <ButtonRow>
                <SecondaryButton
                  label="Decline"
                  icon={X}
                  style={layout.flex}
                  onPress={() => run(() => connectionsRepository.decline(userId), { success: 'Request declined' })}
                />
                <PrimaryButton
                  label="Accept"
                  icon={Check}
                  style={layout.flex}
                  onPress={() =>
                    run(() => connectionsRepository.accept(userId), { success: `You are now connected with ${nameOf(userId)}` })
                  }
                />
              </ButtonRow>
            </Card>
          ))}
        </>
      ) : null}

      {outgoing.length > 0 ? (
        <>
          <SectionHeading title="Requests you sent" icon={Send} />
          <Card style={styles.listCard}>
            {outgoing.map((userId) => (
              <UserRow
                key={userId}
                userId={userId}
                caption="Waiting for a response"
                trailing={
                  <TextButton
                    label="Cancel"
                    icon={X}
                    tone="danger"
                    onPress={() => run(() => connectionsRepository.cancelRequest(userId), { success: 'Request cancelled' })}
                  />
                }
              />
            ))}
          </Card>
        </>
      ) : null}

      {connected.length > 0 ? (
        <>
          <SectionHeading title="Friends nearby" icon={UserRoundCheck} />
          <Card style={styles.listCard}>
            {connected.map((userId) => (
              <UserRow
                key={userId}
                userId={userId}
                caption={connectionsRepository
                  .sharedInterests(state, userId)
                  .map((id) => labelFor('interest', id))
                  .join(', ')}
                trailing={<IconButton icon={MessageCircle} label={`Message ${nameOf(userId)}`} color={colors.primaryText} onPress={() => message(userId)} />}
              />
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
};

const styles = createStyles(() => ({
  privacy: { marginHorizontal: spacing.lg, marginTop: spacing.sm, gap: spacing.sm },
  checkRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  check: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.successTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  safety: { marginHorizontal: spacing.lg, marginTop: spacing.xl },
  privacyLink: { alignSelf: 'flex-start', paddingHorizontal: 0, minHeight: 36 },
  search: { marginTop: spacing.lg },
  groupsLink: { marginTop: spacing.lg },
  heading: { paddingHorizontal: spacing.lg, marginTop: spacing.xxl, marginBottom: spacing.md },
  card: { marginHorizontal: spacing.lg, marginBottom: spacing.md },
  listCard: { marginHorizontal: spacing.lg, paddingVertical: spacing.xs },
}));
