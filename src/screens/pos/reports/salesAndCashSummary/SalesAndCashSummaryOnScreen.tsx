import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type {
  NamedAmount,
  SalesAndCashSummaryData,
} from '../../../../api/modules/accounts/financialReports/types';
import type { Organization } from '../../../../auth/types';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { fixed2 } from '../shared/amounts';
import { documentColors } from '../shared/posReportHtml';

const t = dictionary.pos.reports.salesAndCashSummary;

const sum = <T,>(items: T[], value: (item: T) => number) =>
  items.reduce((total, item) => total + (value(item) || 0), 0);

// Port of live-repo pos/reports/salesAndCashSummary/SalesAndCashSummaryOnScreen.tsx: revenue,
// collections, credit sales and receipts (combined or separate), fuel vouchers to internal
// ledgers, payments made, then the summary box.
export default function SalesAndCashSummaryOnScreen({
  reportData,
  organization,
  separateCreditSales,
}: {
  reportData: SalesAndCashSummaryData;
  organization: Organization;
  separateCreditSales: boolean;
}) {
  const { palette, isDark } = useAppTheme();
  const headerColor = isDark ? '#29f096' : documentColors(organization).main;
  const stripe = `${palette.textPrimary}0A`;

  const creditSalesSummary = reportData.credit_sales_summary || [];
  const nonCollectible = reportData.non_collectible_fuel_vouchers || [];
  const totalCollectedAmount = sum(reportData.collection_distribution, (cd) => cd.amount);
  const totalPaymentsAmount = sum(reportData.payments, (payment) => payment.amount);

  const section = (title: string, children: React.ReactNode) => (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>{title}</Text>
      <View
        style={[styles.table, { borderColor: palette.divider, backgroundColor: palette.paper }]}
      >
        {children}
      </View>
    </View>
  );

  const row = (
    cells: { text: string; right?: boolean; flex?: number; color?: string }[],
    index: number,
    bold = false
  ) => (
    <View
      key={index}
      style={[
        styles.row,
        { borderColor: palette.divider, backgroundColor: index % 2 === 1 ? stripe : undefined },
      ]}
    >
      {cells.map((cell, i) => (
        <Text
          key={i}
          style={[
            { flex: cell.flex ?? 1, color: cell.color ?? palette.textPrimary },
            cell.right ? styles.right : null,
            bold ? styles.bold : null,
          ]}
        >
          {cell.text}
        </Text>
      ))}
    </View>
  );

  // A name | amount table with its Total row.
  const amountTable = (title: string, items: NamedAmount[]) =>
    section(
      title,
      <>
        {items.map((item, index) =>
          row(
            [
              { text: item.name, flex: 2 },
              { text: fixed2(item.amount), right: true },
            ],
            index
          )
        )}
        {row(
          [
            { text: t.total, flex: 2 },
            { text: fixed2(sum(items, (item) => item.amount)), right: true },
          ],
          items.length,
          true
        )}
      </>
    );

  return (
    <View style={styles.wrap}>
      <Text style={[styles.sales, { color: headerColor }]}>
        {`${t.sales} ${fixed2(reportData.revenue)}`}
      </Text>

      {reportData.collection_distribution.length > 0
        ? amountTable(t.paymentsCollected, reportData.collection_distribution)
        : null}

      {separateCreditSales ? (
        <>
          {reportData.credit_sales.length > 0
            ? amountTable(t.creditSales, reportData.credit_sales)
            : null}
          {reportData.payments_received.length > 0
            ? amountTable(t.paymentsReceived, reportData.payments_received)
            : null}
        </>
      ) : creditSalesSummary.length > 0 ? (
        section(
          t.creditsAndReceivedPayments,
          <>
            {row(
              [
                { text: t.client, flex: 2 },
                { text: t.purchase, right: true },
                { text: t.payment, right: true },
                { text: t.balance, right: true },
              ],
              -2,
              true
            )}
            {creditSalesSummary.map((item, index) =>
              row(
                [
                  { text: item.name, flex: 2 },
                  { text: item.debit_amount ? fixed2(item.debit_amount) : '-', right: true },
                  { text: item.credit_amount ? fixed2(item.credit_amount) : '-', right: true },
                  {
                    text: fixed2(item.balance),
                    right: true,
                    color: item.balance < 0 ? palette.error : palette.success,
                  },
                ],
                index
              )
            )}
            {row(
              [
                { text: t.total, flex: 2 },
                { text: fixed2(sum(creditSalesSummary, (item) => item.debit_amount)), right: true },
                {
                  text: fixed2(sum(creditSalesSummary, (item) => item.credit_amount)),
                  right: true,
                },
                { text: fixed2(sum(creditSalesSummary, (item) => item.balance)), right: true },
              ],
              creditSalesSummary.length,
              true
            )}
          </>
        )
      ) : null}

      {nonCollectible.length > 0 ? amountTable(t.nonCollectibleFuelVouchers, nonCollectible) : null}

      {reportData.payments.length > 0
        ? section(
            t.paymentsMade,
            <>
              {row(
                [
                  { text: t.paidTo, flex: 2 },
                  { text: t.paidFrom, flex: 2 },
                  { text: t.amount, right: true, flex: 1.5 },
                ],
                -2,
                true
              )}
              {reportData.payments.map((payment, index) =>
                row(
                  [
                    { text: payment.paid, flex: 2 },
                    { text: payment.from, flex: 2 },
                    { text: fixed2(payment.amount), right: true, flex: 1.5 },
                  ],
                  index
                )
              )}
              {row(
                [
                  { text: t.total, flex: 2 },
                  { text: '', flex: 2 },
                  { text: fixed2(totalPaymentsAmount), right: true, flex: 1.5 },
                ],
                reportData.payments.length,
                true
              )}
            </>
          )
        : null}

      {reportData.collection_distribution.length > 0 ||
      reportData.credit_sales.length > 0 ||
      reportData.payments.length > 0 ? (
        <View
          style={[
            styles.summary,
            { borderColor: palette.divider, backgroundColor: palette.background },
          ]}
        >
          <Text style={[styles.summaryTitle, { color: headerColor }]}>{t.summary}</Text>
          <View style={styles.summaryGrid}>
            {reportData.collection_distribution.length > 0 ? (
              <View style={styles.summaryItem}>
                <Text style={[styles.medium, { color: palette.textPrimary }]}>
                  {t.totalCollected}
                </Text>
                <Text style={[styles.figure, { color: palette.success }]}>
                  {fixed2(totalCollectedAmount)}
                </Text>
              </View>
            ) : null}
            {reportData.payments.length > 0 ? (
              <View style={styles.summaryItem}>
                <Text style={[styles.medium, { color: palette.textPrimary }]}>
                  {t.totalPayments}
                </Text>
                <Text style={[styles.figure, { color: palette.error }]}>
                  {fixed2(totalPaymentsAmount)}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12, marginTop: 8 },
  sales: { fontFamily: fonts.bold, fontSize: 18 },
  section: { gap: 6 },
  sectionTitle: { fontFamily: fonts.semiBold, fontSize: 16 },
  table: { borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  right: { textAlign: 'right' },
  bold: { fontFamily: fonts.semiBold },
  summary: { marginTop: 12, padding: 16, borderWidth: 1, borderRadius: 4, gap: 8 },
  summaryTitle: { fontFamily: fonts.bold, fontSize: 16 },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  summaryItem: { width: '50%', gap: 2 },
  medium: { fontFamily: fonts.medium, fontSize: 13 },
  figure: { fontFamily: fonts.bold, fontVariant: ['tabular-nums'], fontSize: 16 },
});
