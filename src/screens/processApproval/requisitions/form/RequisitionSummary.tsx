import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, Text } from 'react-native-paper';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { formatAmount } from './itemMath';

const t = dictionary.processApproval.form.summary;

type Props = { totalAmount: number; vatableAmount: number; isPurchase: boolean };

// Port of live-repo RequisitionSummary.tsx.
export default function RequisitionSummary({ totalAmount, vatableAmount, isPurchase }: Props) {
  const { palette } = useAppTheme();

  const row = (label: string, value: number, strong = false) => (
    <View style={styles.row}>
      <Text style={{ color: palette.textSecondary }}>{label}</Text>
      <Text style={[strong ? styles.strong : styles.value, { color: palette.textPrimary }]}>
        {formatAmount(value)}
      </Text>
    </View>
  );

  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <Text style={[styles.title, { color: palette.textPrimary }]}>{t.title}</Text>
      <Divider style={styles.divider} />
      {row(t.total, totalAmount)}
      {isPurchase ? row(t.vat, vatableAmount) : null}
      {row(t.grandTotal, totalAmount + vatableAmount, true)}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 12 },
  title: { fontFamily: fonts.bold, fontSize: 16, textAlign: 'center' },
  divider: { marginVertical: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2 },
  value: { fontFamily: fonts.medium },
  strong: { fontFamily: fonts.bold, fontSize: 16 },
});
