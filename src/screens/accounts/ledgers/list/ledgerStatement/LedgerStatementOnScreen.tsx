import React, { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, Text } from 'react-native-paper';
import type { LedgerStatementData } from '../../../../../api/modules/accounts/ledgers/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import { dictionary, format } from '../../../../../i18n';
import { fonts, type Palette } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../dashboard/format';
import RecurringTag from '../../../recurringTransactions/RecurringTag';
import {
  amountOrDash,
  buildStatement,
  formatBalance,
  type StatementRow,
} from './ledgerStatementRows';

const t = dictionary.accountsExtra.ledgers.statement;

export type LedgerStatementOnScreenProps = {
  transactionsData: LedgerStatementData;
  increasesWith?: 'DR' | 'CR';
};

type Columns = {
  hasForeignCurrency: boolean;
  currencyCode: string;
};

// One label/value pair of a statement card (web table cell under its column header).
function Figure({
  label,
  value,
  color,
  labelColor,
  bold,
}: {
  label: string;
  value: string;
  color: string;
  labelColor: string;
  bold?: boolean;
}) {
  return (
    <View style={styles.figure} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={[styles.figureLabel, { color: labelColor }]}>{label}</Text>
      <Text style={[styles.figureValue, { color }, bold ? styles.bold : null]}>{value}</Text>
    </View>
  );
}

// A web table row as a card: date and reference, the description with its tags, the
// corresponding ledger, then the amount columns.
const RowCard = memo(function RowCard({
  row,
  index,
  columns,
  palette,
}: {
  row: StatementRow;
  index: number;
  columns: Columns;
  palette: Palette;
}) {
  const { hasForeignCurrency, currencyCode } = columns;
  const figure = (label: string, value: string) => (
    <Figure
      label={label}
      value={value}
      color={palette.textPrimary}
      labelColor={palette.textSecondary}
    />
  );

  return (
    <View
      style={[
        styles.row,
        {
          borderColor: palette.divider,
          backgroundColor: index % 2 === 0 ? palette.paper : palette.background,
        },
      ]}
    >
      <View style={styles.rowHead}>
        <Text
          accessibilityLabel={`${t.date}: ${readableDate(row.transactionDate)}`}
          style={[styles.date, { color: palette.textPrimary }]}
        >
          {readableDate(row.transactionDate)}
        </Text>
        {row.reference ? (
          <Text
            accessibilityLabel={`${t.reference}: ${row.reference}`}
            style={[styles.reference, { color: palette.textPrimary }]}
          >
            {row.reference}
          </Text>
        ) : null}
      </View>

      <View style={styles.description}>
        <Text style={[styles.descriptionText, { color: palette.textPrimary }]}>
          {row.description}
        </Text>
        {row.isCancelled ? (
          <Chip
            compact
            mode="outlined"
            style={[styles.tag, { borderColor: palette.error }]}
            textStyle={[styles.tagText, { color: palette.error }]}
          >
            {t.cancelled}
          </Chip>
        ) : null}
        {row.isReversal ? (
          <Chip
            compact
            mode="outlined"
            style={[styles.tag, { borderColor: palette.warning }]}
            textStyle={[styles.tagText, { color: palette.warning }]}
          >
            {t.reversal}
          </Chip>
        ) : null}
        {row.isScheduled ? <RecurringTag /> : null}
      </View>

      {row.correspondingLedger ? (
        <Text
          accessibilityLabel={`${t.correspondingLedger}: ${row.correspondingLedger}`}
          style={[styles.corresponding, { color: palette.textSecondary }]}
        >
          {row.correspondingLedger}
        </Text>
      ) : null}

      <View style={styles.figures}>
        {figure(t.debitBase, amountOrDash(row.debit))}
        {figure(t.creditBase, amountOrDash(row.credit))}
        {hasForeignCurrency ? (
          <>
            {figure(
              format(t.debitForeign, { code: currencyCode }),
              amountOrDash(row.debit_foreign)
            )}
            {figure(
              format(t.creditForeign, { code: currencyCode }),
              amountOrDash(row.credit_foreign)
            )}
          </>
        ) : null}
        {figure(t.balance, formatBalance(row.balance))}
        {hasForeignCurrency
          ? figure(
              format(t.balanceForeign, { code: currencyCode }),
              row.balance_foreign !== null && row.balance_foreign !== undefined
                ? formatBalance(row.balance_foreign)
                : '-'
            )
          : null}
      </View>
    </View>
  );
});

