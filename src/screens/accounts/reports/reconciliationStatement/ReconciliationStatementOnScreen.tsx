import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, Divider, Text } from 'react-native-paper';
import type {
  ReconciliationStatementData,
  StatementFlag,
} from '../../../../api/modules/accounts/bankReconciliation/services';
import { dictionary, format } from '../../../../i18n';
import { fonts, type Palette } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { formatDate } from '../../bankReconciliation/reconciliation/format';
import InlineAlert from '../../../../components/common/InlineAlert';
import {
  accountName,
  balanceRows,
  describeEntryMatch,
  describeLineMatch,
  FLAG_ORDER,
  formatAmount,
  optionalAmount,
  statementBalancesText,
  statementStatusText,
  viewLabel,
} from './reconciliationStatementHelpers';

const t = dictionary.accountsExtra.bankReconciliation.statementReport;

// On-screen flags keep their symbols; the PDF/Excel use plain words instead.
const flagColor = (flag: StatementFlag, palette: Palette) =>
  ({
    reconciled: palette.success,
    unreconciled: palette.error,
    partial: palette.warning,
    outstanding: palette.info,
    ignored: palette.textSecondary,
  })[flag] ?? palette.textSecondary;

function FlagChip({ flag }: { flag: StatementFlag }) {
  const { palette } = useAppTheme();
  const color = flagColor(flag, palette);
  return (
    <Chip
      compact
      mode="outlined"
      style={[styles.flag, { borderColor: color }]}
      textStyle={[styles.flagText, { color }]}
    >
      {t.flagChips[flag] ?? flag}
    </Chip>
  );
}

