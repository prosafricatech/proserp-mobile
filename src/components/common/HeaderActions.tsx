import React from 'react';
import { StyleSheet, View } from 'react-native';
import SyncStatusButton from '../offline/SyncStatusButton';
import NotificationBell from './NotificationBell';
import ThemeToggle from './ThemeToggle';
import UserMenu from './UserMenu';

// Right side of live-repo's Header.tsx: theme mode, notifications, user avatar menu. Mobile adds
// the offline/sync icon first (Hatua 12); it only shows while offline or while records wait.
export default function HeaderActions({ before }: { before?: React.ReactNode }) {
  return (
    <View style={styles.row}>
      {before}
      <SyncStatusButton />
      <ThemeToggle />
      <NotificationBell />
      <UserMenu />
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center' } });
