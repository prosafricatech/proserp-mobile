import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { SalesOrder } from '../../../../api/modules/pos/sales/types';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { currencyTwoDecimals } from '../saleHtml';
import { receiptTotals, receiptUnitPrice, receiptVatFactor } from './saleReceiptHtml';

const t = dictionary.posExtra.counter.receipt;

// Port of live-repo pos/counter/saleReceipt/SaleReceiptOnScreen.tsx: the compact item list a
// TRA-connected organization reviews before posting the sale to the VFD.
export default function SaleReceiptOnScreen({ sale }: { sale: SalesOrder }) {
  const { isDark } = useAppTheme();
  const color = isDark ? 'white' : 'black';
  const { vatAmount, totalWithVat } = receiptTotals(sale);

  const formatCurrency = (amount: number) => currencyTwoDecimals(amount, sale.currency?.code);

  const row = (label: string, value: string) => (
    <View key={label} style={styles.pair}>
      <Text style={[styles.text, styles.bold, styles.flex, { color }]}>{label}</Text>
      <Text style={[styles.text, styles.flex, styles.end, { color }]}>{value}</Text>
    </View>
  );

  return (
    <View>
      {(sale.sale_items ?? []).map((item, index) => (
        <View key={`${item.product?.name}-${index}`} style={styles.item}>
          <Text style={[styles.text, { color }]}>{item.product?.name}</Text>
          <View style={styles.pair}>
            <Text style={[styles.text, styles.flex, { color }]}>
              {`${item.quantity} ${item.measurement_unit?.symbol ?? ''} × ${receiptUnitPrice(
                sale,
                item
              )}`}
            </Text>
            <Text style={[styles.text, styles.flex, styles.end, { color }]}>
              {formatCurrency(item.quantity * item.rate * receiptVatFactor(sale, item))}
            </Text>
          </View>
        </View>
      ))}

      <View style={[styles.item, styles.totals, { borderBottomColor: color }]}>
        {row(t.total, formatCurrency(sale.amount))}
        {sale.vat_percentage > 0 ? (
          <>
            {row(t.vat, formatCurrency(vatAmount))}
            {row(t.totalVatIncl, formatCurrency(totalWithVat))}
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  item: { borderBottomWidth: 1, borderBottomColor: '#484848', paddingVertical: 4 },
  totals: { marginTop: 8 },
  pair: { flexDirection: 'row', alignItems: 'flex-end' },
  flex: { flex: 1 },
  end: { textAlign: 'right' },
  text: { fontSize: 12, lineHeight: 15 },
  bold: { fontFamily: fonts.bold },
});
