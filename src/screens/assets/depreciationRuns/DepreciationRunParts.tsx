// Mobile building blocks the depreciation run screens share. Web's NewDepreciationRunDialogContent
// and DepreciationRunViewDialogContent draw the same pieces on a phone: the label / value Field,
// the "Total Charge for Period" box, the section titles, the outlined cards and the journal card.
// The forms keep their values in component state like web, so they also share a labelled text
// field and a switch row (web TextField and FormControlLabel + Switch).

import React from 'react';
import { Pressable, StyleSheet, View, type KeyboardTypeOptions } from 'react-native';
import { Divider, HelperText, Switch, Text, TextInput } from 'react-native-paper';
import type { AssetAmount } from '../../../api/modules/assets/types';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { fmt } from './depreciationRunFormat';

const preview = dictionary.assets.depreciationRuns.form.preview;

/** Web Field: the label on the left, the value on the right, '-' when there is none. */
export function FieldRow({
  label,
  value,
  numeric,
}: {
  label: string;
  value?: string | number | null;
  // Amounts line up their digits (web fontVariantNumeric: 'tabular-nums').
  numeric?: boolean;
}) {
  const { palette } = useAppTheme();
  const shown = value === null || value === undefined || value === '' ? '-' : String(value);
  return (
    <View style={styles.field} accessible accessibilityLabel={`${label}: ${shown}`}>
      <Text variant="bodySmall" style={[styles.fieldLabel, { color: palette.textSecondary }]}>
        {label}
      </Text>
      <Text
        variant="bodyMedium"
        style={[styles.fieldValue, numeric && styles.numeric, { color: palette.textPrimary }]}
      >
        {shown}
      </Text>
    </View>
  );
}

/** Web's outlined Paper (a row of the preview or of the view). */
export function OutlinedCard({ children }: { children: React.ReactNode }) {
  const { palette } = useAppTheme();
  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      {children}
    </View>
  );
}

/** Web's "Total Charge for Period" box (outlined, on the action.hover tint). */
export function TotalBox({ label, amount }: { label: string; amount: number }) {
  const { palette, isDark } = useAppTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${fmt(amount)}`}
      style={[
        styles.total,
        {
          borderColor: palette.divider,
          // MUI action.hover in the light and dark themes.
          backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.04)',
        },
      ]}
    >
      <Text variant="titleSmall" style={[styles.totalLabel, { color: palette.textPrimary }]}>
        {label}
      </Text>
      <Text variant="titleLarge" style={[styles.numeric, { color: palette.textPrimary }]}>
        {fmt(amount)}
      </Text>
    </View>
  );
}

/** Web's subtitle2 headings in text.secondary ("By Category", "Journal"…). */
export function SectionTitle({ children }: { children: React.ReactNode }) {
  const { palette } = useAppTheme();
  return (
    <Text
      variant="titleSmall"
      accessibilityRole="header"
      style={[styles.section, { color: palette.textSecondary }]}
    >
      {children}
    </Text>
  );
}

/** A journal (posted, or to be posted): its cost centers, the debit and credit ledgers, amount. */
export function JournalCard({
  caption,
  debit,
  credit,
  amount,
}: {
  caption?: string | null;
  debit?: string | null;
  credit?: string | null;
  amount?: AssetAmount | null;
}) {
  const { palette } = useAppTheme();
  const line = (label: string, value: string, strong = false) => (
    <View style={styles.journalLine}>
      <Text
        variant="bodyMedium"
        style={[
          strong ? styles.strong : null,
          { color: strong ? palette.textPrimary : palette.textSecondary },
        ]}
      >
        {label}
      </Text>
      <Text
        variant="bodyMedium"
        style={[styles.journalValue, strong && styles.strong, { color: palette.textPrimary }]}
      >
        {value}
      </Text>
    </View>
  );

  return (
    <OutlinedCard>
      {caption ? (
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {caption}
        </Text>
      ) : null}
      {line(preview.debit, debit ?? '')}
      {line(preview.credit, credit ?? '')}
      <Divider style={styles.journalDivider} />
      {line(preview.amount, fmt(amount), true)}
    </OutlinedCard>
  );
}

/** Web TextField in a form kept in component state: the label above, then help or the error. */
export function LabeledInput({
  label,
  value,
  onChangeText,
  helper,
  error,
  invalid,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  helper?: string;
  // A message under the field (the server's validation error).
  error?: string;
  // Red outline without a message (web TextField `error`).
  invalid?: boolean;
  keyboardType?: KeyboardTypeOptions;
}) {
  const { palette } = useAppTheme();
  return (
    <View>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      <TextInput
        mode="outlined"
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        error={invalid || !!error}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        activeOutlineColor={palette.primary}
        textColor={palette.textPrimary}
        style={{ backgroundColor: palette.paper }}
      />
      <FieldHelper helper={helper} error={error} />
    </View>
  );
}

/** The text under a field: the error when there is one, otherwise the help (if any). */
export function FieldHelper({ helper, error }: { helper?: string; error?: string }) {
  if (error) return <HelperText type="error">{error}</HelperText>;
  return helper ? <HelperText type="info">{helper}</HelperText> : null;
}

/** Web FormControlLabel + Switch (the switch, then its label): the whole row toggles. */
export function SwitchRow({
  label,
  value,
  onValueChange,
}: {
  label: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}) {
  const { palette } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => onValueChange(!value)}
      style={styles.switchRow}
    >
      <Switch value={value} onValueChange={onValueChange} />
      <Text variant="bodyLarge" style={[styles.switchLabel, { color: palette.textPrimary }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  fieldLabel: { flexShrink: 0 },
  fieldValue: { flexShrink: 1, textAlign: 'right' },
  numeric: { fontVariant: ['tabular-nums'] },
  card: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 6 },
  total: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  totalLabel: { flexShrink: 1, fontFamily: fonts.semiBold },
  section: { fontFamily: fonts.semiBold, marginTop: 4 },
  journalLine: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  journalValue: { flexShrink: 1, textAlign: 'right' },
  journalDivider: { marginVertical: 2 },
  strong: { fontFamily: fonts.semiBold },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  switchLabel: { flex: 1 },
});