// Port of live-repo accounts/reports/reconciliationStatement/ReconciliationStatementOnScreen.tsx
// (its phone layout: one card per line and per book entry).
export default function ReconciliationStatementOnScreen({
  reportData,
}: {
  reportData: ReconciliationStatementData;
}) {
  const { palette } = useAppTheme();

  const muted = { color: palette.textSecondary };
  const strong = { color: palette.textPrimary };

  const empty = <Text style={muted}>{t.empty}</Text>;

  const matchLines = (items: string[]) =>
    items.map((text, index) => (
      <Text key={index} variant="bodySmall" style={muted}>
        {text}
      </Text>
    ));

  return (
    <View style={styles.report}>
      <View>
        <Text variant="titleLarge" style={[styles.heading, strong]}>
          {t.title}
        </Text>
        <Text variant="bodyMedium" style={muted}>
          {format(t.subtitle, {
            account: accountName(reportData),
            from: formatDate(reportData.from),
            to: formatDate(reportData.to),
            view: viewLabel(reportData.view, t.text),
          })}
        </Text>
      </View>

      {/* ---- Statements covered ---- */}
      <View style={styles.block}>
        <Text variant="titleSmall" style={strong}>
          {t.statementsCovered}
        </Text>
        {reportData.statements.length === 0 ? (
          <InlineAlert severity="info">{t.noStatements}</InlineAlert>
        ) : null}
        {reportData.statements.map((statement) => (
          <View key={statement.id}>
            <Text variant="bodyMedium" style={strong}>
              {statementStatusText(statement, t.text)}
            </Text>
            <Text variant="bodySmall" style={muted}>
              {statementBalancesText(statement, t.text)}
            </Text>
          </View>
        ))}
      </View>

      {/* ---- Opening / closing balances: the bank's figure against the books' ---- */}
      <View style={[styles.table, { borderColor: palette.divider }]}>
        <View style={[styles.tableRow, { borderColor: palette.divider }]}>
          <Text style={[styles.cell, styles.head, strong]}>{t.balances}</Text>
          <Text style={[styles.cell, styles.head, styles.right, strong]}>{t.bank}</Text>
          <Text style={[styles.cell, styles.head, styles.right, strong]}>{t.books}</Text>
          <Text style={[styles.cell, styles.head, styles.right, strong]}>{t.difference}</Text>
        </View>
        {balanceRows(reportData.balances, t.text).map((row) => (
          <View key={row.label} style={[styles.tableRow, { borderColor: palette.divider }]}>
            <Text style={[styles.cell, strong]}>{row.label}</Text>
            <Text style={[styles.cell, styles.right, strong]}>{optionalAmount(row.bank)}</Text>
            <Text style={[styles.cell, styles.right, strong]}>{optionalAmount(row.books)}</Text>
            <Text
              style={[
                styles.cell,
                styles.right,
                styles.bold,
                {
                  color:
                    row.difference == null || Math.abs(row.difference) <= 0.05
                      ? palette.textPrimary
                      : palette.error,
                },
              ]}
            >
              {optionalAmount(row.difference)}
            </Text>
          </View>
        ))}
      </View>

      {/* ---- Summary: flags down the side ---- */}
      <View style={[styles.table, { borderColor: palette.divider }]}>
        <View style={[styles.tableRow, { borderColor: palette.divider }]}>
          <Text style={[styles.flagCell, styles.head, strong]}>{t.wholePeriod}</Text>
          <Text style={[styles.cell, styles.head, styles.right, strong]}>{t.bankLines}</Text>
          <Text style={[styles.cell, styles.head, styles.right, strong]}>{t.bookEntries}</Text>
        </View>
        {FLAG_ORDER.map((flag) => (
          <View key={flag} style={[styles.tableRow, { borderColor: palette.divider }]}>
            <View style={styles.flagCell}>
              <FlagChip flag={flag} />
            </View>
            <View style={styles.cell}>
              <Text style={[styles.right, strong]}>{reportData.totals.lines[flag].count}</Text>
              <Text variant="bodySmall" style={[styles.right, muted]}>
                {formatAmount(reportData.totals.lines[flag].amount)}
              </Text>
            </View>
            <View style={styles.cell}>
              <Text style={[styles.right, strong]}>{reportData.totals.entries[flag].count}</Text>
              <Text variant="bodySmall" style={[styles.right, muted]}>
                {formatAmount(reportData.totals.entries[flag].amount)}
              </Text>
            </View>
          </View>
        ))}
      </View>

      {/* ---- Bank statement lines ---- */}
      <View style={styles.block}>
        <Text variant="titleMedium" style={strong}>
          {format(t.linesTitle, { count: reportData.lines.length })}
        </Text>
        {reportData.lines.length === 0 ? empty : null}
        {reportData.lines.map((line) => (
          <View key={line.id} style={[styles.card, { borderColor: palette.divider }]}>
            <View style={styles.cardHead}>
              <Text variant="bodySmall" style={muted}>
                {formatDate(line.line_date)}
              </Text>
              <Text style={[styles.bold, strong]}>{formatAmount(line.amount)}</Text>
            </View>
            <Text variant="bodyMedium" style={strong}>
              {line.description}
            </Text>
            <FlagChip flag={line.flag} />
            {line.matches.length > 0 ? <Divider style={styles.divider} /> : null}
            {matchLines(line.matches.map((match) => describeLineMatch(match, t.text)))}
          </View>
        ))}
      </View>

      {/* ---- Book entries ---- */}
      <View style={styles.block}>
        <Text variant="titleMedium" style={strong}>
          {format(t.entriesTitle, { count: reportData.entries.length })}
        </Text>
        {reportData.entries.length === 0 ? empty : null}
        {reportData.entries.map((entry) => (
          <View key={entry.id} style={[styles.card, { borderColor: palette.divider }]}>
            <View style={styles.cardHead}>
              <Text variant="bodySmall" style={[styles.flex, muted]}>
                {`${formatDate(entry.journal_date)} · ${entry.voucher_no ?? ''}`}
              </Text>
              <Text style={[styles.bold, strong]}>{formatAmount(entry.amount)}</Text>
            </View>
            <Text variant="bodyMedium" style={strong}>
              {[entry.description, entry.counterparty].filter(Boolean).join(' — ')}
            </Text>
            <FlagChip flag={entry.flag} />
            {entry.flag === 'partial' ? (
              <Text variant="bodySmall" style={strong}>
                {format(t.notYetMatched, { amount: formatAmount(entry.remaining_amount) })}
              </Text>
            ) : null}
            {entry.lines.length > 0 ? <Divider style={styles.divider} /> : null}
            {matchLines(entry.lines.map(describeEntryMatch))}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  report: { gap: 16 },
  heading: { fontFamily: fonts.semiBold },
  block: { gap: 6 },
  table: { borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 6,
  },
  cell: { flex: 1 },
  flagCell: { flex: 1.4 },
  head: { fontFamily: fonts.semiBold, fontSize: 13 },
  right: { textAlign: 'right' },
  bold: { fontFamily: fonts.semiBold },
  flag: { alignSelf: 'flex-start' },
  flagText: { fontSize: 11, lineHeight: 14, marginVertical: 2 },
  card: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 4 },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  flex: { flex: 1 },
  divider: { marginVertical: 6 },
});
