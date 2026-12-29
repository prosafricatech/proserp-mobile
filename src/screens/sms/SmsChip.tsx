// Mobile stand-in for the small filled MUI <Chip color=…> the live-repo SMS page uses (the
// balance card's warnings, message and send-result statuses, transaction types): the tone's
// palette colour with white text (web contrastText), or MUI's grey default chip.

import React from 'react';
import { StyleSheet } from 'react-native';
import { Chip } from 'react-native-paper';
import { useAppTheme } from '../../theme/ThemeProvider';

export type SmsChipTone = 'default' | 'success' | 'warning' | 'error';

type Props = {
  label: string;
  tone?: SmsChipTone;
  accessibilityLabel?: string;
};

export default function SmsChip({ label, tone = 'default', accessibilityLabel }: Props) {
  const { palette, isDark } = useAppTheme();

  // Web's default chip is MUI's action.selected grey, lighter in dark mode.
  const defaultBackground = isDark ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.08)';
  const backgroundColor = tone === 'default' ? defaultBackground : palette[tone];
  const color = tone === 'default' ? palette.textPrimary : palette.primaryContrast;

  return (
    <Chip
      compact
      accessibilityLabel={accessibilityLabel}
      style={[styles.chip, { backgroundColor }]}
      textStyle={[styles.text, { color }]}
    >
      {label}
    </Chip>
  );
}

const styles = StyleSheet.create({
  chip: { alignSelf: 'flex-start', maxWidth: '100%' },
  text: { fontSize: 12 },
});
