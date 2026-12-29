import React from 'react';
import { StyleSheet } from 'react-native';
import { TextInput } from 'react-native-paper';
import { formatCommaSeparatedValue } from '../../../components/form/AmountField';
import { useAppTheme } from '../../../theme/ThemeProvider';

type Props = {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  error?: boolean;
  accessibilityLabel: string;
};

// Web <TextField InputProps={{ inputComponent: CommaSeparatedField }}> with sanitizedNumber():
// shows "1,234.5" and hands back the raw number string ('' when cleared or not a number).
export default function CommaAmountInput({
  value,
  onChange,
  disabled,
  error,
  accessibilityLabel,
}: Props) {
  const { palette } = useAppTheme();
  return (
    <TextInput
      mode="outlined"
      dense
      value={formatCommaSeparatedValue(value)}
      keyboardType="decimal-pad"
      disabled={disabled}
      error={error}
      accessibilityLabel={accessibilityLabel}
      outlineColor={palette.divider}
      style={[styles.input, { backgroundColor: palette.paper }]}
      onChangeText={(text) => {
        const raw = text.replace(/,/g, '');
        if (raw === '') return onChange('');
        if (!/^\d*\.?\d*$/.test(raw)) return;
        onChange(raw);
      }}
    />
  );
}

const styles = StyleSheet.create({
  input: { minWidth: 110, textAlign: 'right' },
});
