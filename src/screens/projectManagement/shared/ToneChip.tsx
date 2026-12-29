import React from 'react';
import { StyleSheet } from 'react-native';
import { Chip } from 'react-native-paper';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { toneColor, type ChipTone } from './documentStatus';

type Props = {
  label: string;
  tone?: ChipTone;
  onPress?: () => void;
  accessibilityLabel?: string;
};

// Web's small outlined MUI <Chip color={tone} variant="outlined">: the label and outline take
// the tone's palette colour. Used for claim / certificate statuses and approval decisions.
export default function ToneChip({ label, tone = 'default', onPress, accessibilityLabel }: Props) {
  const { palette } = useAppTheme();
  const color = toneColor(palette, tone);

  return (
    <Chip
      compact
      mode="outlined"
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      style={[styles.chip, color ? { borderColor: color } : null]}
      textStyle={[styles.text, { color: color ?? palette.textPrimary }]}
    >
      {label}
    </Chip>
  );
}

const styles = StyleSheet.create({
  chip: { alignSelf: 'flex-start' },
  text: { fontSize: 12 },
});
