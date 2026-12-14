import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Award, BellOff, CalendarDays, CheckCheck, Heart, MessageCircle, MessageSquare, Settings, ShieldAlert, Store, Tag, UserPlus } from 'lucide-react-native';
import { AppHeader, EmptyState, HeaderAction, IconButton, Loadable, Screen, useAction, useRemote } from '../../core/components';
import { useNav } from '../../core/navigation/NavigationContext';
import { colors, layout, radius, spacing, type, createStyles, themed } from '../../core/theme';
import { pluralize, timeAgo } from '../../core/utils/format';
import { notificationsRepository } from '../../data/repositories';
import { useAppState } from '../../data/store';

const TYPE_STYLE = themed(() => ({
  message: { icon: MessageCircle, color: colors.primaryText },
  comment: { icon: MessageSquare, color: colors.info },
  listing: { icon: Tag, color: colors.primaryText },
  shop: { icon: Store, color: colors.success },
  activity: { icon: CalendarDays, color: colors.primaryText },
  community: { icon: Heart, color: colors.danger },
  connection: { icon: UserPlus, color: colors.info },
  referral: { icon: Award, color: colors.success },
  // Something of yours was removed by Nukkd's team.
  moderation: { icon: ShieldAlert, color: colors.danger },
}));

export const NotificationsScreen = () => {
  const nav = useNav();
  const state = useAppState();
  const { run, pending } = useAction();
  const notifications = notificationsRepository.list(state);
  const unread = notificationsRepository.unreadCount(state);
  const remote = useRemote(notificationsRepository.load, [], {
    cached: notifications.length > 0,
    enabled: !!state.currentUserId,
  });

  const open = (notification) => {
    if (!notification.read) {
      notificationsRepository.markRead(notification.id);
    }
    if (notification.target) {
      nav.navigate(notification.target.route, notification.target.params);
    }
  };

  return (
    <Screen
      header={
        <AppHeader
          title="Notifications"
          subtitle={unread > 0 ? pluralize(unread, 'unread notification') : 'All caught up'}
          right={
            <>
              {unread > 0 ? (
                <HeaderAction
                  label="Mark all read"
                  icon={CheckCheck}
                  accessibilityLabel="Mark all as read"
                  onPress={() => {
                    if (!pending) {
                      run(notificationsRepository.markAllRead, { success: 'All notifications marked as read' });
                    }
                  }}
                />
              ) : null}
              <IconButton
                icon={Settings}
                label="Notification preferences"
                size={20}
                filled
                onPress={() => nav.navigate('NotificationPreferences')}
              />
            </>
          }
        />
      }
    >
      <Loadable remote={remote}>
        {notifications.length === 0 ? (
          <EmptyState
            icon={BellOff}
            title="No notifications"
            message="Messages, replies, RSVP updates and connection requests will show up here."
          />
        ) : (
          <View style={styles.list}>
            {notifications.map((notification) => {
              const style = TYPE_STYLE[notification.type] || TYPE_STYLE.message;
              return (
                <TouchableOpacity
                  key={notification.id}
                  style={[styles.row, !notification.read && styles.rowUnread]}
                  onPress={() => open(notification)}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel={`${notification.read ? '' : 'Unread. '}${notification.title}. ${notification.body}`}
                >
                  <View style={[styles.icon, !notification.read && styles.iconUnread]}>
                    <style.icon size={18} color={style.color} />
                  </View>
                  <View style={layout.flex}>
                    <Text style={[type.bodyStrong, !notification.read && styles.titleUnread]}>{notification.title}</Text>
                    <Text style={styles.body} numberOfLines={2}>
                      {notification.body}
                    </Text>
                    <Text style={type.caption}>{timeAgo(notification.createdAt)}</Text>
                  </View>
                  {notification.read ? null : <View style={styles.dot} />}
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </Loadable>
    </Screen>
  );
};

const styles = createStyles(() => ({
  list: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.sm },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  rowUnread: { backgroundColor: colors.primaryTint, borderColor: colors.primaryBorder },
  titleUnread: { fontWeight: '800' },
  body: { ...type.body, color: colors.text, marginVertical: 2 },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconUnread: { backgroundColor: colors.surface },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.primary, marginTop: 6 },
}));
