import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, Text } from 'react-native-paper';
import { dictionary } from '../../../../../../../i18n';
import { fonts } from '../../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../../theme/ThemeProvider';
import {
  summaryAmount,
  type LedgerLine,
  type ProductLine,
  type SubcontractLine,
} from '../budgetItemTypes';

const s = dictionary.accountsExtra.budgetForm.summary;

type Props = {
  // The lines the optional filters leave listed.
  ledgerItems: LedgerLine[];
  productItems: ProductLine[];
  subContractItems: SubcontractLine[];
  hasSubcontractTab: boolean;
};

type TabSummary = { key: string; title: string; count: number; total: number };

const total = (lines: { quantity?: number; rate?: number; exchange_rate?: number }[]) =>
  lines.reduce((sum, line) => sum + summaryAmount(line), 0);

// Web formatAmount: the plain number in the device locale.
const formatTotal = (value: number) => Number(value || 0).toLocaleString();

// Port of live-repo projectManagement/projects/profile/budgets/budgetItems/tabs/BudgetSummaryTab.jsx:
// each tab's line count, share of the grand total and amount (quantity × rate × exchange rate),
// then the grand total. Web's table becomes one card per tab.
export default function BudgetSummaryTab({
  ledgerItems,
  productItems,
  subContractItems,
  hasSubcontractTab,
}: Props) {
  const { palette } = useAppTheme();

  const tabs: TabSummary[] = [
    {
      key: 'expense',
      title: s.expenseItems,
      count: ledgerItems.length,
      total: total(ledgerItems),
    },
    {
      key: 'product',
      title: s.productItems,
      count: productItems.length,
      total: total(productItems),
    },
    ...(hasSubcontractTab
      ? [
          {
            key: 'subcontract',
            title: s.subcontractTasks,
            count: subContractItems.length,
            total: total(subContractItems),
          },
        ]
      : []),
  ];
  const grandTotal = tabs.reduce((sum, tab) => sum + tab.total, 0);
  const totalItems = tabs.reduce((sum, tab) => sum + tab.count, 0);

  const renderRow = (
    key: string,
    title: string,
    count: number,
    share: string,
    amount: number,
    isGrandTotal = false
  ) => (
    <View
      key={key}
      style={[styles.row, { borderColor: palette.divider }, isGrandTotal && styles.grandTotalRow]}
    >
      <Text style={[styles.title, { color: palette.textPrimary }, isGrandTotal && styles.bold]}>
        {title}
      </Text>
      <View style={styles.cells}>
        <View style={styles.cell}>
          <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
            {s.items}
          </Text>
          <Chip compact mode={isGrandTotal ? 'flat' : 'outlined'} style={styles.chip}>
            {count.toLocaleString()}
          </Chip>
        </View>
        <View style={styles.cell}>
          <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
            {s.shareOfGrandTotal}
          </Text>
          <Text
            style={[
              { color: isGrandTotal ? palette.textPrimary : palette.textSecondary },
              isGrandTotal && styles.bold,
            ]}
          >
            {share}
          </Text>
        </View>
        <View style={[styles.cell, styles.amountCell]}>
          <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
            {s.totalAmount}
          </Text>
          <Text
            style={[styles.semiBold, { color: palette.textPrimary }, isGrandTotal && styles.bold]}
          >
            {formatTotal(amount)}
          </Text>
        </View>
      </View>
    </View>
  );

  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <Text variant="titleMedium" style={[styles.heading, { color: palette.textPrimary }]}>
        {s.overallTabsTotal}
      </Text>
      {tabs.map((tab) => {
        const share = grandTotal > 0 ? (tab.total / grandTotal) * 100 : 0;
        return renderRow(tab.key, tab.title, tab.count, `${share.toFixed(1)}%`, tab.total);
      })}
      {/* WEB-QUIRK: the grand total row always reads 100%, even when every total is 0. */}
      {renderRow('grand-total', s.grandTotal, totalItems, '100%', grandTotal, true)}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
  heading: { fontFamily: fonts.semiBold, marginBottom: 4 },
  row: { borderTopWidth: 1, paddingVertical: 8, gap: 6 },
  grandTotalRow: { borderTopWidth: 2 },
  title: { fontFamily: fonts.regular },
  cells: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  cell: { gap: 2 },
  amountCell: { flex: 1, alignItems: 'flex-end' },
  chip: { alignSelf: 'flex-start' },
  semiBold: { fontFamily: fonts.semiBold },
  bold: { fontFamily: fonts.bold },
});
