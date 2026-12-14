import React, { useState } from 'react';
import { Share, Text, View } from 'react-native';
import {
  Award,
  Blocks,
  Check,
  Crown,
  Gift,
  Handshake,
  Hourglass,
  ListChecks,
  Lock,
  Share2,
  Sparkles,
  TicketCheck,
  Trophy,
  UserRoundPlus,
  Users,
} from 'lucide-react-native';
import {
  AppHeader,
  BottomSheet,
  Card,
  CategoryChip,
  EmptyState,
  FormField,
  Loadable,
  NotFoundGate,
  PrimaryButton,
  ProgressBar,
  Screen,
  SecondaryButton,
  SectionHeading,
  SwitchRow,
  TextButton,
  UserRow,
  useAction,
  useRemote,
} from '../../core/components';
import { useNav } from '../../core/navigation/NavigationContext';
import { colors, layout, radius, spacing, type, createStyles } from '../../core/theme';
import { formatDate, pluralize } from '../../core/utils/format';
import { inviteMessage, profileRepository, referralsRepository } from '../../data/repositories';
import { useAppState } from '../../data/store';

// Refer & Grow: invite neighbours with your code. A referral counts once the
// new member completes their profile and does something on Nukkd. Badges are
// recognition only; there is no cash, coins or points.

export const BADGE_ICONS = {
  first_connector: Handshake,
  neighbourhood_connector: Users,
  community_builder: Blocks,
  local_champion: Trophy,
  nukkd_ambassador: Crown,
};

export const badgeIcon = (id) => BADGE_ICONS[id] || Award;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// "2026-12" -> "December 2026"
export const monthLabel = (key) => {
  const [year, month] = String(key || '').split('-').map(Number);
  return MONTHS[month - 1] ? `${MONTHS[month - 1]} ${year}` : '';
};