// Port of live-repo accounts/ledgers/list/ledgerStatement/LedgerStatementOnScreen.tsx: the
// header with the currency chip, the totals, one card per statement row (web table row) and the
// TOTAL row. The organization's colours come from useAuth() (web authOrganization prop).
export default function LedgerStatementOnScreen({
  transactionsData,
  increasesWith,
}: LedgerStatementOnScreenProps) {
  const { palette, isDark } = useAppTheme();
  const { authOrganization } = useAuth();
  const settings = authOrganization?.organization.settings;
  const mainColor: string = settings?.main_color || '#2113AD';
  const contrastText: string = settings?.contrast_text || '#FFFFFF';
  const headerColor = isDark ? '#29f096' : mainColor;

  const statement = useMemo(
    () => buildStatement(transactionsData, increasesWith),
    [transactionsData, increasesWith]
  );
  const {
    rows,
    hasForeignCurrency,
    currencyCode,
    currencySymbol,
    totalCredits,
    totalDebits,
    totalForeignCredits,
    totalForeignDebits,
  } = statement;
  const columns = useMemo(
    () => ({ hasForeignCurrency, currencyCode }),
    [hasForeignCurrency, currencyCode]
  );

  const summary = (label: string, total: number, foreignTotal: number) => (
    <View style={styles.summaryCell}>
      <Text style={[styles.summaryLabel, { color: headerColor }]}>{label}</Text>
      <Text style={{ color: palette.textPrimary }}>{formatBalance(total)}</Text>
      {hasForeignCurrency ? (
        <Text style={[styles.caption, { color: palette.textSecondary }]}>
          {`${currencySymbol} ${formatBalance(foreignTotal)}`}
        </Text>
      ) : null}
    </View>
  );

  const totalFigure = (label: string, value: number) => (
    <Figure
      label={label}
      value={formatBalance(value)}
      color={contrastText}
      labelColor={contrastText}
      bold
    />
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: palette.textPrimary }]}>
          {transactionsData?.filters?.ledger?.name || t.defaultTitle}
        </Text>
        {hasForeignCurrency ? (
          <Chip
            compact
            mode="outlined"
            style={{ borderColor: palette.primary }}
            textStyle={{ color: palette.primary }}
          >
            {`${currencyCode} (${currencySymbol})`}
          </Chip>
        ) : null}
      </View>

      <View style={styles.summary}>
        {summary(t.totalCredits, totalCredits, totalForeignCredits)}
        {summary(t.totalDebits, totalDebits, totalForeignDebits)}
      </View>

      {rows.map((row, index) => (
        <RowCard
          key={`${row.transactionDate}-${index}`}
          row={row}
          index={index}
          columns={columns}
          palette={palette}
        />
      ))}

      <View style={[styles.totalRow, { backgroundColor: mainColor }]}>
        <Text style={[styles.totalLabel, { color: contrastText }]}>{t.total}</Text>
        <View style={styles.figures}>
          {totalFigure(t.debitBase, totalDebits)}
          {totalFigure(t.creditBase, totalCredits)}
          {hasForeignCurrency ? (
            <>
              {totalFigure(format(t.debitForeign, { code: currencyCode }), totalForeignDebits)}
              {totalFigure(format(t.creditForeign, { code: currencyCode }), totalForeignCredits)}
            </>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  title: { fontFamily: fonts.semiBold, fontSize: 18, flexShrink: 1 },
  summary: { flexDirection: 'row', gap: 16, marginBottom: 8 },
  summaryCell: { flex: 1 },
  summaryLabel: { fontFamily: fonts.semiBold, fontSize: 13 },
  caption: { fontSize: 12 },
  row: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 8, padding: 10, gap: 4 },
  rowHead: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  date: { fontFamily: fonts.medium },
  reference: { flexShrink: 1, textAlign: 'right' },
  description: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', rowGap: 4 },
  descriptionText: { flexShrink: 1 },
  tag: { marginLeft: 8, alignSelf: 'flex-start' },
  tagText: { fontSize: 11, lineHeight: 14, marginVertical: 2 },
  corresponding: { fontSize: 13 },
  figures: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6, marginTop: 4 },
  figure: { width: '50%', paddingRight: 8 },
  figureLabel: { fontSize: 12 },
  figureValue: { textAlign: 'left' },
  bold: { fontFamily: fonts.bold },
  totalRow: { borderRadius: 8, padding: 10, gap: 2 },
  totalLabel: { fontFamily: fonts.bold, fontSize: 15 },
});
