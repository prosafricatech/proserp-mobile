import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { useStoreProfile } from './StoreProfileProvider';

// Port of live-repo stores/[store_id]/StoreProfileHeader.jsx: the main store's name and alias.
export default function StoreProfileHeader() {
  const { palette } = useAppTheme();
  const { mainStore } = useStoreProfile();

  return (
    <View style={styles.header}>
      <Text accessibilityRole="header" style={[styles.name, { color: palette.textPrimary }]}>
        {mainStore?.name}
      </Text>
      {mainStore?.alias ? (
        <Text style={{ color: palette.textSecondary }}>{mainStore.alias}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingTop: 12 },
  name: { fontFamily: fonts.bold, fontSize: 20 },
});
