import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import { useAppTheme } from '../../theme/ThemeProvider';

export type AlertSeverity = 'success' | 'info' | 'warning' | 'error';

const ICONS: Record<AlertSeverity, string> = {
  success: 'check-circle-outline',
  info: 'information-outline',
  warning: 'alert-outline',
  error: 'alert-circle-outline',
};

// Web MUI <Alert severity=…>: an outlined box in the severity colour with its icon. Used by
// accounts (bank reconciliation, reconciliation statement), Bio Production and Fuel Stations.
export default function InlineAlert({
  severity,
  children,
}: {
  severity: AlertSeverity;
  children: React.ReactNode;
}) {
  const { palette } = useAppTheme();
  const color = palette[severity];

  return (
    <View style={[styles.alert, { borderColor: color }]} accessibilityRole="alert">
      <Icon source={ICONS[severity]} size={20} color={color} />
      <Text style={[styles.text, { color: palette.textPrimary }]}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  alert: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
  },
  text: { flex: 1 },
});
