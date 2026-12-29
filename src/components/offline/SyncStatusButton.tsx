import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Badge, IconButton } from 'react-native-paper';
import { useAuth } from '../../auth/AuthProvider';
import { dictionary, format } from '../../i18n';
import { useIsOnline } from '../../lib/offline/connectivity';
import { useOutboxSummary } from '../../lib/offline/outbox';
import { navigationRef } from '../../navigation/navigationRef';
import { useAppTheme } from '../../theme/ThemeProvider';

const t = dictionary.offline.status;

// Header icon for offline work (Hatua 12; mobile only, web has no offline mode). Hidden while
// online with nothing waiting. Otherwise it shows that the device is offline, that saved records
// are being sent, or how many wait, and opens the pending-sync screen.
export default function SyncStatusButton() {
  const online = useIsOnline();
  const { waiting, attention, syncing } = useOutboxSummary();
  const { authOrganization } = useAuth();
  const { palette } = useAppTheme();

  // The pending-sync screen lives in the drawer, which needs an organization.
  if (!authOrganization) return null;
  if (online && !syncing && !waiting && !attention) return null;

  const count = waiting + attention;
  const icon = !online
    ? 'cloud-off-outline'
    : syncing
      ? 'cloud-sync-outline'
      : 'cloud-upload-outline';
  const label = !online
    ? t.offline
    : syncing
      ? t.syncing
      : attention
        ? format(t.needsAttention, { count: attention })
        : format(t.waiting, { count: waiting });

  return (
    <View>
      <IconButton
        icon={icon}
        iconColor={!online || attention ? palette.warning : palette.textSecondary}
        accessibilityLabel={label}
        onPress={() => {
          if (navigationRef.isReady()) navigationRef.navigate('App', { screen: 'PendingSync' });
        }}
      />
      {count > 0 ? (
        <Badge
          size={18}
          style={[styles.badge, { backgroundColor: attention ? palette.error : palette.primary }]}
        >
          {count > 99 ? '99+' : count}
        </Badge>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ badge: { position: 'absolute', top: 4, right: 4 } });
