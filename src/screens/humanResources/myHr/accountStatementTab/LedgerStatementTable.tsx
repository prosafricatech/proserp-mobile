import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { StatementTransaction } from '../../../../api/modules/humanResources/myHr/accountStatement/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';

const t = dictionary.myHr.accountStatement;

type Row = {
  transactionDate: string;
  reference: string;
  description: string;
  debit: number | null;
  credit: number | null;
  balance: number;
  isOpening?: boolean;
};

export const formatAmount = (value: number | null) =>
  value && value !== 0
    ? value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : '-';

export const formatBalance = (value: number) => {
  const formatted = value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return formatted === '-0.00' ? '0.00' : formatted;
};

// Web: the first transaction is the opening balance; the rest add up a running balance on
// the side the ledger increases with (CR for the payable account, DR for imprest).
export function useStatementRows(
  transactions: StatementTransaction[] | undefined,
  increasesWith: 'DR' | 'CR'
) {
  return useMemo(() => {
    const signed = (tx: StatementTransaction) =>
      increasesWith === 'CR' ? tx.credit - tx.debit : tx.debit - tx.credit;
    const [openingTx, ...restTx] = transactions || [];
    const openingBalance = openingTx ? signed(openingTx) : 0;
    let runningBalance = openingBalance;
    const rows: Row[] = [
      ...(openingTx
        ? [
            {
              transactionDate: openingTx.transactionDate,
              reference: '',
              description: openingTx.description,
              debit: null,
              credit: null,
              balance: openingBalance,
              isOpening: true,
            },
          ]
        : []),
      ...restTx.map((tx) => {
        runningBalance += signed(tx);
        return {
          transactionDate: tx.transactionDate,
          reference: [tx.voucherNo, tx.reference].filter(Boolean).join(' '),
          description: tx.description,
          debit: tx.debit,
          credit: tx.credit,
          balance: runningBalance,
        };
      }),
    ];
    return {
      rows,
      totalDebits: restTx.reduce((sum, tx) => sum + tx.debit, 0),
      totalCredits: restTx.reduce((sum, tx) => sum + tx.credit, 0),
    };
  }, [transactions, increasesWith]);
}

const COLUMNS = [
  { key: 'date', width: 130 },
  { key: 'reference', width: 120 },
  { key: 'description', width: 200 },
  { key: 'debit', width: 110, right: true },
  { key: 'credit', width: 110, right: true },
  { key: 'balance', width: 120, right: true },
] as const;

// The web statement table (date, reference, description, debit, credit, balance + TOTAL row),
// scrolled sideways on a phone like web's overflowX table.
export default function LedgerStatementTable({
  rows,
  totalDebits,
  totalCredits,
}: ReturnType<typeof useStatementRows>) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const mainColor = authOrganization?.organization.settings?.main_color || '#2113AD';
  const contrastText = authOrganization?.organization.settings?.contrast_text || '#FFFFFF';

  const cell = (index: number, value: string, options: { color?: string; bold?: boolean } = {}) => {
    const column = COLUMNS[index];
    return (
      <Text
        key={column.key}
        style={[
          styles.cell,
          { width: column.width, color: options.color ?? palette.textPrimary },
          'right' in column && styles.right,
          options.bold && styles.bold,
        ]}
      >
        {value}
      </Text>
    );
  };

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator>
      <View>
        <View style={[styles.row, { backgroundColor: mainColor }]}>
          {COLUMNS.map((column, index) => cell(index, t[column.key], { color: contrastText }))}
        </View>
        {rows.map((row, index) => (
          <View
            key={`${row.transactionDate}-${index}`}
            style={[
              styles.row,
              { backgroundColor: index % 2 === 0 ? palette.paper : palette.background },
            ]}
          >
            {cell(0, readableDate(row.transactionDate))}
            {cell(1, row.reference || '—')}
            {cell(2, row.description, { bold: row.isOpening })}
            {cell(3, formatAmount(row.debit))}
            {cell(4, formatAmount(row.credit))}
            {cell(5, formatBalance(row.balance), { bold: true })}
          </View>
        ))}
        <View style={[styles.row, { backgroundColor: mainColor }]}>
          <Text
            style={[
              styles.cell,
              styles.bold,
              {
                width: COLUMNS[0].width + COLUMNS[1].width + COLUMNS[2].width,
                color: contrastText,
              },
            ]}
          >
            {t.total}
          </Text>
          {cell(3, formatBalance(totalDebits), { color: contrastText, bold: true })}
          {cell(4, formatBalance(totalCredits), { color: contrastText, bold: true })}
          {cell(5, '', { color: contrastText })}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  cell: { paddingHorizontal: 8, paddingVertical: 8, fontSize: 13 },
  right: { textAlign: 'right' },
  bold: { fontFamily: fonts.bold },
});
