import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, Icon, Text } from 'react-native-paper';
import type {
  CashFlowAmount,
  CashFlowColumns,
  CashFlowLine,
  CashFlowReport,
} from '../../../../api/modules/accounts/financialReports/otherReportsTypes';
import type { Organization } from '../../../../auth/types';
import { documentColors } from '../../../../components/documents/documentHtml';
import TreeReportGrid, {
  type GridCell,
  type GridColumn,
  type GridRow,
} from '../../../../components/reports/TreeReportGrid';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import ReportNotice from '../../../pos/reports/shared/ReportNotice';
import { cashFlowMoney } from './cashFlowHtml';

const t = dictionary.accounts.reports;
const x = dictionary.accountsExtra.otherReports.cashFlow;

// Port of live-repo accounts/reports/"cash flow"/CashFlowOnScreen.jsx: the statement with one
// column per period, plus a Total column when there is more than one. A line expands to the
// ledgers behind it, and "Cash at end of period" to the cash accounts.
export default function CashFlowOnScreen({
  reportData,
  organization,
}: {
  reportData: CashFlowReport;
  organization: Organization;
}) {
  const { palette, isDark } = useAppTheme();
  const [openRows, setOpenRows] = useState<string[]>([]);

  const { main, contrast } = documentColors(organization);
  // Deliberate deviation: web means to switch to green in dark mode but checks a theme field
  // that never matches; mobile applies it so the heading stays readable.
  const headerColor = isDark ? '#29f096' : main;

  const periods = reportData.periods;
  const hasTotal = periods.length > 1;

  const toggle = (key: string) =>
    setOpenRows((previous) =>
      previous.includes(key) ? previous.filter((id) => id !== key) : [...previous, key]
    );

  const columns: GridColumn[] = [
    ...periods.map((period, index) => ({ key: `period-${index}`, label: period.label })),
    ...(hasTotal ? [{ key: 'total', label: t.common.total, divider: true }] : []),
  ];

  const amountCells = (
    values: CashFlowAmount[],
    total: CashFlowAmount,
    { bold = false, muted = false }: { bold?: boolean; muted?: boolean } = {}
  ): GridCell[] =>
    [...values, ...(hasTotal ? [total] : [])].map((amount, index) => ({
      text: amount === null || amount === '' ? '' : cashFlowMoney(amount),
      bold: bold || (hasTotal && index === values.length),
      color: muted ? palette.textSecondary : Number(amount) < 0 ? palette.error : undefined,
    }));

  const sectionRow = (key: string, title: string): GridRow => ({
    key,
    label: title,
    bold: true,
    color: contrast,
    background: main,
    cells: null,
  });

  const labelRow = (
    key: string,
    label: string,
    columnsOf: CashFlowColumns | null,
    { bold = false, indent = 1, shaded = false } = {}
  ): GridRow => ({
    key,
    label,
    bold,
    indent,
    background: shaded ? palette.background : palette.paper,
    cells: columnsOf ? amountCells(columnsOf.values, columnsOf.total, { bold }) : null,
  });

  // A line expands to the ledgers behind it.
  const lineRows = (prefix: string, lines: CashFlowLine[]): GridRow[] =>
    lines.flatMap((line) => {
      const key = `${prefix}-${line.key}`;
      const isOpen = openRows.includes(key);
      const hasLedgers = (line.ledgers?.length ?? 0) > 0;
      return [
        {
          key,
          label: line.label,
          indent: 1,
          expanded: hasLedgers ? isOpen : undefined,
          chevronSpace: !hasLedgers,
          onPress: hasLedgers ? () => toggle(key) : undefined,
          figuresPressable: hasLedgers,
          cells: amountCells(line.values, line.total),
        },
        ...(isOpen && line.ledgers
          ? line.ledgers.map((ledger): GridRow => ({
              key: `${key}-${ledger.id}`,
              label: ledger.name,
              indent: 4,
              muted: true,
              cells: amountCells(ledger.values, ledger.total, { muted: true }),
            }))
          : []),
      ];
    });

  const { operating, investing, financing } = reportData;
  const cashOpen = openRows.includes('cash-accounts');

  const rows: GridRow[] = [
    sectionRow('operating', x.operatingActivities),
    labelRow('net-profit', x.netProfit, reportData.net_profit),
    ...(operating.adjustments.length > 0
      ? [labelRow('adj-head', x.adjustments, null, { bold: true })]
      : []),
    ...lineRows('adj', operating.adjustments),
    ...(operating.working_capital.length > 0
      ? [labelRow('wc-head', x.workingCapital, null, { bold: true })]
      : []),
    ...lineRows('wc', operating.working_capital),
    labelRow('op-total', x.netOperating, operating.total, { bold: true, indent: 0, shaded: true }),

    sectionRow('investing', x.investingActivities),
    ...lineRows('inv', investing.lines),
    labelRow('inv-total', x.netInvesting, investing.total, { bold: true, indent: 0, shaded: true }),

    sectionRow('financing', x.financingActivities),
    ...lineRows('fin', financing.lines),
    labelRow('fin-total', x.netFinancing, financing.total, { bold: true, indent: 0, shaded: true }),

    labelRow('net-change', x.netChange, reportData.net_change, {
      bold: true,
      indent: 0,
      shaded: true,
    }),
    labelRow('opening', x.openingCash, reportData.opening_cash, { indent: 0 }),
    {
      key: 'closing',
      label: x.closingCash,
      bold: true,
      background: palette.background,
      expanded: cashOpen,
      onPress: () => toggle('cash-accounts'),
      figuresPressable: true,
      cells: amountCells(reportData.closing_cash.values, reportData.closing_cash.total, {
        bold: true,
      }),
    },
    ...(cashOpen
      ? reportData.cash_accounts.map((account): GridRow => ({
          key: `cash-${account.id}`,
          label: account.name,
          indent: 2,
          muted: true,
          cells: amountCells(account.values, account.total, { muted: true }),
        }))
      : []),
  ];

  return (
    <View style={styles.container}>
      <Divider style={styles.divider} />

      <View>
        <Text style={[styles.subtitle, { color: headerColor }]}>{t.common.printedOn}</Text>
        <Text style={{ color: palette.textPrimary }}>{readableDate(undefined, true)}</Text>
      </View>

      {Math.abs(reportData.check_difference) >= 0.05 ? (
        <ReportNotice
          severity="error"
          message={format(x.outOfBalance, {
            difference: cashFlowMoney(reportData.check_difference),
          })}
        />
      ) : null}
      {reportData.warnings?.map((warning) => (
        <View
          key={warning}
          accessibilityRole="alert"
          style={[styles.warning, { borderColor: palette.warning }]}
        >
          <Icon source="alert-outline" size={20} color={palette.warning} />
          <Text style={[styles.flex, { color: palette.warning }]}>{warning}</Text>
        </View>
      ))}

      <TreeReportGrid
        columns={columns}
        rows={rows}
        showHeader={hasTotal}
        headerBackground={palette.paper}
        headerColor={palette.textPrimary}
        headerDivider={palette.divider}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  divider: { marginVertical: 12 },
  subtitle: { fontFamily: fonts.semiBold, fontSize: 15 },
  warning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
  },
  flex: { flex: 1 },
});
