// Port of the uncontrolled percentage TextField of live-repo projectManagement/projects/profile/
// wbs/WBSForm.jsx and task/TasksForm.jsx (defaultValue + onChange, "%" end adornment). The box
// keeps what the user typed; the form decides what it stores (web setValue in onChange).
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { HelperText, Text, TextInput } from 'react-native-paper';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

// Web input-sanitization-helpers sanitizedNumber(): drop thousands separators, then parseFloat
// (NaN for text that is not a number, which the form's typeError reports).
export const sanitizedNumber = (text: string) => parseFloat(text.replace(/,/g, ''));

type Props = {
  label: string;
  defaultValue?: number | string | null;
  onChangeText: (text: string) => void;
  error?: string;
};

export default function PercentField({ label, defaultValue, onChangeText, error }: Props) {
  const { palette } = useAppTheme();
  const [text, setText] = useState(
    defaultValue === null || defaultValue === undefined ? '' : String(defaultValue)
  );

  return (
    <View>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      <TextInput
        mode="outlined"
        value={text}
        keyboardType="decimal-pad"
        accessibilityLabel={label}
        error={!!error}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        activeOutlineColor={palette.primary}
        textColor={palette.textPrimary}
        style={{ backgroundColor: palette.paper }}
        contentStyle={styles.content}
        right={<TextInput.Affix text="%" />}
        onChangeText={(next) => {
          setText(next);
          onChangeText(next);
        }}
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
  content: { fontFamily: fonts.regular },
  helper: { marginBottom: 4 },
});
