import dayjs from 'dayjs';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import { dictionary, format } from '../../i18n';
import { useIsOnline } from '../../lib/offline/connectivity';
import { useAppTheme } from '../../theme/ThemeProvider';

const t = dictionary.offline;

/**
 * For forms and screens that work offline (Hatua 12; mobile only). Offline, it says how old the
 * saved data is, or that the data was never saved on this device. Online it renders nothing.
 *
 * `updatedAt` is the query's `dataUpdatedAt` (0 when there is no data).
 */
export default function OfflineDataNotice({ updatedAt }: { updatedAt: number }) {
  const online = useIsOnline();
  const { palette } = useAppTheme();
  if (online) return null;

  const message = updatedAt
    ? format(t.savedData, { time: dayjs(updatedAt).format('DD MMM YYYY HH:mm') })
    : t.notAvailableOffline;

  return (
    <View
      style={[styles.row, { borderColor: palette.warning }]}
      accessibilityRole="text"
      accessibilityLiveRegion="polite"
    >
      <Icon source="cloud-off-outline" size={18} color={palette.warning} />
      <Text variant="bodySmall" style={[styles.text, { color: palette.textPrimary }]}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginVertical: 8,
  },
  text: { flex: 1 },
});
