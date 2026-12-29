import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Icon, Text } from 'react-native-paper';
import type {
  IncomeStatementData,
  IncomeStatementNode,
} from '../../../../api/modules/accounts/financialReports/types';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { twoDecimals } from '../../../dashboard/format';
import LedgerStatementDialog, {
  type LedgerStatementFilters,
} from '../../ledgers/list/ledgerStatement/LedgerStatementDialog';
import {
  amountByPeriod,
  amountItemByPeriod,
  ledgerTotal,
  periodTimeframe,
  sectionPeriodTotal,
  sectionTotal,
  statementPeriods,
  statementSections,
  type StatementPeriod,
} from './incomeStatementData';

const t = dictionary.accounts.reports;

const NAME_WIDTH = 210;
const AMOUNT_WIDTH = 130;

type SectionKey = 'revenue' | 'costOfRevenue' | 'operatingExpenses';

// Port of live-repo accounts/reports/incomeStatement/IncomeStatementOnScreen.jsx: Revenue, Cost of
// Revenue and Operating Expenses expand into their ledger-group trees, with Gross Profit and Net
// Income between them, one column per period (plus Total with more than one period). Like web on
// a phone, the table scrolls sideways when the periods don't fit. Web's hover tooltips carry each
// period's date range: here it sits under the period heading. Tapping a ledger's amount opens its
// statement for that period.
export default function IncomeStatementOnScreen({
  reportData,
}: {
  reportData: IncomeStatementData;
}) {
  const { palette, isDark } = useAppTheme();
  const [openRows, setOpenRows] = useState<Record<SectionKey, boolean>>({
    revenue: false,
    costOfRevenue: false,
    operatingExpenses: false,
  });
  const [openTreeRows, setOpenTreeRows] = useState<Record<string, boolean>>({});
  const [ledgerFilters, setLedgerFilters] = useState<LedgerStatementFilters | null>(null);

  const { incomes, directExpenses, indirectExpenses } = statementSections(reportData);
  const periods = statementPeriods([...incomes, ...directExpenses, ...indirectExpenses]);
  const withTotal = periods.length > 1;

  const totalRevenue = sectionTotal(incomes);
  const totalCostOfRevenue = sectionTotal(directExpenses);
  const totalOperatingExpenses = sectionTotal(indirectExpenses);

  const openBackground = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.04)';
  const textColor = { color: palette.textPrimary };
  const bold = { fontFamily: fonts.bold };

  const toggleRow = (rowId: SectionKey) =>
    setOpenRows((previous) => ({ ...previous, [rowId]: !previous[rowId] }));
  const toggleTreeRow = (nodeId: string) =>
    setOpenTreeRows((previous) => ({ ...previous, [nodeId]: !previous[nodeId] }));

  const handleViewLedger = (
    node: IncomeStatementNode,
    fromDate?: string | null,
    toDate?: string | null
  ) =>
    setLedgerFilters({
      from: fromDate || reportData.filters.from,
      to: toDate || reportData.filters.to,
      cost_center_ids: reportData.filters.cost_centers.map((costCenter) => costCenter.id as number),
      ledger_id: node.ledger_id,
      ledgerName: node.name,
      increasesWith: node.increasesWith,
      // Web's statement dialog always adds item descriptions for a caller's filters.
      with_item_description: true,
    });

  const amountText = (value: number, extraStyle?: object) => (
    <Text style={[styles.amount, textColor, extraStyle]}>{twoDecimals(value)}</Text>
  );

  const row = (
    key: string,
    name: React.ReactNode,
    cells: React.ReactNode[],
    total: React.ReactNode,
    {
      onPress,
      expanded,
      style,
    }: { onPress?: () => void; expanded?: boolean; style?: StyleProp<ViewStyle> } = {}
  ) => (
    <Pressable
      key={key}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      style={[styles.row, { borderColor: palette.divider }, style]}
    >
      <View style={[styles.nameCell, { borderColor: palette.divider }]}>{name}</View>
      {cells}
      {withTotal ? <View style={styles.amountCell}>{total}</View> : null}
    </Pressable>
  );

  // Revenue / Direct / Indirect Expenses are trees (ledger group -> subgroups -> leaf ledgers,
  // only non-zero branches); every node carries its rolled-up amounts.
  const renderLedgerNode = (
    node: IncomeStatementNode,
    depth: number,
    keyPrefix: string
  ): React.ReactNode => {
    const isGroup = Array.isArray(node.children) && node.children.length > 0;
    const nodeKey = String(node.id);
    const isOpen = !!openTreeRows[nodeKey];
    const weight = isGroup ? bold : undefined;

    const cells = periods.map((periodItem) => {
      const amountItem = amountItemByPeriod(node, periodItem.period);
      const clickable = !isGroup && !!amountItem;
      const timeframe = periodTimeframe(amountItem);
      const tooltip = `${format(t.incomeStatement.nodePeriodTooltip, {
        name: node.name ?? '',
        period: periodItem.period,
      })}${timeframe ? ` ${timeframe}` : ''}`;
      const value = amountText(amountByPeriod(node, periodItem.period), weight);

      return clickable ? (
        <Pressable
          key={`${keyPrefix}-${nodeKey}-${periodItem.period}`}
          onPress={() =>
            handleViewLedger(node, amountItem?.start_datetime, amountItem?.end_datetime)
          }
          accessibilityRole="button"
          accessibilityLabel={tooltip}
          accessibilityHint={t.incomeStatement.clickToViewStatement}
          style={({ pressed }) => [styles.amountCell, pressed ? styles.pressed : null]}
        >
          {amountText(amountByPeriod(node, periodItem.period), [
            weight,
            { color: palette.primary },
          ])}
        </Pressable>
      ) : (
        <View
          key={`${keyPrefix}-${nodeKey}-${periodItem.period}`}
          accessibilityLabel={tooltip}
          style={styles.amountCell}
        >
          {value}
        </View>
      );
    });

    return (
      <React.Fragment key={`${keyPrefix}-${nodeKey}`}>
        {row(
          `${keyPrefix}-${nodeKey}-row`,
          <View style={[styles.nameLine, { paddingLeft: 12 + depth * 16 }]}>
            {isGroup ? (
              <Icon
                source={isOpen ? 'chevron-down' : 'chevron-right'}
                size={20}
                color={palette.textPrimary}
              />
            ) : null}
            <Text style={[styles.name, textColor, weight]}>{node.name}</Text>
          </View>,
          cells,
          amountText(ledgerTotal(node), bold),
          isGroup ? { onPress: () => toggleTreeRow(nodeKey), expanded: isOpen } : {}
        )}
        {isGroup && isOpen
          ? node.children?.map((child) => renderLedgerNode(child, depth + 1, keyPrefix))
          : null}
      </React.Fragment>
    );
  };

  // A section heading row (Revenue, Cost of Revenue, Operating Expenses) with its totals.
  const sectionRow = (
    key: SectionKey,
    label: string,
    items: IncomeStatementNode[],
    total: number
  ) => {
    const open = items.length > 0 && openRows[key];
    return row(
      key,
      <View style={styles.nameLine}>
        <Icon
          source={open ? 'chevron-down' : 'chevron-right'}
          size={20}
          color={palette.textPrimary}
        />
        <Text style={[styles.name, textColor, open ? bold : null]}>{label}</Text>
      </View>,
      periods.map((periodItem) => (
        <View key={`${key}-${periodItem.period}`} style={styles.amountCell}>
          {amountText(sectionPeriodTotal(items, periodItem.period), bold)}
        </View>
      )),
      amountText(total, bold),
      {
        onPress: () => toggleRow(key),
        expanded: open,
        style: openRows[key] ? { backgroundColor: openBackground } : null,
      }
    );
  };

  // Gross Profit and Net Income: computed rows, no tree.
  const resultRow = (
    key: string,
    label: string,
    value: (period: string) => number,
    total: number
  ) =>
    row(
      key,
      <View style={styles.nameLine}>
        <Text style={[styles.name, textColor]}>{label}</Text>
      </View>,
      periods.map((periodItem) => (
        <View key={`${key}-${periodItem.period}`} style={styles.amountCell}>
          {amountText(value(periodItem.period), bold)}
        </View>
      )),
      amountText(total, bold)
    );

  const periodHeading = (periodItem: StatementPeriod) => {
    const timeframe = periodTimeframe(periodItem);
    return (
      <View key={`period-header-${periodItem.period}`} style={styles.amountCell}>
        <Text style={[styles.amount, textColor, bold]}>{periodItem.period}</Text>
        {timeframe ? (
          <Text style={[styles.amount, styles.caption, { color: palette.textSecondary }]}>
            {timeframe}
          </Text>
        ) : null}
      </View>
    );
  };

  return (
    <>
      <ScrollView
        horizontal
        contentContainerStyle={styles.scrollContent}
        style={[styles.table, { borderColor: palette.divider, backgroundColor: palette.paper }]}
      >
        <View style={styles.grow}>
          <View style={[styles.row, styles.headRow, { borderColor: palette.divider }]}>
            <View style={[styles.nameCell, { borderColor: palette.divider }]}>
              <Text style={[styles.name, textColor, bold]}>
                {t.incomeStatement.category.toUpperCase()}
              </Text>
            </View>
            {periods.map(periodHeading)}
            {withTotal ? (
              <View style={styles.amountCell}>
                <Text style={[styles.amount, textColor, bold]}>{t.common.total.toUpperCase()}</Text>
              </View>
            ) : null}
          </View>

          {sectionRow('revenue', t.incomeStatement.revenue, incomes, totalRevenue)}
          {openRows.revenue ? incomes.map((node) => renderLedgerNode(node, 0, 'revenue')) : null}

          {sectionRow(
            'costOfRevenue',
            t.incomeStatement.costOfRevenue,
            directExpenses,
            totalCostOfRevenue
          )}
          {openRows.costOfRevenue
            ? directExpenses.map((node) => renderLedgerNode(node, 0, 'cost'))
            : null}

          {resultRow(
            'grossProfit',
            t.incomeStatement.grossProfit,
            (period) =>
              sectionPeriodTotal(incomes, period) - sectionPeriodTotal(directExpenses, period),
            totalRevenue - totalCostOfRevenue
          )}

          {sectionRow(
            'operatingExpenses',
            t.incomeStatement.operatingExpenses,
            indirectExpenses,
            totalOperatingExpenses
          )}
          {openRows.operatingExpenses
            ? indirectExpenses.map((node) => renderLedgerNode(node, 0, 'expense'))
            : null}

          {resultRow(
            'netIncome',
            t.incomeStatement.netIncome,
            (period) =>
              sectionPeriodTotal(incomes, period) -
              sectionPeriodTotal(directExpenses, period) -
              sectionPeriodTotal(indirectExpenses, period),
            totalRevenue - totalCostOfRevenue - totalOperatingExpenses
          )}
        </View>
      </ScrollView>

      {ledgerFilters ? (
        <LedgerStatementDialog
          commingFilters={ledgerFilters}
          onClose={() => setLedgerFilters(null)}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  table: { borderWidth: 1, borderRadius: 8, marginTop: 8 },
  // Narrow reports stretch to the screen; wide ones scroll sideways.
  scrollContent: { flexGrow: 1 },
  grow: { flexGrow: 1 },
  row: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth },
  headRow: { borderBottomWidth: 2 },
  nameCell: {
    flexGrow: 1,
    width: NAME_WIDTH,
    paddingVertical: 8,
    paddingRight: 8,
    borderRightWidth: 2,
  },
  nameLine: { flexDirection: 'row', alignItems: 'center', paddingLeft: 4 },
  name: { flexShrink: 1, fontSize: 14 },
  amountCell: { width: AMOUNT_WIDTH, paddingVertical: 8, paddingHorizontal: 8 },
  amount: { textAlign: 'right', fontSize: 13 },
  caption: { fontSize: 10, fontFamily: fonts.regular },
  pressed: { opacity: 0.6 },
});
