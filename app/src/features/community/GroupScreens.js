import React, { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { CircleCheck, Crown, Flag, LayoutGrid, LogOut, Newspaper, Plus, Star, UserPlus, Users, UsersRound } from 'lucide-react-native';
import {
  AppHeader,
  AvatarStack,
  ButtonRow,
  Card,
  CategoryChip,
  ChipRow,
  ConfirmDialog,
  EmptyState,
  FormField,
  FormSection,
  GlobalSearchBar,
  GroupCard,
  ImagePickerField,
  Loadable,
  NotFoundGate,
  PostCard,
  PrimaryButton,
  ReportDialog,
  Screen,
  SecondaryButton,
  SectionHeading,
  SelectField,
  StatusPill,
  TextButton,
  UserRow,
  useAction,
  useRemote,
  useToast,
  HeaderAction,
  HeroHeader,
  PhotoTileGrid,
} from '../../core/components';
import { iconFor } from '../../core/modules';
import { useNav } from '../../core/navigation/NavigationContext';
import { colors, layout, spacing, type, createStyles } from '../../core/theme';
import { pluralize } from '../../core/utils/format';
import { maxLength, minLength, required, validate } from '../../core/utils/validation';
import { INTERESTS, labelFor } from '../../data/catalog';
import { communityRepository, profileRepository } from '../../data/repositories';
import { useAppState } from '../../data/store';

// ---- Interest groups list --------------------------------------------------

export const GroupsScreen = ({ route }) => {
  const nav = useNav();
  const state = useAppState();
  const [query, setQuery] = useState('');
  const [interestId, setInterestId] = useState(route.interestId || null);
  const [mineOnly, setMineOnly] = useState(false);
  // "Shared interests" entry point from Meet Locals narrows to my interests.
  const [sharedOnly, setSharedOnly] = useState(!!route.sharedOnly);

  const me = profileRepository.me(state);
  const interestIds = interestId ? [interestId] : sharedOnly ? me?.interests || [] : [];
  const groups = communityRepository.groups(state, { query, interestIds, mineOnly });
  const remote = useRemote(() => communityRepository.loadGroups({ query, interestIds, mineOnly }), [query, interestIds.join(','), mineOnly, state.selectedLocalityId], {
    cached: state.groups.length > 0,
  });
  const interestChips = INTERESTS.filter((i) => state.groups.some((g) => g.interestId === i.id)).map((i) => ({ ...i, icon: iconFor('interest', i.id) }));
  const filtering = !!query || !!interestId || mineOnly || sharedOnly;
  const myGroups = communityRepository.groups(state, { mineOnly: true });
  const tiles = myGroups.map((g) => ({
    id: g.id,
    label: g.name,
    imageUri: g.coverUri,
    icon: iconFor('interest', g.interestId),
    count: pluralize(communityRepository.memberCount(state, g.id), 'member'),
  }));

  return (
    <Screen
      header={
        <AppHeader
          title="Groups"
          subtitle="Find your people nearby"
          right={<HeaderAction label="New" icon={Plus} accessibilityLabel="Create a group" onPress={() => nav.navigate('GroupForm')} />}
        />
      }
    >
      <View style={[layout.px, styles.search]}>
        <GlobalSearchBar value={query} onChangeText={setQuery} placeholder="Search groups" />
      </View>
      <ChipRow items={interestChips} selectedId={interestId} onSelect={setInterestId} allLabel="All" style={styles.chips} />
      <View style={[layout.row, layout.px, styles.toggles]}>
        <CategoryChip label="My groups" selected={mineOnly} onPress={() => setMineOnly((v) => !v)} />
        <CategoryChip label="Matches my interests" selected={sharedOnly} onPress={() => setSharedOnly((v) => !v)} />
      </View>

      {!filtering && tiles.length > 0 ? (
        <>
          <SectionHeading title="Your groups" icon={Star} />
          <PhotoTileGrid items={tiles} height={92} onSelect={(groupId) => nav.navigate('GroupDetails', { groupId })} />
          <SectionHeading title="All groups" icon={LayoutGrid} />
        </>
      ) : null}

      <Loadable remote={remote}>
        {groups.length === 0 ? (
          <EmptyState
            icon={UsersRound}
            title="No groups match"
            message="Try another interest, or start a group for your neighbours."
            actionLabel="Create a group"
            onAction={() => nav.navigate('GroupForm')}
          />
        ) : (
          <View style={[layout.list, styles.list]}>
            {groups.map((group) => (
              <GroupCard key={group.id} group={group} />
            ))}
          </View>
        )}
      </Loadable>
    </Screen>
  );
};

// ---- Group details ---------------------------------------------------------

export const GroupDetailsScreen = ({ route }) => {
  const nav = useNav();
  const state = useAppState();
  const { run, pending } = useAction();
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const group = communityRepository.getGroup(state, route.groupId);
  const remote = useRemote(() => communityRepository.loadGroup(route.groupId), [route.groupId], {
    cached: !!group,
    enabled: !!route.groupId,
  });
  useRemote(() => communityRepository.loadMembers(route.groupId), [route.groupId], { cached: true, silent: true, enabled: !!group });
  useRemote(() => communityRepository.load({ groupId: route.groupId }), [route.groupId], { cached: true, enabled: !!group });
  if (!group) {
    return (
      <Screen header={<AppHeader title="Group" />}>
        <NotFoundGate remote={remote}>
          <EmptyState icon={UsersRound} title="This group is not available" />
        </NotFoundGate>
      </Screen>
    );
  }

  const joined = communityRepository.isMember(state, group.id);
  const admin = communityRepository.isAdmin(state, group.id);
  const members = communityRepository.members(state, group.id);
  const memberCount = communityRepository.memberCount(state, group.id);
  const memberUsers = members.map((m) => profileRepository.getUser(state, m.userId)).filter(Boolean);
  const posts = communityRepository.feed(state, { groupId: group.id });
  const Icon = iconFor('interest', group.interestId);

  const footer = joined ? (
    <ButtonRow>
      {admin ? null : <SecondaryButton label="Leave" icon={LogOut} tone="danger" onPress={() => setLeaveOpen(true)} style={layout.flex} />}
      <PrimaryButton label="Post to group" icon={Plus} onPress={() => nav.navigate('PostForm', { groupId: group.id })} style={layout.flex} />
    </ButtonRow>
  ) : (
    <PrimaryButton
      label="Join group"
      icon={UserPlus}
      loading={pending}
      onPress={() => run(() => communityRepository.joinGroup(group.id), { success: `You joined ${group.name}` })}
    />
  );

  return (
    <Screen footer={footer}>
      <HeroHeader
        image={group.coverUri}
        icon={Icon}
        label={`${group.name} cover photo`}
        title={group.name}
        subtitle={`${labelFor('interest', group.interestId)} · ${profileRepository.localityName(state, group.localityId)}`}
        height={220}
      />
      <View style={styles.body}>
        <View style={layout.wrap}>
          <StatusPill label={pluralize(memberCount, 'member')} icon={Users} tone="neutral" />
          {joined ? <StatusPill label={admin ? 'Admin' : 'Joined'} icon={admin ? Crown : CircleCheck} tone="success" /> : null}
        </View>
        <Text style={[type.body, styles.description]}>{group.description}</Text>
        <TouchableOpacity
          style={[layout.rowBetween, styles.members]}
          onPress={() => nav.navigate('GroupMembers', { groupId: group.id })}
          accessibilityRole="button"
          accessibilityLabel={`View ${pluralize(memberCount, 'member')}`}
        >
          <AvatarStack users={memberUsers} max={6} size={30} />
          <Text style={styles.link}>See members ›</Text>
        </TouchableOpacity>
        {admin ? null : <TextButton label="Report group" icon={Flag} tone="danger" onPress={() => setReportOpen(true)} />}
      </View>

      <SectionHeading title="Group posts" icon={Newspaper} />
      {posts.length === 0 ? (
        <EmptyState
          compact
          icon={Users}
          title="No posts in this group yet"
          message={joined ? 'Start the conversation.' : 'Join the group to post.'}
        />
      ) : (
        <View style={layout.list}>
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </View>
      )}

      <ReportDialog visible={reportOpen} targetType="group" targetId={group.id} onClose={() => setReportOpen(false)} />
      <ConfirmDialog
        visible={leaveOpen}
        title={`Leave ${group.name}?`}
        message="You can rejoin at any time."
        confirmLabel="Leave group"
        destructive
        busy={pending}
        onCancel={() => setLeaveOpen(false)}
        onConfirm={() =>
          run(() => communityRepository.leaveGroup(group.id), {
            success: 'You left the group',
            onSuccess: () => setLeaveOpen(false),
          })
        }
      />
    </Screen>
  );
};

// ---- Group members ---------------------------------------------------------

export const GroupMembersScreen = ({ route }) => {
  const state = useAppState();
  const group = communityRepository.getGroup(state, route.groupId);
  const members = group ? communityRepository.members(state, group.id) : [];
  const remote = useRemote(() => communityRepository.loadMembers(route.groupId), [route.groupId], {
    cached: members.length > 0,
    enabled: !!route.groupId,
  });

  return (
    <Screen header={<AppHeader title="Members" subtitle={group?.name} />}>
      {members.length === 0 ? (
        <NotFoundGate remote={remote}>
          <EmptyState icon={Users} title="No members to show" />
        </NotFoundGate>
      ) : (
        <Card style={styles.card}>
          {members.map((member, index) => (
            <UserRow
              key={member.userId}
              userId={member.userId}
              last={index === members.length - 1}
              trailing={member.role === 'admin' ? <StatusPill label="Admin" icon={Crown} tone="primary" /> : undefined}
            />
          ))}
        </Card>
      )}
    </Screen>
  );
};

// ---- Create group ----------------------------------------------------------

export const GROUP_RULES = {
  name: [required('Give the group a name.'), minLength(4), maxLength(50)],
  description: [required('Say what the group is for.'), minLength(15, 'Add a little more detail (at least 15 characters).')],
  interestId: [required('Choose the interest this group is about.')],
};

export const GroupFormScreen = () => {
  const nav = useNav();
  const toast = useToast();
  const { run, pending } = useAction();
  const [form, setForm] = useState({ name: '', description: '', interestId: null, images: [] });
  const [errors, setErrors] = useState({});

  const set = (field) => (value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const submit = () => {
    const result = validate(GROUP_RULES, form);
    setErrors(result.errors);
    if (!result.isValid) {
      toast.show('Fix the highlighted fields to continue.', 'error');
      return;
    }
    run(() => communityRepository.createGroup({ ...form, coverUri: form.images[0] || null }), {
      success: 'Group created',
      onFieldErrors: (fieldErrors) => setErrors((e) => ({ ...e, ...fieldErrors })),
      onSuccess: (group) => nav.replace('GroupDetails', { groupId: group.id }),
    });
  };

  return (
    <Screen
      keyboard
      header={<AppHeader title="New group" subtitle="You'll be the admin" />}
      footer={<PrimaryButton label="Create group" icon={Plus} onPress={submit} loading={pending} />}
    >
      <FormSection>
        <FormField label="Group name" required value={form.name} onChangeText={set('name')} error={errors.name} placeholder="e.g. Versova Sunday Bakers" maxLength={50} />
        <FormField
          label="Description"
          required
          multiline
          value={form.description}
          onChangeText={set('description')}
          error={errors.description}
          placeholder="Who is it for, and how often will you meet or post?"
          maxLength={300}
        />
        <SelectField label="Interest" required options={INTERESTS} iconKind="interest" value={form.interestId} onChange={set('interestId')} error={errors.interestId} />
        <ImagePickerField
          label="Group photo"
          images={form.images}
          onChange={set('images')}
          max={1}
          helper="Shown as the group's picture in lists and at the top of its page."
        />
      </FormSection>
    </Screen>
  );
};

const styles = createStyles(() => ({
  search: { marginTop: spacing.sm },
  chips: { paddingTop: spacing.md },
  toggles: { marginTop: spacing.sm },
  list: { marginTop: spacing.md },
  card: { marginHorizontal: spacing.lg, marginTop: spacing.md, paddingVertical: spacing.xs },
  body: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
  description: { marginTop: spacing.md },
  members: { marginTop: spacing.md, minHeight: 44 },
  link: { fontSize: 13, fontWeight: '700', color: colors.primaryText },
  notice: { marginHorizontal: spacing.lg, marginTop: spacing.xl },
}));
