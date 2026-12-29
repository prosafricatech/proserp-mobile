import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { Organization } from '../../../../auth/types';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import RecurringTag, { RECURRING_SOURCE } from '../../recurringTransactions/RecurringTag';
import type { Receipt } from './receiptQueries';

const d = dictionary.accountsExtra.receiptsTransfers.document;

const twoDecimals = (value: number) =>
  value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Web toLocaleString('en-US', { style: 'currency', currency }) with two decimals.
const currencyTotal = (value: number, currencyCode?: string) => {
  try {
    return value.toLocaleString('en-US', {
      style: 'currency',
      currency: currencyCode,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  } catch {
    return `${currencyCode ?? ''} ${twoDecimals(value)}`.trim();
  }
};

type Props = {
  receipt: Receipt;
  organization: Organization;
};

// Port of live-repo accounts/transactions/receipts/ReceiptOnScreen.tsx: the receipt voucher on
// screen (the PDF button shows ReceiptPDF, receiptHtml.ts). The lines table keeps its four
// columns; the metadata grid wraps two per row.
export default function ReceiptOnScreen({ receipt, organization }: Props) {
  const { palette, isDark } = useAppTheme();
  const currencyCode = receipt.currency?.code;
  const mainColor = organization.settings?.main_color || '#2113AD';
  const headerColor = isDark ? '#29f096' : mainColor;
  const contrastText = organization.settings?.contrast_text || '#FFFFFF';
  const costCenters = receipt.cost_centers ?? [];
  const totalAmount = receipt.items.reduce((total, item) => total + Number(item.amount || 0), 0);
  const showExchangeRate = !!receipt.exchange_rate && receipt.exchange_rate !== 1;

  const meta = (label: string, value: string, labelColor = headerColor) => (
    <View key={label} style={styles.meta}>
      <Text style={[styles.metaLabel, { color: labelColor }]}>{label}</Text>
      <Text style={[styles.metaValue, { color: palette.textPrimary }]}>{value}</Text>
    </View>
  );

  const headerCell = (label: string, style: object) => (
    <Text style={[styles.cell, styles.headText, style, { color: contrastText }]}>{label}</Text>
  );

  return (
    <View style={styles.wrap}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: mainColor }]}>
        <Text style={[styles.title, { color: headerColor }]}>{d.receiptTitle}</Text>
        <View style={styles.numberRow}>
          <Text style={[styles.number, { color: palette.textPrimary }]}>{receipt.voucherNo}</Text>
          {receipt.system_source === RECURRING_SOURCE ? <RecurringTag /> : null}
        </View>
        {receipt.reference ? (
          <Text style={{ color: palette.textSecondary }}>
            {format(d.reference, { reference: receipt.reference })}
          </Text>
        ) : null}
      </View>

      {receipt.cancelled_at ? (
        <View
          accessibilityRole="alert"
          style={[styles.cancelled, { backgroundColor: palette.error }]}
        >
          <Text style={styles.cancelledTitle}>
            {format(d.cancelledOn, { date: readableDate(receipt.cancelled_at, true) })}
          </Text>
          {receipt.cancel_reason ? (
            <Text style={styles.cancelledText}>
              {format(d.reason, { reason: receipt.cancel_reason })}
            </Text>
          ) : null}
        </View>
      ) : null}

      {/* Metadata */}
      <View style={styles.metaGrid}>
        {meta(d.transactionDate, readableDate(receipt.transactionDate))}
        {meta(d.receivingAccount, receipt.debitLedgerName)}
        {meta(d.transactionCurrency, `${receipt.currency?.name ?? ''} (${currencyCode ?? ''})`)}
        {showExchangeRate ? meta(d.exchangeRate, twoDecimals(Number(receipt.exchange_rate))) : null}
        {costCenters.length > 0
          ? meta(
              costCenters.length > 1 ? d.costCenters : d.costCenter,
              costCenters.map((costCenter) => costCenter.name).join(', ')
            )
          : null}
      </View>

      {/* Lines */}
      <View style={[styles.table, { borderColor: palette.divider }]}>
        <View style={[styles.tableRow, { backgroundColor: mainColor }]}>
          {headerCell(d.serialNumber, styles.serial)}
          {headerCell(d.fromCredit, styles.wide)}
          {headerCell(d.description, styles.wide)}
          {headerCell(format(d.amount, { currency: currencyCode ?? '' }), styles.amount)}
        </View>
        {receipt.items.map((item, index) => (
          <View
            key={index}
            style={[
              styles.tableRow,
              { backgroundColor: index % 2 === 1 ? palette.background : palette.paper },
            ]}
          >
            <Text style={[styles.cell, styles.serial, { color: palette.textPrimary }]}>
              {index + 1}
            </Text>
            <Text style={[styles.cell, styles.wide, { color: palette.textPrimary }]}>
              {item.creditLedgerName}
            </Text>
            <Text style={[styles.cell, styles.wide, { color: palette.textPrimary }]}>
              {item.description}
            </Text>
            <Text style={[styles.cell, styles.amount, styles.mono, { color: palette.textPrimary }]}>
              {twoDecimals(Number(item.amount || 0))}
            </Text>
          </View>
        ))}
      </View>

      {/* Total */}
      <View
        style={[
          styles.totalBox,
          { backgroundColor: palette.background, borderColor: palette.divider },
        ]}
      >
        <Text style={[styles.totalText, { color: headerColor }]}>{d.totalReceipt}</Text>
        <Text style={[styles.totalText, styles.mono, styles.totalValue, { color: headerColor }]}>
          {currencyTotal(totalAmount, currencyCode)}
        </Text>
      </View>

      {/* Web leaves these two labels in the default text colour. */}
      <View style={styles.metaGrid}>
        {meta(d.narration, receipt.narration ?? '', palette.textPrimary)}
        {meta(d.postedBy, receipt.creator?.name ?? '', palette.textPrimary)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 16 },
  header: { alignItems: 'center', gap: 4, paddingBottom: 12, borderBottomWidth: 2 },
  title: { fontFamily: fonts.bold, fontSize: 22, textAlign: 'center' },
  numberRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  number: { fontFamily: fonts.bold, fontSize: 17 },
  cancelled: { borderRadius: 4, padding: 12, gap: 2 },
  cancelledTitle: { color: '#FFFFFF', fontFamily: fonts.bold, fontSize: 15 },
  cancelledText: { color: '#FFFFFF', fontSize: 13 },
  metaGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  meta: { flexBasis: '50%', paddingRight: 8, gap: 2 },
  metaLabel: { fontFamily: fonts.semiBold, fontSize: 13 },
  metaValue: { fontSize: 15 },
  table: { borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  tableRow: { flexDirection: 'row', alignItems: 'flex-start' },
  cell: { paddingHorizontal: 6, paddingVertical: 8, fontSize: 13 },
  headText: { fontFamily: fonts.semiBold },
  // Web ReceiptPDF column widths: S/N 0.3 | From (Credit) 2 | Description 2 | Amount 1.5.
  serial: { flex: 0.45 },
  wide: { flex: 2 },
  amount: { flex: 1.5, textAlign: 'right' },
  mono: { fontVariant: ['tabular-nums'] },
  totalBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 4,
    padding: 16,
    gap: 8,
  },
  totalText: { fontFamily: fonts.bold, fontSize: 17 },
  totalValue: { flex: 1, textAlign: 'right' },
});
