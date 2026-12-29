import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { HelperText, TextInput } from 'react-native-paper';
import { toNumber } from '../../lib/numbers';
import { useAppTheme } from '../../theme/ThemeProvider';

type Props = {
  label: string;
  value: number | null | undefined;
  onChange: (value: number | null) => void;
  error?: string;
  suffix?: string;
  // Show an empty box instead of 0 (web's split fields: value ?? '').
  blankZero?: boolean;
};

const display = (value: number | null | undefined, blankZero: boolean) => {
  if (value === null || value === undefined || (blankZero && !value)) return '';
  return String(Math.round(value * 100000) / 100000);
};

// Numeric field for line items kept in component state (the approval form edits every
// line in place, like web). It keeps the typed text, so "12." survives, and only
// re-syncs when another field changes the number (e.g. amount → rate).
export default function NumberInput({
  label,
  value,
  onChange,
  error,
  suffix,
  blankZero = false,
}: Props) {
  const { palette } = useAppTheme();
  const [text, setText] = useState(display(value, blankZero));
  const [syncedValue, setSyncedValue] = useState(value);

  // Only an outside change of `value` rewrites the text (React's "adjust state while
  // rendering" pattern, instead of an effect); typing that already matches it is kept.
  if (value !== syncedValue) {
    setSyncedValue(value);
    const typed = text.trim() === '' ? null : toNumber(text);
    const same =
      (typed === null && (value === null || value === undefined || (blankZero && !value))) ||
      (typed !== null && value !== null && value !== undefined && Math.abs(typed - value) < 1e-6);
    if (!same) setText(display(value, blankZero));
  }

  return (
    <View style={styles.flex}>
      <TextInput
        mode="outlined"
        dense
        label={label}
        value={text}
        keyboardType="decimal-pad"
        error={!!error}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        style={{ backgroundColor: palette.paper }}
        right={suffix ? <TextInput.Affix text={suffix} /> : undefined}
        onChangeText={(next) => {
          setText(next);
          onChange(next.trim() === '' ? null : toNumber(next));
        }}
      />
      {error ? (
        <HelperText type="error" visible>
          {error}
        </HelperText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  outline: { borderRadius: 10 },
});
