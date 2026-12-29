import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { formatAmount } from './format';
import InlineAlert from '../../../../components/common/InlineAlert';

const t = dictionary.accountsExtra.bankReconciliation.summary;

type Props = {
  closingBalance: number;
  bookBalance: number;
  difference: number;
  // The backend's own AMOUNT_TOLERANCE, so this box and the Complete button agree.
  tolerance?: number;
  isCompleted?: boolean;
};

// Port of live-repo accounts/bankReconciliation/reconciliation/DifferenceSummary.tsx.
export default function DifferenceSummary({
  closingBalance,
  bookBalance,
  difference,
  tolerance = 0.01,
  isCompleted = false,
}: Props) {
  const { palette } = useAppTheme();
  // Round to cents first — a stored 0.0100000003 would otherwise fail a "<= 0.01" check.
  const isBalanced = Math.abs(Math.round(difference * 100) / 100) <= tolerance;

  const figure = (label: string, amount: number, color = palette.textPrimary) => (
    <View style={styles.figure}>
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={[styles.amount, { color }]}>{formatAmount(amount)}</Text>
    </View>
  );

  return (
    <View style={[styles.box, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <View style={styles.row}>
        {figure(t.closingBalance, closingBalance)}
        {figure(t.bookBalance, bookBalance)}
        {figure(t.difference, difference, isBalanced ? palette.success : palette.error)}
      </View>
      {isCompleted ? (
        <InlineAlert severity={isBalanced ? 'success' : 'info'}>{t.completed}</InlineAlert>
      ) : isBalanced ? (
        <InlineAlert severity="success">{t.balanced}</InlineAlert>
      ) : (
        <InlineAlert severity="warning">{t.unbalanced}</InlineAlert>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 12 },
  row: { flexDirection: 'row', gap: 8 },
  figure: { flex: 1 },
  amount: { fontFamily: fonts.semiBold, fontSize: 16, marginTop: 2 },
});
