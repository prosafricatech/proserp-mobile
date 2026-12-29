// Web's MUI <Alert> on the daily-record forms (info, warning, error): a bordered box in the
// severity's colour with its icon, so the message reads the same in light and dark mode.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import { useAppTheme } from '../../../theme/ThemeProvider';

type Severity = 'info' | 'warning' | 'error' | 'success';

const ICONS: Record<Severity, string> = {
  info: 'information-outline',
  warning: 'alert-outline',
  error: 'alert-circle-outline',
  success: 'check-circle-outline',
};

export default function RoundNotice({
  severity,
  children,
}: {
  severity: Severity;
  children: React.ReactNode;
}) {
  const { palette } = useAppTheme();
  const color = palette[severity];

  return (
    <View
      style={[styles.box, { borderColor: color }]}
      accessibilityRole={severity === 'error' ? 'alert' : 'text'}
    >
      <Icon source={ICONS[severity]} size={18} color={color} />
      <View style={styles.text}>
        {typeof children === 'string' ? (
          <Text style={{ color: palette.textPrimary }}>{children}</Text>
        ) : (
          children
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  text: { flex: 1, gap: 2 },
});