// The month before "2027-01" is "2026-12".
export const previousMonth = (key) => {
  const [year, month] = key.split('-').map(Number);
  return month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, '0')}`;
};

// Where one of your referrals stands, in a few words.
export const REFERRAL_STEP_LABELS = {
  profile: 'Joined · needs to finish their profile',
  activity: 'Joined · waiting for their first post, listing or RSVP',
  held: 'Being checked by the Nukkd team',
  successful: 'Successful referral',
  rejected: 'Did not count',
};

const shareInvite = (summary) => Share.share({ message: inviteMessage(summary) }).catch(() => {});

// ---- Your code, on Friends and on Refer & Grow ---------------------------------------

const CodeBox = ({ code }) => (
  <View style={styles.codeBox} accessible accessibilityLabel={`Your referral code: ${code.split('').join(' ')}`}>
    <Text style={type.caption}>Your referral code</Text>
    <Text style={styles.code} selectable>
      {code}
    </Text>
  </View>
);

// A short version for the Friends screen, leading to Refer & Grow.
export const InviteCard = () => {
  const nav = useNav();
  const state = useAppState();
  const summary = referralsRepository.summary(state);
  useRemote(() => referralsRepository.loadSummary(), [], {
    cached: !!summary,
    silent: true,
    enabled: profileRepository.isSignedIn(state),
  });
  if (!summary) {
    return null;
  }
  return (
    <Card style={styles.inviteCard}>
      <View style={[layout.row, styles.titleRow]}>
        <View style={styles.titleIcon}>
          <Gift size={18} color={colors.primaryText} />
        </View>
        <Text style={[type.h3, layout.flex]}>Invite friends to Nukkd</Text>
      </View>
      <Text style={type.body}>Friends who sign up with your code are added to your Friends straight away.</Text>
      <CodeBox code={summary.code} />
      <PrimaryButton label="Share invite" icon={Share2} onPress={() => shareInvite(summary)} />
      <TextButton
        label={summary.stats.successful > 0 ? `Refer & Grow · ${pluralize(summary.stats.successful, 'successful referral')}` : 'Refer & Grow: badges and leaderboard'}
        icon={Award}
        onPress={() => nav.navigate('ReferAndGrow')}
        style={styles.centerLink}
      />
    </Card>
  );
};

// ---- Refer & Grow ----------------------------------------------------------------------

const Stat = ({ value, label }) => (
  <View style={styles.stat} accessible accessibilityLabel={`${value} ${label}`}>
    <Text style={styles.statValue}>{value}</Text>
    <Text style={[type.caption, styles.centerText]}>{label}</Text>
  </View>
);

const BadgeTile = ({ badge }) => {
  const Icon = badge.earned ? badgeIcon(badge.id) : Lock;
  return (
    <View
      style={[styles.badge, badge.earned && styles.badgeEarned]}
      accessible
      accessibilityLabel={
        badge.earned ? `${badge.name} badge, earned ${formatDate(badge.earnedAt)}` : `${badge.name} badge, ${pluralize(badge.threshold, 'successful referral')} needed`
      }
    >
      <View style={[styles.badgeIcon, badge.earned && styles.badgeIconEarned]}>
        <Icon size={22} color={badge.earned ? colors.onPrimary : colors.textMuted} />
      </View>
      <Text style={[type.label, styles.centerText]} numberOfLines={2}>
        {badge.name}
      </Text>
      <Text style={[type.caption, styles.centerText]}>{badge.earned ? formatDate(badge.earnedAt) : pluralize(badge.threshold, 'referral')}</Text>
    </View>
  );
};

export const ReferAndGrowScreen = () => {
  const nav = useNav();
  const state = useAppState();
  const { run, pending } = useAction();
  const [redeeming, setRedeeming] = useState(false);
  const summary = referralsRepository.summary(state);
  const remote = useRemote(() => referralsRepository.loadSummary(), [], {
    cached: !!summary,
    enabled: profileRepository.isSignedIn(state),
  });
  const preview = referralsRepository.leaderboard(state);
  useRemote(() => referralsRepository.loadLeaderboard(), [summary?.leaderboardOptIn], {
    cached: !!preview,
    silent: true,
    enabled: !!summary,
  });

  if (!summary) {
    return (
      <Screen header={<AppHeader title="Refer & Grow" subtitle="Bring your neighbours to Nukkd" />}>
        <NotFoundGate remote={remote} />
      </Screen>
    );
  }

  const { stats, next } = summary;
  const toggleLeaderboard = (optIn) =>
    run(() => referralsRepository.setLeaderboardOptIn(optIn), {
      success: optIn ? 'You will appear on the leaderboard' : 'You are no longer shown on the leaderboard',
    });

  return (
    <Screen header={<AppHeader title="Refer & Grow" subtitle="Bring your neighbours to Nukkd" />}>
      <Card style={styles.block}>
        <Text style={type.h2}>Invite friends and neighbours</Text>
        <Text style={type.body}>
          Share your link on WhatsApp, Instagram or SMS. Anyone who signs up with your code is added to your Friends straight away.
        </Text>
        <CodeBox code={summary.code} />
        <PrimaryButton label="Share referral link" icon={Share2} onPress={() => shareInvite(summary)} />
        <Text style={[type.caption, styles.centerText]} selectable>
          {summary.link}
        </Text>
      </Card>

      <Card style={[styles.block, styles.statsRow]}>
        <Stat value={stats.invited} label="Total invites" />
        <Stat value={stats.successful} label="Successful" />
        <Stat value={stats.pending} label="Pending" />
      </Card>

      <SectionHeading title="My badges" icon={Award} />
      <View style={[layout.px, styles.badges]}>
        {summary.badges.map((badge) => (
          <BadgeTile key={badge.id} badge={badge} />
        ))}
      </View>
      <Card style={[styles.block, styles.gapTop]}>
        {next ? (
          <>
            <Text style={type.bodyStrong}>{`${pluralize(next.remaining, 'more successful referral')} to ${next.name}`}</Text>
            <ProgressBar value={next.threshold - next.remaining} max={next.threshold} />
          </>
        ) : (
          <Text style={type.bodyStrong}>You have every badge. Thank you for growing your neighbourhood!</Text>
        )}
        <Text style={type.caption}>Badges are for recognition only. They cannot be exchanged for money, coins or credits.</Text>
      </Card>

      <SectionHeading
        title="Monthly leaderboard"
        icon={Trophy}
        actionLabel="See all"
        onAction={() => nav.navigate('Leaderboard')}
      />
      <Card style={styles.block}>
        <LeaderboardPreview board={preview} />
        <SwitchRow
          label="Show me on the leaderboard"
          description="Only your name and photo are shown. Off unless you turn it on."
          value={!!summary.leaderboardOptIn}
          disabled={pending}
          onValueChange={toggleLeaderboard}
        />
      </Card>

      <SectionHeading title="How a referral counts" icon={ListChecks} />
      <Card style={styles.block}>
        {[
          'Your friend signs up with your code or link.',
          'They verify their email and finish their profile: name, 3 interests and their city.',
          'They do something on Nukkd: post, comment, list an item, host or join a game or event, write a review or open a shop.',
        ].map((line, index) => (
          <View key={line} style={styles.stepRow}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>{index + 1}</Text>
            </View>
            <Text style={[type.body, layout.flex]}>{line}</Text>
          </View>
        ))}
        <Text style={type.caption}>
          Installing the app alone does not count. Each person can be referred once, and you cannot refer yourself. Referrals that look unusual are checked by the Nukkd team first.
        </Text>
      </Card>

      <SectionHeading title={`My referrals (${summary.referrals.length})`} icon={UserRoundPlus} />
      <Loadable remote={remote}>
        {summary.referrals.length === 0 ? (
          <EmptyState icon={Sparkles} title="No referrals yet" message="Share your link. Friends who join with it show up here." />
        ) : (
          <Card style={styles.listCard}>
            {summary.referrals.map((referral, index) => (
              <UserRow
                key={referral.id}
                userId={referral.user.id}
                caption={REFERRAL_STEP_LABELS[referral.step] || referral.step}
                last={index === summary.referrals.length - 1}
                trailing={
                  referral.status === 'successful' ? (
                    <Check size={18} color={colors.success} accessibilityLabel="Successful" />
                  ) : referral.status === 'rejected' ? null : (
                    <Hourglass size={18} color={colors.textMuted} accessibilityLabel="Pending" />
                  )
                }
              />
            ))}
          </Card>
        )}
      </Loadable>

      {summary.canRedeem ? (
        <View style={[layout.px, styles.gapTop]}>
          <SecondaryButton label="Have a friend's invite code?" icon={TicketCheck} onPress={() => setRedeeming(true)} />
        </View>
      ) : null}
      <RedeemCodeSheet visible={redeeming} onClose={() => setRedeeming(false)} />
    </Screen>
  );
};

const LeaderboardPreview = ({ board }) => {
  if (!board) {
    return <Text style={type.caption}>Loading this month's leaderboard…</Text>;
  }
  const top = board.entries.slice(0, 3);
  return (
    <View style={styles.previewList}>
      <Text style={type.caption}>
        {`${monthLabel(board.month)} · ${board.scope === 'city' && board.city ? board.city : 'Everywhere'}`}
      </Text>
      {top.length === 0 ? (
        <Text style={type.body}>No one is on the board yet this month. Be the first!</Text>
      ) : (
        top.map((entry) => <LeaderRow key={entry.user.id} entry={entry} />)
      )}
      <Text style={type.caption}>
        {board.me.rank
          ? `You are #${board.me.rank} with ${pluralize(board.me.count, 'successful referral')} this month.`
          : `You have ${pluralize(board.me.count, 'successful referral')} this month.`}
      </Text>
    </View>
  );
};

