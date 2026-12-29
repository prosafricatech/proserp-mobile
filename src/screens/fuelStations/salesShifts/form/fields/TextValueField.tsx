// The shift form's plain MUI TextFields (reference, narration, description): a label-above
// outlined field like components/form/TextField, controlled by value and onChange because the
// shift form sets its values itself (web setValue on every change).

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { HelperText, Text, TextInput } from 'react-native-paper';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

type Props = {
  label: string;
  value: string | null | undefined;
  onChange: (text: string) => void;
  error?: string;
  placeholder?: string;
  /** Web multiline rows={2}. */
  multiline?: boolean;
  disabled?: boolean;
};

export default function TextValueField({
  label,
  value,
  onChange,
  error,
  placeholder,
  multiline,
  disabled,
}: Props) {
  const { palette } = useAppTheme();

  return (
    <View>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      <TextInput
        mode="outlined"
        dense
        value={value ?? ''}
        placeholder={placeholder}
        placeholderTextColor={palette.textSecondary}
        multiline={multiline}
        numberOfLines={multiline ? 2 : undefined}
        disabled={disabled}
        error={!!error}
        accessibilityLabel={label}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        activeOutlineColor={palette.primary}
        textColor={palette.textPrimary}
        style={[{ backgroundColor: palette.paper }, multiline ? styles.multiline : null]}
        onChangeText={onChange}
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
  multiline: { minHeight: 64 },
});
