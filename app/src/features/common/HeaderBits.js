import React from 'react';
import { MessageCircle } from 'lucide-react-native';
import { Avatar, IconButton, useRemote } from '../../core/components';
import { useNav } from '../../core/navigation/NavigationContext';
import { colors } from '../../core/theme';
import { inboxRepository, profileRepository } from '../../data/repositories';
import { useAppState } from '../../data/store';

// Your avatar in the corner of every tab: the way into Profile, Saved and
// Settings now that the tab bar holds only the six browse sections.
export const ProfileButton = () => {
  const nav = useNav();
  const me = profileRepository.me(useAppState());
  return (
    <Avatar
      name={me?.displayName || 'You'}
      uri={me?.avatarUri}
      size={36}
      onPress={() => nav.navigate('Profile')}
      accessibilityLabel="Your profile"
    />
  );
};

export const InboxButton = () => {
  const nav = useNav();
  const state = useAppState();
  const unread = inboxRepository.unreadTotal(state);
  // Keeps the badge current whenever a tab header shows; quiet on failure.
  useRemote(() => inboxRepository.loadUnreadCount(), [], {
    cached: true,
    silent: true,
    enabled: profileRepository.isSignedIn(state),
  });
  return (
    <IconButton
      icon={MessageCircle}
      label="Messages"
      badge={unread}
      size={20}
      filled
      color={colors.text}
      onPress={() => nav.navigate('Inbox')}
    />
  );
};
