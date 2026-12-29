// The small fields of live-repo's certificate forms (CertificateForm, CertifiedTasksItemForm,
// CertifiedAdjustments): MUI TextFields those forms drive with watch() / setValue(), so each
// change can mark the form dirty and validate on its own terms. Label above, like the rest of the
// mobile forms.
import React from 'react';
import { StyleSheet } from 'react-native';
import { HelperText, Text, TextInput } from 'react-native-paper';
import { formatCommaSeparatedValue } from '../../../../../../../../components/form/AmountField';
import { fonts } from '../../../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../../../theme/ThemeProvider';

type FieldFrameProps = {
  label: string;
  error?: string;
  // Shown under the field when there is no error.
  helper?: string;
  children: React.ReactNode;
};

function FieldFrame({ label, error, helper, children }: FieldFrameProps) {
  const { palette } = useAppTheme();
  return (
    <>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      {children}
      <HelperText type={error ? 'error' : 'info'} visible={!!error || !!helper}>
        {error ?? helper}
      </HelperText>
    </>
  );
}

type NumberProps = {
  label: string;
  value: number | string | null | undefined;
  // The raw text ("1234.5"); undefined once the field is emptied, like web's onChange.
  onChange: (value: string | undefined) => void;
  error?: string;
  helper?: string;
  // Web's end adornment (the task's measurement unit).
  affix?: string;
};

// Web CommaSeparatedField: shows 1,234.5 while the form keeps "1234.5".
export function LineNumberField({ label, value, onChange, error, helper, affix }: NumberProps) {
  const { palette } = useAppTheme();
  return (
    <FieldFrame label={label} error={error} helper={helper}>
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
        error={!!error}
        right={affix ? <TextInput.Affix text={affix} /> : undefined}
        onChangeText={(text) => {
          const raw = text.replace(/,/g, '');
          if (raw === '') onChange(undefined);
          else if (/^\d*\.?\d*$/.test(raw)) onChange(raw);
        }}
      />
    </FieldFrame>
  );
}

type TextProps = {
  label: string;
  value: string;
  onChange?: (value: string) => void;
  error?: string;
  multiline?: boolean;
  // Web's read-only fields (the task rate).
  readOnly?: boolean;
  maxLength?: number;
};

export function LineTextField({
  label,
  value,
  onChange,
  error,
  multiline,
  readOnly,
  maxLength,
}: TextProps) {
  const { palette } = useAppTheme();
  return (
    <FieldFrame label={label} error={error}>
      <TextInput
        mode="outlined"
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        activeOutlineColor={palette.primary}
        textColor={palette.textPrimary}
        style={{ backgroundColor: palette.paper }}
        contentStyle={styles.content}
        accessibilityLabel={label}
        value={value}
        error={!!error}
        editable={!readOnly}
        multiline={multiline}
        numberOfLines={multiline ? 2 : undefined}
        maxLength={maxLength}
        onChangeText={onChange}
      />
    </FieldFrame>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
  content: { fontFamily: fonts.regular },
});
