// Mobile stand-in for the shift form's MUI TextField with web's CommaSeparatedField: a number
// shown with thousands separators (1,234.5) while the form keeps the number. It keeps the typed
// text, so "12." survives, and only rewrites it when the number changes from outside.

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { HelperText, Text, TextInput } from 'react-native-paper';
import { formatCommaSeparatedValue } from '../../../../../components/form/AmountField';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

type Props = {
  label: string;
  value: number | '' | null | undefined;
  /** The number typed (null when empty) and the raw text without separators. */
  onChange?: (value: number | null, raw: string) => void;
  error?: string;
  /** Shown under the field when there is no error (web helperText). */
  helper?: string;
  disabled?: boolean;
  /** Shown but not editable (web InputProps readOnly). */
  readOnly?: boolean;
  placeholder?: string;
  textColor?: string;
  bold?: boolean;
};

const toText = (value: number | '' | null | undefined) =>
  value === null || value === undefined || value === '' || Number.isNaN(value)
    ? ''
    : String(Math.round(value * 1e6) / 1e6);

export default function NumberField({
  label,
  value,
  onChange,
  error,
  helper,
  disabled,
  readOnly,
  placeholder,
  textColor,
  bold,
}: Props) {
  const { palette } = useAppTheme();
  const [text, setText] = useState(toText(value));
  const [syncedValue, setSyncedValue] = useState(value);

  // Adjust state while rendering: an outside change of `value` rewrites the text, typing that
  // already matches it is kept.
  if (value !== syncedValue) {
    setSyncedValue(value);
    const typed = text.trim() === '' ? null : Number(text);
    const next = value === '' || value === null || value === undefined ? null : value;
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
            ? typeof value === 'number' && !Number.isNaN(value)
              ? value.toLocaleString()
              : ''
            : formatCommaSeparatedValue(text)
        }
        placeholder={placeholder}
        keyboardType="decimal-pad"
        editable={!readOnly && !disabled}
        disabled={disabled}
        error={!!error}
        accessibilityLabel={label}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        activeOutlineColor={palette.primary}
        textColor={textColor ?? palette.textPrimary}
        style={[
          { backgroundColor: readOnly ? palette.background : palette.paper },
          bold ? styles.bold : null,
        ]}
        onChangeText={(next) => {
          const raw = next.replace(/,/g, '');
          if (raw !== '' && !/^\d*\.?\d*$/.test(raw)) return;
          setText(raw);
          onChange?.(raw === '' || raw === '.' ? null : Number(raw), raw);
        }}
      />
      {error || helper ? (
        <HelperText type={error ? 'error' : 'info'} visible>
          {error ?? helper}
        </HelperText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
  bold: { fontFamily: fonts.bold },
});
