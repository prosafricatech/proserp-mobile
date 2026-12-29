import React, { useState } from 'react';
import { StyleSheet, View, type KeyboardTypeOptions } from 'react-native';
import { Divider, HelperText, Icon, Text, TextInput } from 'react-native-paper';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

// Small pieces shared by the invoice and adjustment screens of the sales counter.

// Web <Alert variant="outlined" severity="info">.
export function InfoNotice({ message }: { message: string }) {
  const { palette } = useAppTheme();
  return (
    <View style={[styles.notice, { borderColor: palette.info }]}>
      <Icon source="information-outline" size={20} color={palette.info} />
      <Text style={[styles.noticeText, { color: palette.textPrimary }]}>{message}</Text>
    </View>
  );
}

// A labelled text input for values kept with setValue (web's item rows set every change with
// shouldValidate, so they are not bound through a Controller).
export function InputField({
  label,
  value,
  onChangeText,
  error,
  keyboardType,
  multiline,
  disabled,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  error?: string;
  keyboardType?: KeyboardTypeOptions;
  multiline?: boolean;
  disabled?: boolean;
}) {
  const { palette } = useAppTheme();
  return (
    <View>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      <TextInput
        mode="outlined"
        value={value}
        onChangeText={onChangeText}
        accessibilityLabel={label}
        keyboardType={keyboardType}
        multiline={multiline}
        disabled={disabled}
        error={!!error}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        activeOutlineColor={palette.primary}
        textColor={palette.textPrimary}
        style={{ backgroundColor: palette.paper }}
      />
      {error ? (
        <HelperText type="error" visible>
          {error}
        </HelperText>
      ) : null}
    </View>
  );
}

// Web CommaSeparatedField quantity / rate inputs: the typed text stays as typed (so "12." can
// be finished) and the form gets web's parseFloat(text.replace(/,/g, '')) || 0. The text is
// read from `value` when the input mounts; remount it (key) to show an outside change.
export function AmountInput({
  label,
  value,
  onChange,
  error,
  blankZero,
}: {
  label: string;
  value: number | string | null | undefined;
  onChange: (value: number) => void;
  error?: string;
  // Show an empty box instead of 0 (the add-line form starts at 0).
  blankZero?: boolean;
}) {
  const [text, setText] = useState(() =>
    value === null || value === undefined || value === '' || (blankZero && !Number(value))
      ? ''
      : String(value)
  );
  return (
    <InputField
      label={label}
      value={text}
      keyboardType="decimal-pad"
      error={error}
      onChangeText={(next) => {
        setText(next);
        onChange(parseFloat(next.replace(/,/g, '')) || 0);
      }}
    />
  );
}

// The "Summary" block of the invoice and adjustment forms (Total, VAT Amount, Grand Total).
export function SummaryCard({
  title,
  lines,
}: {
  title: string;
  lines: { key: string; label: string; value: string }[];
}) {
  const { palette } = useAppTheme();
  return (
    <View
      style={[styles.summary, { borderColor: palette.divider, backgroundColor: palette.paper }]}
    >
      <Text style={[styles.summaryTitle, { color: palette.textPrimary }]}>{title}</Text>
      <Divider />
      {lines.map((line) => (
        <View key={line.key} style={styles.summaryLine}>
          <Text style={{ color: palette.textSecondary }}>{`${line.label}:`}</Text>
          <Text style={[styles.summaryValue, { color: palette.textPrimary }]}>{line.value}</Text>
        </View>
      ))}
    </View>
  );
}

// A caption over a value: the label web shows as a tooltip on each figure of a line.
export function Figure({
  label,
  value,
  align = 'left',
}: {
  label: string;
  value: string;
  align?: 'left' | 'center' | 'right';
}) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.figure} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text variant="labelSmall" style={{ color: palette.textSecondary, textAlign: align }}>
        {label}
      </Text>
      <Text style={{ color: palette.textPrimary, textAlign: align }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
  },
  noticeText: { flex: 1 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
  summary: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 6 },
  summaryTitle: { fontFamily: fonts.semiBold, fontSize: 16, textAlign: 'center' },
  summaryLine: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  summaryValue: { fontFamily: fonts.semiBold, flexShrink: 1, textAlign: 'right' },
  figure: { flex: 1, gap: 2 },
});
