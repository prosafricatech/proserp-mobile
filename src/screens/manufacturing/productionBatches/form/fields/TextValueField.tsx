// The batch form's plain MUI TextFields (remarks): a label-above outlined field like
// components/form/TextField, controlled by value and onChange because the batch form and its
// line forms set their values themselves (web setValue / register).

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
};

export default function TextValueField({ label, value, onChange, error }: Props) {
  const { palette } = useAppTheme();

  return (
    <View>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      <TextInput
        mode="outlined"
        dense
        value={value ?? ''}
        error={!!error}
        accessibilityLabel={label}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        activeOutlineColor={palette.primary}
        textColor={palette.textPrimary}
        style={{ backgroundColor: palette.paper }}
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
});