const LeaderRow = ({ entry, last = true }) => (
  <View style={styles.leaderRow}>
    <View style={[styles.rank, entry.rank <= 3 && styles.rankTop]}>
      <Text style={[styles.rankText, entry.rank <= 3 && styles.rankTextTop]}>{entry.rank}</Text>
    </View>
    <View style={layout.flex}>
      <UserRow
        userId={entry.user.id}
        caption={entry.badge ? entry.badge.name : 'Neighbour'}
        last={last}
        trailing={<Text style={styles.leaderCount}>{entry.count}</Text>}
      />
    </View>
  </View>
);

// ---- Leaderboard -------------------------------------------------------------------------

export const LeaderboardScreen = () => {
  const state = useAppState();
  const { run, pending } = useAction();
  const [month, setMonth] = useState(undefined);
  const [scope, setScope] = useState(undefined);
  const board = referralsRepository.leaderboard(state, { month, scope });
  const current = referralsRepository.leaderboard(state);
  const summary = referralsRepository.summary(state);
  const remote = useRemote(() => referralsRepository.loadLeaderboard({ month, scope }), [month, scope, summary?.leaderboardOptIn], {
    cached: !!board,
  });
  const me = profileRepository.me(state);
  const thisMonth = current?.month;
  const shownScope = board?.scope || scope;
  const optIn = board?.me.optIn ?? summary?.leaderboardOptIn ?? false;

  return (
    <Screen header={<AppHeader title="Leaderboard" subtitle="NUKKD Neighbourhood Champions" />}>
      <View style={[layout.px, styles.chips]}>
        <CategoryChip label="This month" selected={!month} onPress={() => setMonth(undefined)} />
        {thisMonth ? (
          <CategoryChip label={monthLabel(previousMonth(thisMonth))} selected={!!month} onPress={() => setMonth(previousMonth(thisMonth))} />
        ) : null}
      </View>
      <View style={[layout.px, styles.chips]}>
        {me?.city ? <CategoryChip label={me.city} selected={shownScope === 'city'} onPress={() => setScope('city')} /> : null}
        <CategoryChip label="Everywhere" selected={shownScope === 'all'} onPress={() => setScope('all')} />
      </View>

      <Card style={styles.block}>
        <SwitchRow
          label="Show me on the leaderboard"
          description="Only your name and photo are shown."
          value={!!optIn}
          disabled={pending || !summary}
          onValueChange={(value) => run(() => referralsRepository.setLeaderboardOptIn(value))}
        />
        {board ? (
          <Text style={type.caption}>
            {board.me.rank
              ? `You are #${board.me.rank} with ${pluralize(board.me.count, 'successful referral')}.`
              : `You have ${pluralize(board.me.count, 'successful referral')} in ${monthLabel(board.month)}.`}
          </Text>
        ) : null}
      </Card>

      <SectionHeading title={board ? monthLabel(board.month) : 'Top referrers'} icon={Trophy} />
      <Loadable remote={remote}>
        {!board || board.entries.length === 0 ? (
          <EmptyState icon={Trophy} title="No one here yet" message="Successful referrals this month put people on the board. Share your link to be the first." />
        ) : (
          <Card style={styles.listCard}>
            {board.entries.map((entry, index) => (
              <LeaderRow key={entry.user.id} entry={entry} last={index === board.entries.length - 1} />
            ))}
          </Card>
        )}
      </Loadable>
      <Text style={[type.caption, styles.footnote]}>
        Only people who chose to appear are listed. A referral counts in the month it became successful.
      </Text>
    </Screen>
  );
};

