// Mobile stand-in for the batch form's MUI TextFields with web's CommaSeparatedField: a number
// shown with thousands separators (1,234.5) while the form keeps the number (web
// sanitizedNumber). It keeps the typed text, so "12." survives, and only rewrites it when the
// number changes from outside. `suffix` is web's end adornment (a unit symbol, "%").

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { HelperText, Text, TextInput } from 'react-native-paper';
import { formatCommaSeparatedValue } from '../../../../../components/form/AmountField';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

type Props = {
  label: string;
  value: number | null | undefined;
  /** The number typed; null when empty. */
  onChange?: (value: number | null) => void;
  error?: string;
  suffix?: string | null;
  /** Shown but not editable (web InputProps readOnly). */
  readOnly?: boolean;
};

const toText = (value: number | null | undefined) =>
  value === null || value === undefined || Number.isNaN(value)
    ? ''
    : String(Math.round(value * 1e6) / 1e6);

export default function NumberField({ label, value, onChange, error, suffix, readOnly }: Props) {
  const { palette } = useAppTheme();
  const [text, setText] = useState(toText(value));
  const [syncedValue, setSyncedValue] = useState(value);

  // Adjust state while rendering: an outside change of `value` rewrites the text, typing that
  // already matches it is kept.
  // Object.is: a NaN value counts as unchanged (NaN !== NaN would set state on every render).
  if (!Object.is(value, syncedValue)) {
    setSyncedValue(value);
    const typed = text.trim() === '' || text === '.' ? null : Number(text);
    const next = value === null || value === undefined || Number.isNaN(value) ? null : value;
    const same =
      (typed === null && next === null) ||
      (typed !== null && next !== null && Math.abs(typed - next) < 1e-9);
    if (!same) setText(toText(value));
  }

  return (
    <View>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      <TextInput
        mode="outlined"
        dense
        value={
          readOnly
            ? value === null || value === undefined || Number.isNaN(value)
              ? ''
              : value.toLocaleString('en-US', { maximumFractionDigits: 6 })
            : formatCommaSeparatedValue(text)
        }
        keyboardType="decimal-pad"
        editable={!readOnly}
        error={!!error}
        accessibilityLabel={label}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        activeOutlineColor={palette.primary}
        textColor={palette.textPrimary}
        style={{ backgroundColor: readOnly ? palette.background : palette.paper }}
        right={suffix ? <TextInput.Affix text={suffix} /> : undefined}
        onChangeText={(next) => {
          const raw = next.replace(/,/g, '');
          if (raw !== '' && !/^\d*\.?\d*$/.test(raw)) return;
          setText(raw);
          onChange?.(raw === '' || raw === '.' ? null : Number(raw));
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
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
});
