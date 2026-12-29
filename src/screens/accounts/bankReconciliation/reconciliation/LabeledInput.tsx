import React from 'react';
import { StyleSheet, View, type TextInputProps } from 'react-native';
import { Text, TextInput } from 'react-native-paper';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';

type Props = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  icon?: string;
  disabled?: boolean;
} & Pick<
  TextInputProps,
  'placeholder' | 'keyboardType' | 'multiline' | 'numberOfLines' | 'autoFocus' | 'autoCapitalize'
>;

// The label-above outlined field of src/components/form/TextField for values kept in component
// state (web's uncontrolled-by-form TextFields in the reconciliation dialogs and filters).
export default function LabeledInput({
  label,
  value,
  onChangeText,
  icon,
  disabled,
  ...inputProps
}: Props) {
  const { palette } = useAppTheme();

  return (
    <View>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      <TextInput
        mode="outlined"
        accessibilityLabel={label}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        activeOutlineColor={palette.primary}
        placeholderTextColor={palette.textSecondary}
        textColor={palette.textPrimary}
        style={{ backgroundColor: palette.paper }}
        contentStyle={styles.content}
        value={value}
        onChangeText={onChangeText}
        disabled={disabled}
        left={
          icon ? <TextInput.Icon icon={icon} color={palette.textSecondary} size={20} /> : undefined
        }
        {...inputProps}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
  content: { fontFamily: fonts.regular },
});
