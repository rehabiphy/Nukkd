import React, { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import {
  Ban,
  Bell,
  BellRing,
  Building2,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  CircleQuestionMark,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Moon,
  Palette,
  ScrollText,
  Search,
  ShieldOff,
  Smartphone,
  Store,
  Sun,
  Shield,
  Tag,
  Trash2,
  User,
  UserCog,
  UserPlus,
  Users,
} from 'lucide-react-native';

const PREF_ICONS = {
  message: MessageCircle,
  comment: MessageSquare,
  listing: Tag,
  shop: Store,
  activity: CalendarDays,
  community: Users,
  connection: UserPlus,
};
import {
  AppHeader,
  Card,
  ConfirmDialog,
  DemoNotice,
  Divider,
  EmptyState,
  FormField,
  InfoRow,
  MenuGroup,
  MenuRow,
  OptionList,
  PrimaryButton,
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
import { useSession } from '../../core/session';
import { colors, darkColors, lightColors, radius, spacing, touchTarget, type, createStyles, useTheme } from '../../core/theme';
import { CONNECTION_PREFERENCES, NOTIFICATION_PREF_LABELS, VISIBILITY_OPTIONS } from '../../data/catalog';
import {
  connectionsRepository,
  moderationRepository,
  notificationsRepository,
  profileRepository,
} from '../../data/repositories';
import { useAppState } from '../../data/store';

// ---- Appearance ------------------------------------------------------------

const THEME_OPTIONS = [
  { id: 'system', label: 'System', icon: Smartphone, preview: [lightColors, darkColors] },
  { id: 'light', label: 'Light', icon: Sun, preview: [lightColors] },
  { id: 'dark', label: 'Dark', icon: Moon, preview: [darkColors] },
];

// A tiny drawing of a screen in the given palette(s): header bar, two cards.
const ThemePreview = ({ palettes }) => (
  <View style={styles.preview}>
    {palettes.map((p, index) => (
      <View key={index} style={[styles.previewHalf, { backgroundColor: p.background }]}>
        <View style={[styles.previewBar, { backgroundColor: p.surface }]} />
        <View style={[styles.previewCard, { backgroundColor: p.surface, borderColor: p.border }]}>
          <View style={[styles.previewDot, { backgroundColor: p.primary }]} />
          <View style={[styles.previewLine, { backgroundColor: p.skeleton }]} />
        </View>
        <View style={[styles.previewCard, { backgroundColor: p.surface, borderColor: p.border }]}>
          <View style={[styles.previewLine, { backgroundColor: p.skeleton }]} />
        </View>
      </View>
    ))}
  </View>
);

export const AppearancePicker = () => {
  const { preference, setPreference } = useTheme();
  return (
    <View style={styles.themeRow} accessibilityRole="radiogroup" accessibilityLabel="Appearance">
      {THEME_OPTIONS.map((option) => {
        const selected = option.id === preference;
        return (
          <TouchableOpacity
            key={option.id}
            style={[styles.themeOption, selected && styles.themeOptionSelected]}
            onPress={() => setPreference(option.id)}
            activeOpacity={0.8}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={`${option.label} theme`}
          >
            <ThemePreview palettes={option.preview} />
            <View style={styles.themeLabelRow}>
              <option.icon size={14} color={selected ? colors.primaryText : colors.textMuted} />
              <Text style={[styles.themeLabel, selected && styles.themeLabelSelected]}>{option.label}</Text>
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

// ---- Settings hub ----------------------------------------------------------

export const SettingsScreen = () => {
  const nav = useNav();
  const state = useAppState();
  const locality = profileRepository.selectedLocality(state);
  const me = profileRepository.me(state);
  const blocked = moderationRepository.blockedUsers(state).length;
  return (
    <Screen header={<AppHeader title="Settings" />}>
      <SectionHeading title="Appearance" icon={Palette} subtitle="System follows your phone's dark mode setting" style={styles.firstHeading} />
      <AppearancePicker />

      <MenuGroup title="ACCOUNT" style={styles.group}>
        <MenuRow icon={User} label="Edit profile" onPress={() => nav.navigate('EditProfile')} />
        <MenuRow icon={Building2} label="City" value={me?.city || 'Not set'} onPress={() => nav.navigate('City')} />
        <MenuRow icon={MapPin} label="Locality" value={locality.name} onPress={() => nav.navigate('Locality')} />
        <MenuRow icon={Mail} label="Sign-in details" onPress={() => nav.navigate('AccountSettings')} last />
      </MenuGroup>

      <MenuGroup title="PRIVACY AND SAFETY" style={styles.group}>
        <MenuRow icon={Lock} label="Privacy and visibility" onPress={() => nav.navigate('PrivacySettings')} />
        <MenuRow icon={Ban} label="Blocked people" value={String(blocked)} onPress={() => nav.navigate('PrivacySettings')} last />
      </MenuGroup>

      <MenuGroup title="NOTIFICATIONS" style={styles.group}>
        <MenuRow icon={Bell} label="Notification preferences" onPress={() => nav.navigate('NotificationPreferences')} last />
      </MenuGroup>

      <MenuGroup title="SUPPORT" style={styles.group}>
        <MenuRow icon={CircleQuestionMark} label="Help and guidelines" onPress={() => nav.navigate('HelpSupport')} last />
      </MenuGroup>

      <MenuGroup style={styles.group}>
        <MenuRow icon={Trash2} label="Delete account" destructive onPress={() => nav.navigate('DeleteAccount')} last />
      </MenuGroup>
      <Text style={[type.caption, styles.version]}>Nukkd</Text>
    </Screen>
  );
};

// ---- Privacy and visibility ------------------------------------------------

export const PrivacySettingsScreen = () => {
  const state = useAppState();
  const me = profileRepository.me(state);
  if (!me) {
    return (
      <Screen header={<AppHeader title="Privacy" />}>
        <EmptyState icon={Lock} title="Sign in to manage your privacy" />
      </Screen>
    );
  }
  return <PrivacySettings me={me} />;
};

const PrivacySettings = ({ me }) => {
  const state = useAppState();
  const { run, pending } = useAction();
  const blocked = moderationRepository.blockedUsers(state);
  const hidden = state.hiddenProfileIds.filter((id) => !state.blockedUserIds.includes(id));
  useRemote(() => Promise.all([moderationRepository.loadBlocked(), connectionsRepository.loadHidden()]), [], { cached: true });

  const save = (patch, success) => run(() => profileRepository.update(patch), { success, error: 'Could not save this setting.' });

  return (
    <Screen header={<AppHeader title="Privacy" subtitle="You decide what neighbours see" />}>
      <DemoNotice
        tone="success"
        style={styles.block}
        text="Nukkd never shows your exact position, address, phone number or email to other people. Only the locality name you choose is displayed."
      />

      <SectionHeading title="Who can find me in Meet" icon={Search} />
      <View style={styles.card}>
        <OptionList
          options={VISIBILITY_OPTIONS}
          value={me.visibility}
          onChange={(visibility) => save({ visibility }, 'Visibility updated')}
        />
      </View>

      <SectionHeading title="Connection requests" icon={UserPlus} />
      <View style={styles.card}>
        <OptionList
          options={CONNECTION_PREFERENCES}
          value={me.connectionPreference}
          onChange={(connectionPreference) => save({ connectionPreference }, 'Connection preference updated')}
        />
      </View>

      <SectionHeading title="Profile details" icon={User} />
      <Card style={styles.card}>
        <SwitchRow
          icon={MapPin}
          label="Show my locality on my profile"
          description={`When off, your profile says “Locality not shared” instead of “${profileRepository.localityName(state, me.localityId)}”.`}
          value={me.showLocality}
          onValueChange={(showLocality) =>
            save({ showLocality }, showLocality ? 'Your locality shows on your profile' : 'Your locality is hidden from your profile')
          }
        />
      </Card>

      <SectionHeading title={`Blocked people (${blocked.length})`} icon={Ban} />
      <Card style={styles.card}>
        {blocked.length === 0 ? (
          <Text style={type.body}>You have not blocked anyone. You can block someone from their profile or a conversation.</Text>
        ) : (
          blocked.map((user, index) => (
            <UserRow
              key={user.id}
              userId={user.id}
              caption="Blocked"
              last={index === blocked.length - 1}
              trailing={
                <SecondaryButton
                  size="sm"
                  label="Unblock"
                  icon={ShieldOff}
                  accessibilityLabel={`Unblock ${user.displayName}`}
                  disabled={pending}
                  onPress={() => run(() => moderationRepository.unblockUser(user.id), { success: `${user.displayName} is unblocked` })}
                />
              }
            />
          ))
        )}
      </Card>

      <SectionHeading title={`Hidden from my suggestions (${hidden.length})`} icon={EyeOff} />
      <Card style={styles.card}>
        {hidden.length === 0 ? (
          <Text style={type.body}>Profiles you hide in Meet appear here.</Text>
        ) : (
          hidden.map((userId) => (
            <UserRow
              key={userId}
              userId={userId}
              caption="Hidden"
              trailing={
                <TextButton
                  label="Show again"
                  icon={Eye}
                  onPress={() =>
                    run(() => connectionsRepository.unhideProfile(userId), { success: 'They can appear in your suggestions again' })
                  }
                />
              }
            />
          ))
        )}
      </Card>
    </Screen>
  );
};

// ---- Notification preferences ----------------------------------------------

export const NotificationPreferencesScreen = () => {
  const state = useAppState();
  const { run } = useAction();
  const prefs = notificationsRepository.prefs(state);
  const signedIn = !!state.currentUserId;
  useRemote(notificationsRepository.loadPrefs, [], { cached: true, enabled: signedIn });
  const setPref = (id, value) => run(() => notificationsRepository.setPref(id, value), { error: 'Could not save this preference.' });
  return (
    <Screen header={<AppHeader title="Notifications" subtitle="Choose what you hear about" />}>
      <DemoNotice
        tone="info"
        style={styles.block}
        text={
          signedIn
            ? 'Saved to your account. Your notifications list and phone alerts follow these choices.'
            : 'Sign in to choose what you hear about.'
        }
      />
      <Card style={styles.card}>
        <SwitchRow
          icon={BellRing}
          label="Push notifications"
          description="Master switch for alerts outside the app."
          value={prefs.push}
          onValueChange={(value) => setPref('push', value)}
        />
      </Card>
      <SectionHeading title="Tell me about" icon={Bell} />
      <Card style={styles.card}>
        {NOTIFICATION_PREF_LABELS.map((pref, index) => (
          <View key={pref.id}>
            {index > 0 ? <Divider /> : null}
            <SwitchRow
              icon={PREF_ICONS[pref.id]}
              label={pref.label}
              description={pref.description}
              value={prefs[pref.id]}
              onValueChange={(value) => setPref(pref.id, value)}
            />
          </View>
        ))}
      </Card>
    </Screen>
  );
};

// ---- Account ---------------------------------------------------------------

export const AccountSettingsScreen = () => {
  const nav = useNav();
  const { account, logout } = useSession();
  const [logoutOpen, setLogoutOpen] = useState(false);

  return (
    <Screen header={<AppHeader title="Account" subtitle="Sign-in details" />}>
      <SectionHeading title="Sign-in details" icon={KeyRound} />
      <Card style={styles.card}>
        {account.isGuest ? (
          <Text style={type.body}>You are browsing as a guest. Sign in to keep your profile across devices.</Text>
        ) : (
          <>
            <InfoRow icon={User} label="Name" value={account.fullName || 'Not set'} />
            <InfoRow icon={Mail} label="Email" value={account.email || 'Not set'} />
            <InfoRow icon={Shield} label="Phone" value={account.phone ? `+91 ${account.phone}` : 'Not set'} />
            <Text style={type.caption}>These are private and only used for signing in.</Text>
          </>
        )}
      </Card>

      <SectionHeading title="Account actions" icon={UserCog} />
      <Card style={[styles.card, styles.menu]}>
        <MenuRow icon={LogOut} label={account.isGuest ? 'Sign in' : 'Log out'} onPress={() => (account.isGuest ? logout() : setLogoutOpen(true))} last={account.isGuest} />
        {account.isGuest ? null : (
          <MenuRow
            icon={Trash2}
            label="Delete account"
            description="Permanently remove your account and content"
            destructive
            onPress={() => nav.navigate('DeleteAccount')}
            last
          />
        )}
      </Card>

      <ConfirmDialog
        visible={logoutOpen}
        title="Log out of Nukkd?"
        confirmLabel="Log out"
        onCancel={() => setLogoutOpen(false)}
        onConfirm={() => {
          setLogoutOpen(false);
          logout();
        }}
      />
    </Screen>
  );
};

// ---- Delete account --------------------------------------------------------

const DELETE_WORD = 'DELETE';

export const DeleteAccountScreen = () => {
  const { account, logout } = useSession();
  const { run, pending } = useAction();
  const [typed, setTyped] = useState('');
  const ready = typed.trim().toUpperCase() === DELETE_WORD;
  return (
    <Screen
      keyboard
      header={<AppHeader title="Delete account" subtitle="This can't be undone" />}
      footer={
        <PrimaryButton
          label="Delete my account"
          icon={Trash2}
          tone="danger"
          disabled={!ready || account.isGuest}
          loading={pending}
          onPress={() =>
            run(profileRepository.deleteAccount, {
              success: (message) => message,
              error: 'Could not delete your account.',
              onSuccess: () => logout(),
            })
          }
        />
      }
    >
      <Card style={styles.block}>
        <Text style={type.h3}>What gets deleted</Text>
        {['Your profile and photo', 'Your listings, posts and comments', 'Your messages and friends', 'Games and events you host'].map(
          (line) => (
            <View key={line} style={styles.guideline}>
              <Trash2 size={14} color={colors.danger} style={styles.guidelineIcon} />
              <Text style={[type.body, styles.flex]}>{line}</Text>
            </View>
          ),
        )}
      </Card>
      <View style={styles.block}>
        <FormField
          label={`Type ${DELETE_WORD} to confirm`}
          value={typed}
          onChangeText={setTyped}
          autoCapitalize="characters"
          placeholder={DELETE_WORD}
        />
      </View>
      <DemoNotice
        tone="danger"
        style={styles.block}
        text="Your account and everything listed above are removed straight away. This cannot be undone."
      />
    </Screen>
  );
};

// ---- Help and support ------------------------------------------------------

const FAQS = [
  {
    q: 'What can I do on Nukkd?',
    a: 'Nukkd has six tabs: Feed for neighbourhood updates and alerts, Activities for games to join, Events for things happening nearby, Shops for local stores, Market for buying and selling with neighbours, and Meet for finding people who share your interests.',
  },
  {
    q: 'Is my exact location shared?',
    a: 'No. Other people only see the locality name you choose, such as “Andheri West”. You can also hide your locality from your profile in Privacy settings.',
  },
  {
    q: 'How do I buy something safely?',
    a: 'Message the seller in the app, meet in a public place, and check the item before paying. Nukkd does not process payments.',
  },
  {
    q: 'How do I stop someone contacting me?',
    a: 'Open their profile or your conversation, tap the menu, and choose Block. You can also report them. Blocked people are listed in Privacy settings.',
  },
  {
    q: 'Who can see my profile?',
    a: 'You choose in Privacy settings: everyone on Nukkd, only people in your locality, or hidden from Meet. Your phone number and email are never shown.',
  },
];

const GUIDELINES = [
  'Be respectful. Harassment, hate speech and threats are not allowed.',
  'Describe items and activities honestly.',
  'Do not share other people’s private information.',
  'Meet is for friendly neighbourhood connections, not dating or solicitation.',
  'Report anything that looks unsafe or misleading.',
];

export const HelpSupportScreen = () => {
  const [open, setOpen] = useState(0);
  return (
    <Screen header={<AppHeader title="Help" subtitle="FAQs and community guidelines" />}>
      <SectionHeading title="Frequently asked questions" icon={CircleQuestionMark} />
      <Card style={[styles.card, styles.menu]}>
        {FAQS.map((faq, index) => {
          const expanded = open === index;
          const Chevron = expanded ? ChevronUp : ChevronDown;
          return (
            <View key={faq.q}>
              {index > 0 ? <Divider /> : null}
              <TouchableOpacity
                style={styles.faq}
                onPress={() => setOpen(expanded ? -1 : index)}
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                accessibilityLabel={faq.q}
              >
                <Text style={[type.bodyStrong, styles.flex]}>{faq.q}</Text>
                <Chevron size={18} color={colors.textMuted} />
              </TouchableOpacity>
              {expanded ? <Text style={[type.body, styles.answer]}>{faq.a}</Text> : null}
            </View>
          );
        })}
      </Card>

      <SectionHeading title="Community guidelines" icon={ScrollText} />
      <Card style={styles.card}>
        {GUIDELINES.map((line) => (
          <View key={line} style={styles.guideline}>
            <FileText size={14} color={colors.primaryText} style={styles.guidelineIcon} />
            <Text style={[type.body, styles.flex]}>{line}</Text>
          </View>
        ))}
      </Card>

      <DemoNotice
        style={styles.block}
        text="To flag a person, post, listing or shop, use Report from its menu. Our team reviews every report."
      />
    </Screen>
  );
};

const styles = createStyles(() => ({
  firstHeading: { marginTop: spacing.md },
  group: { marginHorizontal: spacing.lg, marginTop: spacing.xl },
  themeRow: { flexDirection: 'row', gap: spacing.md, paddingHorizontal: spacing.lg },
  themeOption: {
    flex: 1,
    padding: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: spacing.sm,
  },
  themeOptionSelected: { borderColor: colors.primary, backgroundColor: colors.primaryTint },
  preview: { height: 78, borderRadius: radius.md, overflow: 'hidden', flexDirection: 'row' },
  previewHalf: { flex: 1, padding: 6, gap: 5 },
  previewBar: { height: 10, borderRadius: 3 },
  previewCard: { height: 20, borderRadius: 4, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 4 },
  previewDot: { width: 8, height: 8, borderRadius: 4 },
  previewLine: { flex: 1, height: 4, borderRadius: 2 },
  themeLabelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingBottom: 2 },
  themeLabel: { ...type.label, color: colors.textSecondary },
  themeLabelSelected: { color: colors.primaryText, fontWeight: '800' },
  flex: { flex: 1 },
  block: { marginHorizontal: spacing.lg, marginTop: spacing.lg },
  card: { marginHorizontal: spacing.lg },
  menu: { paddingVertical: 0 },
  version: { textAlign: 'center', marginTop: spacing.xl },
  faq: { minHeight: touchTarget + 4, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  answer: { paddingBottom: spacing.md },
  guideline: { flexDirection: 'row', gap: spacing.sm, paddingVertical: spacing.xs },
  guidelineIcon: { marginTop: 4 },
}));
