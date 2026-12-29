import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Badge, IconButton } from 'react-native-paper';
import { notificationsApi } from '../../api/modules/notifications/services';
import { useAppTheme } from '../../theme/ThemeProvider';
import { usePendingApprovalCounts } from '../../screens/processApproval/pendingApprovals/usePendingApprovalCounts';

// Header bell with the unread count plus approvals awaiting the user, like live-repo's NotificationBell. Polls every minute
// while the app is in the foreground (React Query pauses refetchInterval in the background).
export default function NotificationBell() {
  const navigation = useNavigation<any>();
  const { palette } = useAppTheme();
  const { data: count = 0 } = useQuery({
    queryKey: ['notificationsUnread'],
    queryFn: notificationsApi.unreadCount,
    refetchInterval: 60_000,
  });

  // Approvals awaiting this user are added to the bell so it never reads
  // "all caught up" while sign-offs are outstanding (live-repo NotificationBell).
  const { total: pendingApprovals } = usePendingApprovalCounts();
  const badgeTotal = count + pendingApprovals;

  return (
    <View>
      <IconButton
        icon="bell-outline"
        iconColor={palette.textSecondary}
        onPress={() => navigation.navigate('Notifications')}
      />
      {badgeTotal > 0 ? (
        <Badge size={18} style={styles.badge}>
          {badgeTotal > 99 ? '99+' : badgeTotal}
        </Badge>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ badge: { position: 'absolute', top: 4, right: 4 } });