// ---- Entering a friend's code after signing up ------------------------------------------

export const RedeemCodeSheet = ({ visible, onClose }) => {
  const { run, pending } = useAction();
  const [code, setCode] = useState('');
  const [error, setError] = useState(null);

  const close = () => {
    setCode('');
    setError(null);
    onClose();
  };

  const submit = () => {
    if (!code.trim()) {
      setError('Enter the code your friend shared.');
      return;
    }
    run(() => referralsRepository.redeem(code), {
      success: (friend) => `You are now friends with ${friend.displayName}`,
      onSuccess: close,
      onFieldErrors: (errors) => setError(errors.code || null),
    });
  };

  return (
    <BottomSheet
      visible={visible}
      title="Enter an invite code"
      onClose={close}
      footer={<PrimaryButton label="Add friend" icon={Check} loading={pending} onPress={submit} />}
    >
      <FormField
        label="Invite code"
        value={code}
        onChangeText={(value) => {
          setCode(value);
          setError(null);
        }}
        error={error}
        helper="You can enter one code, in your first week on Nukkd."
        placeholder="For example AB3K9Q"
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={9}
        returnKeyType="done"
        onSubmitEditing={submit}
      />
    </BottomSheet>
  );
};

const styles = createStyles(() => ({
  block: { marginHorizontal: spacing.lg, marginTop: spacing.sm, gap: spacing.md },
  inviteCard: { marginHorizontal: spacing.lg, marginTop: spacing.sm, gap: spacing.md },
  titleRow: { gap: spacing.sm },
  titleIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeBox: {
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.primaryBorder,
    backgroundColor: colors.primaryTint,
  },
  code: { fontSize: 26, fontWeight: '800', letterSpacing: 6, color: colors.primaryText, marginTop: spacing.xs },
  centerText: { textAlign: 'center' },
  centerLink: { alignSelf: 'center', minHeight: 36 },
  gapTop: { marginTop: spacing.md },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around', gap: spacing.sm, marginTop: spacing.md },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { fontSize: 24, fontWeight: '800', color: colors.text },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  badge: {
    width: '31%',
    flexGrow: 1,
    alignItems: 'center',
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    opacity: 0.75,
  },
  badgeEarned: { opacity: 1, borderColor: colors.primaryBorder, backgroundColor: colors.primaryTint },
  badgeIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.skeleton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeIconEarned: { backgroundColor: colors.primary },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  stepNumber: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNumberText: { fontSize: 12, fontWeight: '800', color: colors.primaryText },
  listCard: { marginHorizontal: spacing.lg, paddingVertical: spacing.xs },
  previewList: { gap: spacing.xs },
  leaderRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rank: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankTop: { backgroundColor: colors.primary, borderColor: colors.primary },
  rankText: { fontSize: 13, fontWeight: '800', color: colors.textSecondary },
  rankTextTop: { color: colors.onPrimary },
  leaderCount: { fontSize: 18, fontWeight: '800', color: colors.primaryText, minWidth: 28, textAlign: 'right' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  footnote: { marginHorizontal: spacing.lg, marginTop: spacing.lg, textAlign: 'center' },
}));
