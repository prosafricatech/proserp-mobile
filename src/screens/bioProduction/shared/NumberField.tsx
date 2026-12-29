// Port of live-repo bioProduction/NumberField.tsx: a number box for money, quantities and
// counts. It shows thousands separators (web CommaSeparatedField) and keeps the plain number as
// text ("1500.5"); no negatives, and whole numbers only with `integer` (a count of animals).
// FormNumber is the same box wired to a react-hook-form field.

import React from 'react';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { HelperText, Text, TextInput } from 'react-native-paper';
import { formatCommaSeparatedValue } from '../../../components/form/AmountField';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';

export type NumberFieldProps = {
  label: string;
  value?: string | number | null;
  /** Called with the plain number as text ("1500.5"), without the thousands separators. */
  onChange: (plain: string) => void;
  /** Whole numbers only: no decimal point. */
  integer?: boolean;
  /** true marks the field; a string is also shown as the message under it. */
  error?: boolean | string;
  helperText?: string;
  disabled?: boolean;
  placeholder?: string;
  /** Text after the number, such as a unit ("kg"). */
  suffix?: string;
  onBlur?: () => void;
};

const DECIMAL = /^\d*\.?\d*$/;
const WHOLE = /^\d*$/;

export default function NumberField({
  label,
  value,
  onChange,
  integer = false,
  error,
  helperText,
  disabled = false,
  placeholder,
  suffix,
  onBlur,
}: NumberFieldProps) {
  const { palette } = useAppTheme();
  const errorMessage = typeof error === 'string' ? error : undefined;
  const message = helperText ?? errorMessage;

  return (
    <View>
      {label ? <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text> : null}
      <TextInput
        mode="outlined"
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        activeOutlineColor={palette.primary}
        textColor={palette.textPrimary}
        placeholderTextColor={palette.textSecondary}
        style={{ backgroundColor: palette.paper }}
        keyboardType={integer ? 'number-pad' : 'decimal-pad'}
        accessibilityLabel={label}
        placeholder={placeholder}
        value={formatCommaSeparatedValue(value)}
        disabled={disabled}
        error={!!error}
        onBlur={onBlur}
        onChangeText={(text) => {
          const plain = text.replace(/,/g, '');
          if (plain === '' || (integer ? WHOLE : DECIMAL).test(plain)) onChange(plain);
        }}
        right={suffix ? <TextInput.Affix text={suffix} /> : undefined}
      />
      {message ? (
        <HelperText type={error ? 'error' : 'info'} visible>
          {message}
        </HelperText>
      ) : null}
    </View>
  );
}

type FormNumberProps<T extends FieldValues> = Omit<
  NumberFieldProps,
  'value' | 'onChange' | 'onBlur' | 'error'
> & {
  control: Control<T>;
  name: Path<T>;
  /** Also told the plain value on every change (web onValue). */
  onValue?: (plain: string) => void;
};

/** NumberField wired to a react-hook-form field; the field's error is shown under it. */
export function FormNumber<T extends FieldValues>({
  control,
  name,
  onValue,
  helperText,
  ...rest
}: FormNumberProps<T>) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <NumberField
          {...rest}
          value={field.value}
          onBlur={field.onBlur}
          error={fieldState.error?.message ?? !!fieldState.error}
          helperText={fieldState.error ? undefined : helperText}
          onChange={(plain) => {
            field.onChange(plain);
            onValue?.(plain);
          }}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
});
