import React, { useState } from 'react';
import { Linking, Text, TouchableOpacity, View } from 'react-native';
import {
  Ban,
  CalendarCheck,
  CalendarX,
  Check,
  CircleCheck,
  Clock,
  Crown,
  EllipsisVertical,
  Flag,
  Gift,
  Megaphone,
  MessageCircle,
  Navigation,
  Pencil,
  Plus,
  Ticket,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react-native';
import {
  ActionMenu,
  AppHeader,
  Avatar,
  ButtonRow,
  Card,
  ConfirmDialog,
  DemoNotice,
  DetailList,
  EmptyState,
  HeroHeader,
  HeroIconButton,
  MapPreview,
  NotFoundGate,
  PrimaryButton,
  ProgressBar,
  ReportDialog,
  SaveButton,
  Screen,
  SecondaryButton,
  SectionHeading,
  StatusPill,
  UserRow,
  useAction,
  useRemote,
} from '../../core/components';
import { iconFor } from '../../core/modules';
import { useNav } from '../../core/navigation/NavigationContext';
import { colors, layout, spacing, type, createStyles } from '../../core/theme';
import { formatPrice, formatTime, formatWhen, pluralize } from '../../core/utils/format';
import { isGameCategory, labelFor } from '../../data/catalog';
import { activitiesRepository, inboxRepository, profileRepository } from '../../data/repositories';
import { useAppState } from '../../data/store';
import { googleMapsUrl, placeArea } from '../../core/location';

const MissingActivity = ({ remote }) => (
  <Screen header={<AppHeader title={remote?.status === 'loading' ? 'Loading' : 'Not found'} />}>
    <NotFoundGate remote={remote}>
      <EmptyState icon={CalendarX} title="This game or event is not available" message="It may have been removed by the organiser." />
    </NotFoundGate>
  </Screen>
);

// Loads one activity (and who's going) into the cache for a screen.
const useActivity = (activityId, { participants = false } = {}) => {
  const state = useAppState();
  const activity = activitiesRepository.getById(state, activityId);
  const remote = useRemote(() => activitiesRepository.loadOne(activityId), [activityId], {
    cached: !!activity,
    enabled: !!activityId,
  });
  useRemote(() => activitiesRepository.loadParticipants(activityId), [activityId], {
    cached: true,
    silent: !!activity,
    enabled: participants && !!activity,
  });
  return { state, activity, remote };
};

// Opens the chat with the organiser about this activity.
const useOrganiserChat = (activity, open) => {
  const { run, pending } = useAction();
  const start = () =>
    run(
      () =>
        inboxRepository.startConversation(activity.organiserId, {
          type: 'activity',
          id: activity.id,
          title: activity.title,
        }),
      { onSuccess: (conversationId) => open(conversationId) },
    );
  return { start, pending };
};

const PLAYER_SLOTS = 8;

// Avatars of who's in, then dashed "+" slots for the places still open.
const PlayerSlots = ({ users, capacity, onPress }) => {
  const shown = users.slice(0, PLAYER_SLOTS);
  const open = Math.max(0, Math.min(capacity, PLAYER_SLOTS) - shown.length);
  return (
    <TouchableOpacity style={styles.slots} onPress={onPress} accessibilityRole="button" accessibilityLabel={`View everyone going. ${users.length} of ${capacity}.`}>
      {shown.map((user) => (
        <Avatar key={user.id} name={user.displayName} uri={user.avatarUri} size={40} />
      ))}
      {Array.from({ length: open }).map((_, index) => (
        <View key={`open-${index}`} style={styles.slotOpen}>
          <Plus size={16} color={colors.textMuted} />
        </View>
      ))}
    </TouchableOpacity>
  );
};

export const ActivityDetailsScreen = ({ route }) => {
  const nav = useNav();
  const { run, pending } = useAction();
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [confirm, setConfirm] = useState(null);

  const { state, activity, remote } = useActivity(route.activityId, { participants: true });
  const chat = useOrganiserChat(activity || {}, (conversationId) => nav.navigate('Conversation', { conversationId }));
  if (!activity) {
    return <MissingActivity remote={remote} />;
  }

  const game = isGameCategory(activity.category);
  const organiser = activitiesRepository.isOrganiser(state, activity);
  const going = activitiesRepository.isGoing(state, activity.id);
  const full = activitiesRepository.isFull(state, activity);
  const count = activitiesRepository.goingCount(state, activity.id);
  const spots = activitiesRepository.spotsLeft(state, activity);
  const cancelled = activity.visibility === 'cancelled';
  const ended = activity.endAt < Date.now();
  const participants = activitiesRepository
    .participants(state, activity.id)
    .map((id) => profileRepository.getUser(state, id))
    .filter(Boolean);
  const host = profileRepository.getUser(state, activity.organiserId);

  const rsvp = () =>
    run(() => activitiesRepository.rsvp(activity.id), {
      success: game ? "You're in! See you there." : "You're going! See you there.",
      onSuccess: () => nav.navigate('RsvpConfirmation', { activityId: activity.id }),
    });

  const groupChat = chat.start;

  let footer;
  if (cancelled) {
    footer = <PrimaryButton label={`This ${game ? 'game' : 'event'} was cancelled`} icon={Ban} disabled />;
  } else if (ended) {
    footer = <PrimaryButton label={`This ${game ? 'game' : 'event'} has ended`} icon={Clock} disabled />;
  } else if (organiser) {
    footer = (
      <ButtonRow>
        <SecondaryButton label="Cancel" icon={X} tone="danger" onPress={() => setConfirm('cancelActivity')} style={layout.flex} />
        <PrimaryButton label="Edit" icon={Pencil} onPress={() => nav.navigate('ActivityForm', { activityId: activity.id })} style={layout.flex} />
      </ButtonRow>
    );
  } else if (going) {
    footer = (
      <ButtonRow>
        <SecondaryButton
          label="Can't make it"
          icon={CalendarX}
          accessibilityLabel="Cancel my RSVP"
          tone="danger"
          onPress={() => setConfirm('cancelRsvp')}
          style={layout.flex}
        />
        <SecondaryButton
          label={game ? 'Group chat' : 'Message host'}
          icon={MessageCircle}
          onPress={groupChat}
          disabled={chat.pending}
          style={layout.flex}
        />
      </ButtonRow>
    );
  } else if (full) {
    footer = <PrimaryButton label={game ? 'Game full' : 'Event full'} icon={Users} disabled accessibilityLabel="Activity full. RSVP is unavailable." />;
  } else if (game) {
    footer = (
      <ButtonRow>
        <PrimaryButton label="Join game" icon={UserPlus} onPress={rsvp} loading={pending} style={layout.flex} />
        <SecondaryButton label="Group chat" icon={MessageCircle} onPress={groupChat} disabled={chat.pending} style={layout.flex} />
      </ButtonRow>
    );
  } else {
    footer = (
      <ButtonRow>
        <PrimaryButton label="I'm going" icon={CalendarCheck} onPress={rsvp} loading={pending} style={layout.flex} />
        <SaveButton kind="activity" targetId={activity.id} variant="button" style={layout.flex} />
      </ButtonRow>
    );
  }

  const tags = [
    { label: labelFor('activityCategory', activity.category).split(' and ')[0], tone: 'neutral', icon: iconFor('activity', activity.category) },
    { label: activity.fee > 0 ? 'Paid' : 'Free', tone: activity.fee > 0 ? 'primary' : 'success', icon: activity.fee > 0 ? Ticket : Gift },
    cancelled ? { label: 'Cancelled', tone: 'danger', icon: Ban } : null,
    !cancelled && organiser ? { label: 'Hosting', tone: 'primary', icon: Megaphone } : null,
    !cancelled && going ? { label: "You're in", tone: 'success', icon: CircleCheck } : null,
    !cancelled && !going && !organiser
      ? { label: full ? 'Full' : `${pluralize(spots, 'spot')} left`, tone: full ? 'danger' : 'warning', icon: Users }
      : null,
  ].filter(Boolean);

  return (
    <Screen footer={footer}>
      <HeroHeader
        image={activity.coverUri}
        icon={iconFor('activity', activity.category)}
        label={`${activity.title} cover photo`}
        right={
          <>
            {game ? <SaveButton kind="activity" targetId={activity.id} floating style={styles.heroSave} /> : null}
            {organiser ? null : <HeroIconButton icon={EllipsisVertical} label="More options" onPress={() => setMenuOpen(true)} />}
          </>
        }
      />

      <View style={styles.body}>
        <View style={layout.wrap}>
          {tags.map((tag) => (
            <StatusPill key={tag.label} label={tag.label} tone={tag.tone} icon={tag.icon} />
          ))}
        </View>
        <Text style={[type.h1, styles.title]}>{activity.title}</Text>
        <Text style={[type.body, styles.description]}>{activity.description}</Text>
      </View>

      <DetailList
        style={styles.block}
        rows={[
          { label: 'When', value: formatWhen(activity.startAt), tone: 'primary' },
          { label: 'Until', value: formatTime(activity.endAt) },
          { label: 'Where', value: activity.venue },
          { label: 'Area', value: activity.place ? placeArea(activity.place) || activity.place.address : profileRepository.localityName(state, activity.localityId) },
          { label: game ? 'Players' : 'Going', value: `${count} of ${activity.capacity}` },
          { label: game ? 'Cost' : 'Entry', value: activity.fee > 0 ? `${formatPrice(activity.fee)} per person` : 'Free' },
          activity.registrationRequirements ? { label: 'Bring', value: activity.registrationRequirements } : null,
        ]}
      />

      <MapPreview label={activity.venue} style={styles.block} />
      {activity.place ? (
        <SecondaryButton
          label="Open in Google Maps"
          icon={Navigation}
          variant="outline"
          style={styles.block}
          onPress={() => Linking.openURL(googleMapsUrl(activity.place)).catch(() => {})}
        />
      ) : null}

      {activity.fee > 0 ? (
        <DemoNotice
          style={styles.block}
          title="How to pay"
          text={`Pay ${formatPrice(activity.fee)} to ${host?.displayName || 'the organiser'} at the venue. Nukkd does not collect or hold any money.`}
        />
      ) : null}

      <SectionHeading title={game ? 'Players' : "Who's going"} icon={Users} subtitle={`${count} of ${activity.capacity}${full ? ' · full' : ''}`} />
      <View style={layout.px}>
        <ProgressBar value={count} max={activity.capacity} style={styles.progress} />
        <PlayerSlots
          users={participants}
          capacity={activity.capacity}
          onPress={() => nav.navigate('ActivityParticipants', { activityId: activity.id })}
        />
      </View>

      <SectionHeading title={game ? 'Host' : 'Organiser'} icon={Crown} />
      <View style={layout.px}>
        <Card style={styles.hostInner}>
          <UserRow userId={activity.organiserId} caption={game ? 'Hosting this game' : 'Organiser'} />
        </Card>
      </View>

      <ActionMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        actions={[{ label: game ? 'Report game' : 'Report event', icon: Flag, destructive: true, onPress: () => setReportOpen(true) }]}
      />
      <ReportDialog visible={reportOpen} targetType="activity" targetId={activity.id} onClose={() => setReportOpen(false)} />
      <ConfirmDialog
        visible={confirm === 'cancelRsvp'}
        title="Cancel your RSVP?"
        message="Your place is released so someone else can join."
        confirmLabel="Cancel RSVP"
        cancelLabel="Keep it"
        destructive
        busy={pending}
        onCancel={() => setConfirm(null)}
        onConfirm={() =>
          run(() => activitiesRepository.cancelRsvp(activity.id), {
            success: 'RSVP cancelled',
            onSuccess: () => setConfirm(null),
          })
        }
      />
      <ConfirmDialog
        visible={confirm === 'cancelActivity'}
        title={`Cancel this ${game ? 'game' : 'event'}?`}
        message={
          count > 0
            ? `${pluralize(count, 'person', 'people')} ${count === 1 ? 'has' : 'have'} joined. Everyone going will be notified.`
            : 'No one has joined yet.'
        }
        confirmLabel="Cancel it"
        cancelLabel="Keep it"
        destructive
        busy={pending}
        onCancel={() => setConfirm(null)}
        onConfirm={() =>
          run(() => activitiesRepository.cancelActivity(activity.id), {
            success: game ? 'Game cancelled. Everyone going has been notified.' : 'Event cancelled. Everyone going has been notified.',
            onSuccess: () => setConfirm(null),
          })
        }
      />
    </Screen>
  );
};

// ---- RSVP confirmation -----------------------------------------------------

export const RsvpConfirmationScreen = ({ route }) => {
  const nav = useNav();
  const { activity, remote } = useActivity(route.activityId);
  const chat = useOrganiserChat(activity || {}, (conversationId) => nav.replace('Conversation', { conversationId }));
  if (!activity) {
    return <MissingActivity remote={remote} />;
  }

  const messageOrganiser = chat.start;

  const game = isGameCategory(activity.category);

  return (
    <Screen
      header={<AppHeader title={game ? "You're in!" : "You're going!"} />}
      footer={
        <View style={styles.confirmActions}>
          <PrimaryButton label="Done" icon={Check} onPress={nav.goBack} />
          <ButtonRow>
            <SecondaryButton label="My games" icon={Trophy} onPress={() => nav.replace('MyActivities')} style={layout.flex} />
            <SecondaryButton label={game ? 'Group chat' : 'Message host'} icon={MessageCircle} onPress={messageOrganiser} style={layout.flex} />
          </ButtonRow>
        </View>
      }
    >
      <View style={styles.confirmHero}>
        <View style={styles.confirmIcon}>
          <CircleCheck size={44} color={colors.success} />
        </View>
        <Text style={[type.h1, styles.center]}>See you there</Text>
        <Text style={[type.body, styles.center]}>Your place at “{activity.title}” is saved.</Text>
      </View>

      <DetailList
        style={styles.card}
        rows={[
          { label: 'When', value: formatWhen(activity.startAt), tone: 'primary' },
          { label: 'Where', value: activity.venue },
          { label: 'Cost', value: activity.fee > 0 ? `${formatPrice(activity.fee)} at the venue` : 'Free' },
          { label: 'Bring', value: activity.registrationRequirements || 'Nothing in particular' },
        ]}
      />
    </Screen>
  );
};

// ---- Participants ----------------------------------------------------------

export const ActivityParticipantsScreen = ({ route }) => {
  const { state, activity, remote } = useActivity(route.activityId, { participants: true });
  if (!activity) {
    return <MissingActivity remote={remote} />;
  }
  const participants = activitiesRepository.participants(state, activity.id);

  return (
    <Screen header={<AppHeader title="Who's going" subtitle={`${participants.length} of ${activity.capacity} · ${activity.title}`} />}>
      <SectionHeading title="Host" icon={Crown} style={styles.firstHeading} />
      <Card style={styles.listCard}>
        <UserRow userId={activity.organiserId} caption="Organiser" />
      </Card>
      {participants.length === 0 ? (
        <EmptyState compact icon={Users} title="No one has joined yet" message="People who join will appear here." />
      ) : (
        <>
          <SectionHeading title="Going" icon={Users} />
          <Card style={styles.listCard}>
            {participants.map((userId, index) => (
              <UserRow key={userId} userId={userId} last={index === participants.length - 1} />
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
};

const styles = createStyles(() => ({
  body: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
  title: { marginTop: spacing.md },
  description: { marginTop: spacing.sm },
  block: { marginHorizontal: spacing.lg, marginTop: spacing.lg },
  card: { marginHorizontal: spacing.lg, marginTop: spacing.lg },
  listCard: { marginHorizontal: spacing.lg, paddingVertical: spacing.xs },
  firstHeading: { marginTop: spacing.md },
  heroSave: { position: 'relative', top: 0, right: 0 },
  progress: { marginBottom: spacing.md },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  slotOpen: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hostInner: { paddingVertical: spacing.xs },
  center: { textAlign: 'center' },
  confirmHero: { alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.xxl, paddingTop: spacing.xxxl },
  confirmIcon: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.successTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  confirmActions: { gap: spacing.md },
}));
