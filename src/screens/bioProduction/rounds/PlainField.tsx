// The plain text boxes of the daily-record forms (reason, description, cause, remarks, payment
// reference): web's small MUI TextField, held in the form's own state like web (the forms do not
// use react-hook-form). It looks like the Bio Farming NumberField: the label above an outlined box.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { HelperText, Text, TextInput } from 'react-native-paper';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';

type Props = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  multiline?: boolean;
  /** true marks the box; a string is also shown under it. */
  error?: boolean | string;
  disabled?: boolean;
};

export default function PlainField({
  label,
  value,
  onChangeText,
  placeholder,
  maxLength,
  multiline = false,
  error,
  disabled = false,
}: Props) {
  const { palette } = useAppTheme();
  const message = typeof error === 'string' ? error : undefined;

  return (
    <View>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      <TextInput
        mode="outlined"
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        activeOutlineColor={palette.primary}
        textColor={palette.textPrimary}
        placeholderTextColor={palette.textSecondary}
        style={[{ backgroundColor: palette.paper }, multiline ? styles.multiline : null]}
        accessibilityLabel={label}
        placeholder={placeholder}
        value={value}
        maxLength={maxLength}
        multiline={multiline}
        disabled={disabled}
        error={!!error}
        onChangeText={onChangeText}
      />
      {message ? (
        <HelperText type="error" visible>
          {message}
        </HelperText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
  multiline: { minHeight: 72 },
});
