import React from 'react';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import { StyleSheet } from 'react-native';
import { HelperText, Text, TextInput } from 'react-native-paper';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';

// Web formatCommaSeparatedValue: shows 1,234.5 while the form keeps the raw "1234.5".
export const formatCommaSeparatedValue = (value: string | number | null | undefined) => {
  if (value === null || value === undefined || value === '') return '';
  const raw = String(value).replace(/,/g, '');
  if (!/^\d*\.?\d*$/.test(raw)) return '';
  const [intPart, decimalPart = ''] = raw.split('.');
  const formattedInt = intPart ? Number(intPart).toLocaleString('en-US') : '0';
  return raw.includes('.') ? `${formattedInt}.${decimalPart}` : formattedInt;
};

type Props<T extends FieldValues> = {
  control: Control<T>;
  name: Path<T>;
  label: string;
  disabled?: boolean;
  helper?: string;
};

// Comma-separated number field used by the HR payroll type forms.
export default function AmountField<T extends FieldValues>({
  control,
  name,
  label,
  disabled,
  helper,
}: Props<T>) {
  const { palette } = useAppTheme();

  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
        <>
          {label ? (
            <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
          ) : null}
          <TextInput
            mode="outlined"
            outlineStyle={styles.outline}
            outlineColor={palette.divider}
            activeOutlineColor={palette.primary}
            textColor={palette.textPrimary}
            style={{ backgroundColor: palette.paper }}
            keyboardType="decimal-pad"
            accessibilityLabel={label}
            value={formatCommaSeparatedValue(value)}
            disabled={disabled}
            error={!!error}
            onBlur={onBlur}
            onChangeText={(text) => {
              const raw = text.replace(/,/g, '');
              if (raw === '' || /^\d*\.?\d*$/.test(raw)) onChange(raw);
            }}
          />
          <HelperText type={error ? 'error' : 'info'} visible={!!error || !!helper}>
            {error?.message ?? helper}
          </HelperText>
        </>
      )}
    />
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
});
