import React from 'react';
import { StyleSheet, View } from 'react-native';
import { HelperText, Text, TextInput } from 'react-native-paper';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

type Props = {
  label: string;
  value: string;
  // Web InputProps endAdornment (e.g. the unit symbol).
  suffix?: string;
  error?: string;
};

// A field web shows with readOnly / disabled: same look as the form fields, not editable.
export default function ReadOnlyField({ label, value, suffix, error }: Props) {
  const { palette } = useAppTheme();
  return (
    <View>
      {label ? <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text> : null}
      <TextInput
        mode="outlined"
        value={value}
        editable={false}
        error={!!error}
        accessibilityLabel={label}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        textColor={palette.textSecondary}
        style={{ backgroundColor: palette.background }}
        right={suffix ? <TextInput.Affix text={suffix} /> : undefined}
      />
      <HelperText type="error" visible={!!error} style={styles.helper}>
        {error}
      </HelperText>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
  helper: { marginBottom: 4 },
});
