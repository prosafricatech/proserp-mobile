import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

type Props = {
  severity: 'info' | 'warning' | 'error';
  message: string;
};

const ICONS: Record<Props['severity'], string> = {
  info: 'information-outline',
  warning: 'alert-outline',
  error: 'alert-circle-outline',
};

// Mobile stand-in for the MUI <Alert> the claim dialogs and form show (an outlined box in the
// severity's colour). Nothing here reads a screen-level context, so it works inside dialogs.
export default function ClaimAlert({ severity, message }: Props) {
  const { palette } = useAppTheme();
  const color = palette[severity];

  return (
    <View
      accessibilityRole={severity === 'info' ? 'text' : 'alert'}
      style={[styles.alert, { borderColor: color, backgroundColor: palette.paper }]}
    >
      <Icon source={ICONS[severity]} size={20} color={color} />
      <Text style={[styles.message, { color }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  alert: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },
  message: { flex: 1 },
});
