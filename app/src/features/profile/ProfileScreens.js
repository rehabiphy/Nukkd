import React, { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import {
  Bookmark,
  CalendarDays,
  Camera,
  Check,
  Eye,
  Gift,
  LogOut,
  MapPin,
  MessagesSquare,
  Moon,
  Pencil,
  Plus,
  Settings,
  Star,
  Store,
  Sun,
  Tag,
  UserCheck,
} from 'lucide-react-native';
import {
  AppHeader,
  Avatar,
  ButtonRow,
  Card,
  ConfirmDialog,
  Divider,
  EmptyState,
  FormField,
  FormSection,
  IconButton,
  Loadable,
  MenuRow,
  MultiSelectField,
  PostCard,
  PrimaryButton,
  RatingStars,
  ReviewItem,
  Screen,
  SecondaryButton,
  SelectField,
  useAction,
  useRemote,
  useToast,
  HeaderAction,
  MenuGroup,
} from '../../core/components';
import { useNav } from '../../core/navigation/NavigationContext';
import { useSession } from '../../core/session';
import { colors, layout, radius, spacing, type, createStyles, useTheme } from '../../core/theme';
import { pluralize } from '../../core/utils/format';
import { maxLength, minItems, minLength, required, validate } from '../../core/utils/validation';
import { INTERESTS } from '../../data/catalog';
import {
  activitiesRepository,
  communityRepository,
  connectionsRepository,
  listingsRepository,
  profileRepository,
  shopsRepository,
} from '../../data/repositories';
import { useAppState } from '../../data/store';
import { CityCard } from '../common/CityPicker';
import { cityLabel } from '../../core/location';

// ---- My profile (tab) ------------------------------------------------------

const APPEARANCE_LABELS = { system: 'Same as device', light: 'Light', dark: 'Dark' };

const Stat = ({ value, label, onPress }) => (
  <TouchableOpacity style={styles.stat} onPress={onPress} accessibilityRole="button" accessibilityLabel={`${value} ${label}`}>
    <Text style={styles.statValue}>{value}</Text>
    <Text style={type.caption}>{label}</Text>
  </TouchableOpacity>
);

export const ProfileScreen = () => {
  const nav = useNav();
  const state = useAppState();
  const { account, logout } = useSession();
  const { preference, isDark } = useTheme();
  const [logoutOpen, setLogoutOpen] = useState(false);
  const { run } = useAction();

  const me = profileRepository.me(state);
  const meId = me?.id;

  // The same city card as sign-up: a new city is saved to the profile at once.
  const saveCity = (place) =>
    // With a neighbourhood (found from location) the area changes too.
    run(() => profileRepository.update({ city: place.city, state: place.state || '', area: place.area || '' }), {
      success: place.area ? `Area set to ${place.area}, ${place.city}` : `City set to ${cityLabel(place)}`,
      error: 'Could not save your city.',
    });

  // Counts and badges for everything that is mine, refreshed on each visit.
  useRemote(
    () =>
      Promise.allSettled([
        listingsRepository.loadMine(),
        communityRepository.load({ authorId: meId }),
        activitiesRepository.loadMine(),
        shopsRepository.loadMine(),
        connectionsRepository.loadList(),
        profileRepository.loadReviews(meId),
      ]),
    [meId],
    { cached: true, silent: true, enabled: !!meId },
  );

  if (!me) {
    return (
      <Screen
        header={
          <AppHeader
            title="Profile"
            right={<IconButton icon={Settings} label="Settings" size={20} filled onPress={() => nav.navigate('Settings')} />}
          />
        }
      >
        <EmptyState
          icon={UserCheck}
          title="Sign in to set up your profile"
          message="You are browsing as a guest. Sign in to post, sell, join games and message neighbours."
          actionLabel="Sign in"
          onAction={logout}
        />
      </Screen>
    );
  }

  const reputation = profileRepository.reputation(state, me.id);
  const listings = listingsRepository.mine(state);
  const posts = communityRepository.mine(state);
  const activities = activitiesRepository.mine(state);
  const myShop = shopsRepository.mine(state);
  const connections = connectionsRepository.list(state);

  return (
    <Screen
      header={
        <AppHeader
          title="Profile"
          right={<IconButton icon={Settings} label="Settings" size={20} filled onPress={() => nav.navigate('Settings')} />}
        />
      }
    >
      <Card style={styles.identityCard}>
        <View style={layout.row}>
          <Avatar name={me.displayName} uri={me.avatarUri} size={68} />
          <View style={[layout.flex, styles.identity]}>
            <Text style={type.h2} numberOfLines={1}>
              {me.displayName}
            </Text>
            <View style={layout.row}>
              <MapPin size={13} color={colors.textMuted} />
              <Text style={type.caption}>
                {[me.localityId ? profileRepository.localityName(state, me.localityId) : null, me.city].filter(Boolean).join(', ') || 'Nearby'}
              </Text>
            </View>
            <View style={styles.ratingRow}>
              <Star size={12} color={colors.star} fill={reputation.count > 0 ? colors.star : 'none'} />
              <Text style={styles.ratingText}>
                {reputation.count > 0 ? `${reputation.average.toFixed(1)} · ${pluralize(reputation.count, 'review')}` : 'No reviews yet'}
              </Text>
            </View>
          </View>
        </View>
        {me.bio ? <Text style={[type.body, styles.bio]}>{me.bio}</Text> : null}
        {account.isGuest ? <Text style={[type.caption, styles.bio]}>You are browsing as a guest.</Text> : null}
        <View style={styles.stats}>
          <Stat value={listings.length} label="Listings" onPress={() => nav.navigate('MyListings')} />
          <View style={styles.statDivider} />
          <Stat value={posts.length} label="Posts" onPress={() => nav.navigate('MyPosts')} />
          <View style={styles.statDivider} />
          <Stat value={activities.hosting.length + activities.attending.length} label="Games" onPress={() => nav.navigate('MyActivities')} />
          <View style={styles.statDivider} />
          <Stat value={connections.connected.length} label="Friends" onPress={() => nav.navigate('Connections')} />
        </View>
        <ButtonRow>
          <SecondaryButton label="Edit profile" icon={Pencil} onPress={() => nav.navigate('EditProfile')} style={layout.flex} />
          <SecondaryButton
            label="Preview"
            icon={Eye}
            variant="outline"
            onPress={() => nav.navigate('PublicProfile', { userId: me.id })}
            style={layout.flex}
          />
        </ButtonRow>
      </Card>

      <View style={styles.group}>
        <Text style={[type.overline, styles.groupLabel]}>YOUR LOCATION</Text>
        <CityCard value={me.city ? { city: me.city, state: me.state || '' } : null} onChange={saveCity} />
      </View>

      <MenuGroup title="YOUR STUFF" style={styles.group}>
        <MenuRow icon={Bookmark} label="Saved" onPress={() => nav.navigate('Saved')} />
        <MenuRow icon={MessagesSquare} label="Messages" onPress={() => nav.navigate('Inbox')} />
        <MenuRow icon={Tag} label="My listings" value={String(listings.length)} onPress={() => nav.navigate('MyListings')} />
        <MenuRow
          icon={CalendarDays}
          label="My games and events"
          value={String(activities.hosting.length + activities.attending.length)}
          onPress={() => nav.navigate('MyActivities')}
        />
        <MenuRow icon={MessagesSquare} label="My posts" value={String(posts.length)} onPress={() => nav.navigate('MyPosts')} />
        <MenuRow
          icon={Store}
          label="My shop"
          value={myShop ? myShop.name : 'List your shop'}
          onPress={() => nav.navigate(myShop ? 'ManageShop' : 'ShopForm')}
          last
        />
      </MenuGroup>

      <MenuGroup title="PEOPLE AND TRUST" style={styles.group}>
        <MenuRow
          icon={UserCheck}
          label="Friends"
          value={connections.incoming.length > 0 ? `${connections.incoming.length} new` : String(connections.connected.length)}
          onPress={() => nav.navigate('Connections')}
        />
        <MenuRow icon={Gift} label="Refer & Grow" value="Invite and earn badges" onPress={() => nav.navigate('ReferAndGrow')} />
        <MenuRow
          icon={Star}
          label="Reviews"
          value={reputation.count ? reputation.average.toFixed(1) : 'None yet'}
          onPress={() => nav.navigate('Reviews')}
          last
        />
      </MenuGroup>

      <MenuGroup title="ACCOUNT" style={styles.group}>
        <MenuRow icon={isDark ? Moon : Sun} label="Appearance" value={APPEARANCE_LABELS[preference]} onPress={() => nav.navigate('Settings')} />
        <MenuRow icon={Settings} label="Settings" onPress={() => nav.navigate('Settings')} />
        <MenuRow icon={LogOut} label="Log out" destructive onPress={() => setLogoutOpen(true)} right={<View />} last />
      </MenuGroup>

      <ConfirmDialog
        visible={logoutOpen}
        title="Log out of Nukkd?"
        message="You will need to sign in again to post, chat or join games."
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

// ---- Edit profile ----------------------------------------------------------

export const PROFILE_RULES = {
  displayName: [required('Enter the name people will see.'), minLength(2), maxLength(40)],
  bio: [maxLength(200, 'Keep your bio under 200 characters.')],
  interests: [minItems(1, 'Pick at least one interest so neighbours can find common ground.')],
};

export const EditProfileScreen = () => {
  const state = useAppState();
  const me = profileRepository.me(state);
  if (!me) {
    return (
      <Screen header={<AppHeader title="Edit profile" />}>
        <EmptyState icon={UserCheck} title="Sign in to edit your profile" />
      </Screen>
    );
  }
  return <EditProfileForm me={me} />;
};

const EditProfileForm = ({ me }) => {
  const nav = useNav();
  const state = useAppState();
  const toast = useToast();
  const { setAccount } = useSession();
  const { run, pending: saving } = useAction();

  const [form, setForm] = useState({
    displayName: me.displayName,
    bio: me.bio,
    publicDetails: me.publicDetails,
    interests: me.interests,
    localityId: me.localityId,
    city: me.city ? { city: me.city, state: me.state || '' } : null,
    avatarUri: me.avatarUri,
  });
  const [avatarUpload, setAvatarUpload] = useState(null);
  const [errors, setErrors] = useState({});

  const set = (field) => (value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const pickAvatar = () => {
    launchImageLibrary({ mediaType: 'photo', quality: 0.6, includeBase64: true, maxWidth: 600, maxHeight: 600 }, (response) => {
      const asset = response?.assets?.[0];
      if (asset?.uri) {
        set('avatarUri')(asset.uri);
        setAvatarUpload(asset.base64 ? `data:${asset.type || 'image/jpeg'};base64,${asset.base64}` : null);
      } else if (response?.errorMessage) {
        toast.show(response.errorMessage, 'error');
      }
    });
  };

  const save = async () => {
    const result = validate(PROFILE_RULES, form);
    setErrors(result.errors);
    if (!result.isValid) {
      toast.show('Fix the highlighted fields to continue.', 'error');
      return;
    }

    const patch = {
      displayName: form.displayName.trim(),
      bio: form.bio.trim(),
      publicDetails: form.publicDetails.trim(),
      interests: form.interests,
    };
    if (form.localityId) {
      patch.localityId = form.localityId;
    }
    if (form.city) {
      patch.city = form.city.city;
      patch.state = form.city.state || '';
    }
    // A new photo goes up as base64; the server stores it and returns its link.
    if (avatarUpload) {
      patch.avatarUri = avatarUpload;
    }
    await run(() => profileRepository.update(patch), {
      success: 'Profile saved',
      error: 'Could not save your profile.',
      onFieldErrors: (fieldErrors) =>
        setErrors({
          ...fieldErrors,
          displayName: fieldErrors.fullName || fieldErrors.displayName,
          avatarUri: fieldErrors.profilePicUrl,
        }),
      onSuccess: (account) => {
        setAccount((prev) => ({
          ...prev,
          fullName: account.fullName || prev.fullName,
          interests: account.interests || prev.interests,
          profilePicUrl: account.profilePicUrl || prev.profilePicUrl,
        }));
        nav.goBack();
      },
    });
  };

  return (
    <Screen
      keyboard
      header={<AppHeader title="Edit profile" />}
      footer={<PrimaryButton label="Save profile" icon={Check} onPress={save} loading={saving} />}
    >
      <View style={styles.avatarEdit}>
        <TouchableOpacity onPress={pickAvatar} accessibilityRole="button" accessibilityLabel="Change profile photo">
          <Avatar name={form.displayName || 'You'} uri={form.avatarUri} size={96} />
          <View style={styles.avatarBadge}>
            <Camera size={16} color={colors.onPrimary} />
          </View>
        </TouchableOpacity>
        <Text style={type.caption}>Tap to change your photo</Text>
      </View>

      <FormSection title="About you">
        <FormField label="Display name" required value={form.displayName} onChangeText={set('displayName')} error={errors.displayName} maxLength={40} />
        <FormField
          label="Short bio"
          multiline
          value={form.bio}
          onChangeText={set('bio')}
          error={errors.bio}
          placeholder="A line or two about you"
          helper={`${form.bio.length}/200`}
          maxLength={220}
        />
        <FormField
          label="Public details (optional)"
          value={form.publicDetails}
          onChangeText={set('publicDetails')}
          placeholder="e.g. Usually free on weekend mornings"
          helper="Shown on your public profile. Do not include contact details."
          maxLength={120}
        />
      </FormSection>

      <FormSection title="Interests">
        <MultiSelectField
          label="Select your interests"
          required
          options={INTERESTS}
          iconKind="interest"
          values={form.interests}
          error={errors.interests}
          onToggle={(id) => set('interests')(form.interests.includes(id) ? form.interests.filter((i) => i !== id) : [...form.interests, id])}
        />
      </FormSection>

      <FormSection title="Location">
        <CityCard value={form.city} onChange={set('city')} />
        <SelectField
          label="Neighbourhood (optional)"
          options={state.localities.map((l) => ({ id: l.id, label: l.name }))}
          value={form.localityId}
          onChange={set('localityId')}
          error={errors.localityId}
          helper="Only the neighbourhood name is shown to others. Manage who can see it in Privacy settings."
        />
      </FormSection>
    </Screen>
  );
};

// ---- My community posts ----------------------------------------------------

export const MyPostsScreen = () => {
  const nav = useNav();
  const state = useAppState();
  const posts = communityRepository.mine(state);
  const remote = useRemote(() => communityRepository.load({ authorId: state.currentUserId }), [state.currentUserId], {
    cached: posts.length > 0,
    enabled: !!state.currentUserId,
  });
  return (
    <Screen
      header={
        <AppHeader
          title="My posts"
          right={<HeaderAction label="New" icon={Plus} accessibilityLabel="New post" onPress={() => nav.navigate('PostForm')} />}
        />
      }
    >
      <Loadable remote={remote}>
        {posts.length === 0 ? (
          <EmptyState
            icon={MessagesSquare}
            title="You have not posted yet"
            message="Ask a question or share a recommendation with your neighbours."
            actionLabel="New post"
            onAction={() => nav.navigate('PostForm')}
          />
        ) : (
          <View style={[layout.list, styles.list]}>
            {posts.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </View>
        )}
      </Loadable>
    </Screen>
  );
};

// ---- Reviews and reputation ------------------------------------------------

export const ReviewsScreen = () => {
  const state = useAppState();
  const meId = state.currentUserId;
  const reviews = profileRepository.reviewsFor(state, meId);
  const reputation = profileRepository.reputation(state, meId);
  const remote = useRemote(() => profileRepository.loadReviews(meId), [meId], { cached: reviews.length > 0, enabled: !!meId });

  return (
    <Screen header={<AppHeader title="Reviews" subtitle="What neighbours say about you" />}>
      <Card style={styles.block}>
        <View style={layout.row}>
          <Text style={styles.bigRating}>{reputation.count ? reputation.average.toFixed(1) : '–'}</Text>
          <View style={layout.flex}>
            <RatingStars rating={reputation.average} count={reputation.count} showValue={false} size={18} />
            <Text style={type.caption}>
              {reputation.count ? `From ${pluralize(reputation.count, 'neighbour')} you have dealt with` : 'No reviews yet'}
            </Text>
          </View>
        </View>
      </Card>
      <Loadable remote={remote} rows={2}>
        {reviews.length === 0 ? (
          <EmptyState compact icon={Star} title="No reviews yet" message="Reviews from buyers, sellers and participants will appear here." />
        ) : (
          <Card style={styles.block}>
            {reviews.map((review, index) => (
              <View key={review.id}>
                {index > 0 ? <Divider /> : null}
                <ReviewItem review={review} />
              </View>
            ))}
          </Card>
        )}
      </Loadable>
    </Screen>
  );
};

const styles = createStyles(() => ({
  block: { marginHorizontal: spacing.lg, marginTop: spacing.lg },
  identityCard: { marginHorizontal: spacing.lg, marginTop: spacing.sm },
  identity: { marginLeft: spacing.sm, gap: 3 },
  bio: { marginTop: spacing.md },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.warningTint,
  },
  ratingText: { fontSize: 12, fontWeight: '700', color: colors.warning },
  stats: {
    flexDirection: 'row',
    marginVertical: spacing.lg,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
  },
  stat: { flex: 1, alignItems: 'center', minHeight: 52, justifyContent: 'center', gap: 2 },
  statValue: { fontSize: 20, lineHeight: 26, fontWeight: '800', letterSpacing: -0.4, color: colors.text },
  statDivider: { width: 1, marginVertical: spacing.sm, backgroundColor: colors.border },
  group: { marginHorizontal: spacing.lg, marginTop: spacing.xl },
  groupLabel: { marginBottom: spacing.sm, marginLeft: spacing.xs },
  list: { marginTop: spacing.md },
  avatarEdit: { alignItems: 'center', gap: spacing.sm, marginTop: spacing.lg },
  avatarBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigRating: { fontSize: 44, lineHeight: 50, fontWeight: '800', color: colors.text, marginRight: spacing.md },
}));
