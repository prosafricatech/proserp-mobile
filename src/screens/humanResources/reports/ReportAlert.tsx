import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import { useAppTheme } from '../../../theme/ThemeProvider';

export type ReportAlertTone = 'info' | 'success' | 'warning' | 'error';

const ICONS: Record<ReportAlertTone, string> = {
  info: 'information-outline',
  success: 'check-circle-outline',
  warning: 'alert-outline',
  error: 'alert-circle-outline',
};

// Web MUI <Alert> (standard or outlined) used for report states and summaries.
export default function ReportAlert({
  tone,
  outlined,
  muted,
  children,
  action,
}: {
  tone: ReportAlertTone;
  outlined?: boolean;
  // Web sx={{ color: 'text.secondary' }} on an otherwise coloured alert.
  muted?: boolean;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  const { palette } = useAppTheme();
  const color = palette[tone];
  return (
    <View
      style={[
        styles.box,
        outlined ? { borderWidth: 1, borderColor: color } : { backgroundColor: `${color}1A` },
      ]}
    >
      <View style={styles.row}>
        <Icon source={ICONS[tone]} size={20} color={color} />
        <Text style={[styles.text, { color: muted ? palette.textSecondary : palette.textPrimary }]}>
          {children}
        </Text>
      </View>
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 8, padding: 12, gap: 8 },
  row: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  text: { flex: 1 },
  action: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' },
});
