import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { HelperText, TextInput } from 'react-native-paper';
import { toNumber } from '../../../processApproval/requisitions/form/itemMath';
import { useAppTheme } from '../../../../theme/ThemeProvider';

type Props = {
  label: string;
  value: number | null | undefined;
  onChange?: (value: number | null) => void;
  error?: string;
  suffix?: string;
  // Web's read-only price / amount inputs (InputProps.readOnly).
  editable?: boolean;
  // Show an empty box instead of 0.
  blankZero?: boolean;
  // Decimals kept when another field rewrites the number (web rounds prices and amounts to 5
  // and the amount-driven quantity to 8).
  decimals?: number;
};

const display = (value: number | null | undefined, blankZero: boolean, decimals: number) => {
  if (value === null || value === undefined || !Number.isFinite(value)) return '';
  if (blankZero && !value) return '';
  const factor = 10 ** decimals;
  return String(Math.round(value * factor) / factor);
};

// Numeric input for the sale form (web CommaSeparatedField text fields). It keeps the typed
// text, so "12." survives, and only rewrites it when another field changes the number
// (e.g. the amount changes the quantity) — web re-keys its uncontrolled inputs for that.
export default function NumberField({
  label,
  value,
  onChange,
  error,
  suffix,
  editable = true,
  blankZero = false,
  decimals = 5,
}: Props) {
  const { palette } = useAppTheme();
  const [text, setText] = useState(display(value, blankZero, decimals));
  const [syncedValue, setSyncedValue] = useState(value);

  // React's "adjust state while rendering" pattern: an outside change rewrites the text unless
  // it already shows that number. A cleared box stays empty while the form holds 0 for it
  // (web: `e.target.value ? sanitizedNumber(e.target.value) : 0`).
  // Object.is: NaN must count as unchanged, or the render would loop.
  if (!Object.is(value, syncedValue)) {
    setSyncedValue(value);
    const typed = text.trim() === '' ? null : toNumber(text);
    const shown = display(value, blankZero, decimals);
    const same =
      (typed === null && (shown === '' || value === 0)) ||
      (typed !== null && value !== null && value !== undefined && Math.abs(typed - value) < 1e-6);
    if (!same) setText(shown);
  }

  return (
    <View>
      <TextInput
        mode="outlined"
        dense
        label={label}
        value={text}
        editable={editable}
        keyboardType="decimal-pad"
        error={!!error}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        style={{ backgroundColor: editable ? palette.paper : palette.background }}
        right={suffix ? <TextInput.Affix text={suffix} /> : undefined}
        onChangeText={(next) => {
          setText(next);
          onChange?.(next.trim() === '' ? null : toNumber(next));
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
  outline: { borderRadius: 10 },
});
