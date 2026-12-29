import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import { useAppTheme } from '../../../../theme/ThemeProvider';

// Web <Alert severity="info"> (empty results) and <Alert severity="error"> (failed loads).
export default function ReportNotice({
  message,
  severity = 'info',
}: {
  message: string;
  severity?: 'info' | 'error';
}) {
  const { palette } = useAppTheme();
  const color = severity === 'error' ? palette.error : palette.info;

  return (
    <View style={[styles.alert, { borderColor: color }]} accessibilityRole="alert">
      <Icon
        source={severity === 'error' ? 'alert-circle-outline' : 'information-outline'}
        size={20}
        color={color}
      />
      <Text style={[styles.text, { color }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  alert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginTop: 8,
  },
  text: { flex: 1 },
});
