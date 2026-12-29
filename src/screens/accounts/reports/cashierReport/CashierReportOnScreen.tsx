import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Divider, Icon, Text } from 'react-native-paper';
import type {
  CashierReportItem,
  CashierReportTransaction,
} from '../../../../api/modules/accounts/financialReports/types';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import { currencyAmount } from '../../../pos/reports/shared/amounts';

const t = dictionary.posExtra.reports.cashierReport;
const tips = dictionary.tooltips;

// Port of live-repo accounts/reports/cashierReport/CashierReportOnScreen.tsx: one collapsed card
// (web accordion) per cash ledger with its balances; expanding it lists the transactions.
export default function CashierReportOnScreen({
  reportData,
  currencyCode,
}: {
  reportData: CashierReportItem[];
  currencyCode?: string;
}) {
  const { palette } = useAppTheme();
  const [expanded, setExpanded] = useState<boolean[]>(() => reportData.map(() => false));
  const currency = (value: number) => currencyAmount(value, currencyCode);

  const toggle = (index: number) =>
    setExpanded((current) => {
      const next = [...current];
      next[index] = !next[index];
      return next;
    });

  const transactionRows = (
    list: Record<string, CashierReportTransaction>,
    color: string,
    amountHint: string
  ) =>
    Object.values(list).map((transaction, i) => (
      <View key={i} style={[styles.transaction, { borderColor: palette.divider }]}>
        <View style={styles.transactionRow}>
          <Text accessibilityHint={tips.transactionDate} style={{ color: palette.textPrimary }}>
            {readableDate(transaction.transactionDate)}
          </Text>
          <Text
            accessibilityHint={tips.voucherReference}
            style={[styles.flexText, styles.center, { color: palette.textPrimary }]}
          >
            {`${transaction.voucherNo} ${transaction.reference}`}
          </Text>
        </View>
        <View style={styles.transactionRow}>
          <Text
            accessibilityHint={tips.transactionDescription}
            style={[styles.flexText, { color: palette.textPrimary }]}
          >
            {transaction.description}
          </Text>
          <Text accessibilityHint={amountHint} style={{ color }}>
            {currency(transaction.amount)}
          </Text>
        </View>
      </View>
    ));

  return (
    <View style={styles.list}>
      {reportData.map((item, index) => {
        const open = !!expanded[index];
        const incomingTotal = item.incoming_transactions
          ? Object.values(item.incoming_transactions).reduce((s, tr) => s + tr.amount, 0)
          : 0;
        const outgoingTotal = item.outgoing_transactions
          ? Object.values(item.outgoing_transactions).reduce((s, tr) => s + tr.amount, 0)
          : 0;
        const closingColor =
          item.closing_balance > 0
            ? palette.info
            : item.closing_balance < 0
              ? palette.warning
              : palette.textSecondary;

        const figure = (
          label: string,
          labelHint: string,
          value: number,
          valueStyle: object = {}
        ) => (
          <View style={styles.figure}>
            <Text
              accessibilityHint={labelHint}
              style={[styles.caption, { color: palette.textSecondary }]}
            >
              {label}
            </Text>
            <Text style={[{ color: palette.textPrimary }, valueStyle]}>{currency(value)}</Text>
          </View>
        );

        return (
          <View
            key={index}
            style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              accessibilityLabel={item.name}
              onPress={() => toggle(index)}
              style={styles.summary}
            >
              <View style={styles.titleRow}>
                <View
                  style={[
                    styles.expandIcon,
                    { borderColor: open ? palette.primary : palette.divider },
                  ]}
                >
                  <Icon
                    source={open ? 'minus' : 'plus'}
                    size={18}
                    color={open ? palette.primary : palette.textSecondary}
                  />
                </View>
                <Text
                  accessibilityHint={tips.cashAccountLedgerName}
                  style={[
                    styles.name,
                    {
                      color: palette.textPrimary,
                      fontFamily: open ? fonts.semiBold : fonts.regular,
                    },
                  ]}
                >
                  {item.name}
                </Text>
              </View>
              <Divider style={styles.nameDivider} />
              <View style={styles.figures}>
                {figure(t.openingBalance, tips.balanceAtTheBeginningOfThe, item.opening_balance)}
                {figure(
                  t.incomingTotal,
                  tips.totalAmountReceivedDuringThePeriod,
                  item.incoming_total,
                  { color: palette.success, fontFamily: fonts.semiBold }
                )}
                {figure(t.outgoingTotal, tips.totalAmountPaidOutDuringThe, item.outgoing_total, {
                  color: palette.error,
                  fontFamily: fonts.semiBold,
                })}
                {figure(
                  t.closingBalance,
                  tips.finalBalanceAfterAllTransactions,
                  item.closing_balance,
                  { color: closingColor, fontFamily: fonts.bold }
                )}
              </View>
            </Pressable>

            {open ? (
              <View style={styles.details}>
                {item.incoming_transactions ? (
                  <>
                    <Text
                      accessibilityHint={tips.allMoneyReceivedInThisPeriod}
                      style={[styles.sectionTitle, { color: palette.textPrimary }]}
                    >
                      {t.incomingTransactions}
                    </Text>
                    {transactionRows(
                      item.incoming_transactions,
                      palette.success,
                      tips.incomingAmount
                    )}
                    <Text
                      accessibilityHint={tips.totalIncomingAmount}
                      style={[styles.total, { color: palette.textPrimary }]}
                    >
                      {`${t.total}: ${currency(incomingTotal)}`}
                    </Text>
                  </>
                ) : null}

                <Divider style={styles.divider} />

                {item.outgoing_transactions ? (
                  <>
                    <Text
                      accessibilityHint={tips.allMoneyPaidOutInThis}
                      style={[styles.sectionTitle, { color: palette.textPrimary }]}
                    >
                      {t.outgoingTransactions}
                    </Text>
                    {transactionRows(
                      item.outgoing_transactions,
                      palette.error,
                      tips.outgoingAmount
                    )}
                    <Text
                      accessibilityHint={tips.totalOutgoingAmount}
                      style={[styles.total, { color: palette.textPrimary }]}
                    >
                      {`${t.total}: ${currency(outgoingTotal)}`}
                    </Text>
                  </>
                ) : null}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8, marginTop: 8 },
  card: { borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  summary: { padding: 12, gap: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  expandIcon: { borderWidth: 1, borderRadius: 4 },
  name: { flex: 1, fontSize: 18, textAlign: 'center' },
  nameDivider: { height: 2 },
  figures: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 },
  figure: { width: '50%', paddingRight: 8 },
  caption: { fontSize: 12 },
  details: { paddingHorizontal: 12, paddingBottom: 12 },
  sectionTitle: { fontFamily: fonts.semiBold, fontSize: 16, textAlign: 'center', marginTop: 8 },
  transaction: { borderTopWidth: 1, paddingVertical: 4, gap: 2 },
  transactionRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  flexText: { flex: 1 },
  center: { textAlign: 'center' },
  total: { fontFamily: fonts.semiBold, textAlign: 'right', marginTop: 4 },
  divider: { marginVertical: 12 },
});
