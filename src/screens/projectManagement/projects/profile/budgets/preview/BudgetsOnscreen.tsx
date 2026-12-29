import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type {
  BudgetDetails,
  BudgetExpense,
  BudgetLedgerItem,
  BudgetProductItem,
  BudgetSubcontractTaskItem,
} from '../../../../../../api/modules/accounts/budgets/services';
import type { Organization } from '../../../../../../auth/types';
import { documentColors } from '../../../../../../components/documents/documentHtml';
import { dictionary } from '../../../../../../i18n';
import { fonts } from '../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../theme/ThemeProvider';
import {
  boundTask,
  budgetTaskGroups,
  formatCurrency,
  formatPercentage,
  getTaskLabel,
  lineAmount,
  linesTotal,
  type BudgetTask,
  type GroupingMode,
  type TaskItemGroup,
} from './budgetPreviewUtils';

const labels = dictionary.accountsExtra.budgets.preview;

type Line = { label: string; value: string };
type Row = { key: string; name: React.ReactNode; lines: Line[] };

type Props = {
  allTasks: BudgetTask[];
  budgetDetails: BudgetDetails;
  baseCurrency?: { code: string };
  withDetails?: boolean;
  groupingMode?: GroupingMode;
  hideSummary?: boolean;
  organization: Organization;
};

// Port of live-repo projectManagement/projects/profile/budgets/preview/BudgetsOnscreen.tsx: the
// budget document on screen. Each web table becomes a list of striped rows under a header bar in
// the organization colour, with the total row in the same colour.
export default function BudgetsOnscreen({
  allTasks,
  budgetDetails,
  baseCurrency,
  withDetails,
  groupingMode = 'default',
  hideSummary = false,
  organization,
}: Props) {
  const { palette, isDark } = useAppTheme();
  const { main: mainColor, contrast: contrastText } = documentColors(organization);
  // Web: theme.type === 'dark' ? '#29f096' : main colour (the Jumbo theme keeps `type`).
  const headerColor = isDark ? '#29f096' : mainColor;
  const baseCode = baseCurrency?.code;

  const expenses = budgetDetails?.expenses_budgeted ?? [];
  const ledgerItems = budgetDetails?.ledger_items ?? [];
  const productItems = budgetDetails?.product_items ?? [];
  const subcontractTaskItems = budgetDetails?.subcontract_task_items ?? [];
  const totalBudgetedAmount = expenses.reduce((total, item) => total + (item?.budgeted || 0), 0);
  const totalSpentAmount = expenses.reduce((total, item) => total + (item?.spent || 0), 0);
  const percentageSpent = totalBudgetedAmount ? (totalSpentAmount / totalBudgetedAmount) * 100 : 0;
  const { ledgerGroups, productGroups, subcontractGroups } = budgetTaskGroups(
    labels,
    budgetDetails,
    allTasks || []
  );

  // ---- Shared pieces ----
  const caption = (text: string, style?: object) => (
    <Text variant="bodySmall" style={[{ color: palette.textSecondary }, style]}>
      {text}
    </Text>
  );

  // The name cell: the line's name, "Bound To: <task>" and the (description).
  const nameCell = (
    name: string,
    taskLabel: string | null,
    description: string | null | undefined,
    showBoundTo: boolean
  ) => (
    <>
      <Text style={[styles.name, { color: palette.textPrimary }]}>{name}</Text>
      {taskLabel && showBoundTo ? caption(`${labels.boundTo}: ${taskLabel}`, styles.bold) : null}
      {description ? caption(`(${description})`) : null}
    </>
  );

  const table = (key: string, title: string, nameLabel: string, rows: Row[], total?: Line) => (
    <View key={key} style={styles.tableWrap}>
      {title ? (
        <Text style={[styles.tableTitle, { color: palette.textPrimary }]}>{title}</Text>
      ) : null}
      <View style={[styles.table, { borderColor: palette.divider }]}>
        <View style={[styles.headerBar, { backgroundColor: mainColor }]}>
          <Text style={[styles.serial, styles.bold, { color: contrastText }]}>{labels.sn}</Text>
          <Text style={[styles.flex, styles.bold, { color: contrastText }]}>{nameLabel}</Text>
        </View>
        {rows.map((row, index) => (
          <View
            key={row.key}
            style={[
              styles.row,
              { backgroundColor: index % 2 === 0 ? palette.paper : palette.background },
            ]}
          >
            <View style={styles.rowHead}>
              <Text style={[styles.serial, { color: palette.textPrimary }]}>{index + 1}</Text>
              <View style={styles.flex}>{row.name}</View>
            </View>
            {row.lines.map((line) => (
              <View key={line.label} style={styles.line}>
                <Text style={[styles.flex, { color: palette.textSecondary }]}>{line.label}</Text>
                <Text style={[styles.value, { color: palette.textPrimary }]}>{line.value}</Text>
              </View>
            ))}
          </View>
        ))}
        {total ? (
          <View style={[styles.totalRow, { backgroundColor: mainColor }]}>
            <Text style={[styles.flex, styles.bold, { color: contrastText }]}>{total.label}</Text>
            <Text style={[styles.value, styles.bold, { color: contrastText }]}>{total.value}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );

  const quantityRateAmount = (
    item: { quantity?: number; rate?: number; exchange_rate?: number },
    unitSymbol: string,
    currencyCode: string | undefined
  ): Line[] => [
    { label: labels.quantity, value: `${Number(item.quantity || 0)} ${unitSymbol}` },
    { label: labels.rate, value: formatCurrency(Number(item.rate || 0), currencyCode) },
    { label: labels.amount, value: formatCurrency(lineAmount(item), baseCode) },
  ];

  // ---- Tables (web renderExpensesTable, renderProductsTable, ...) ----
  const expensesTable = (items: BudgetExpense[]) =>
    table(
      'expenses',
      labels.expenses,
      labels.expenseName,
      items.map((item, index) => ({
        key: `expense-${index}`,
        name: <Text style={[styles.name, { color: palette.textPrimary }]}>{item.name}</Text>,
        lines: [
          { label: labels.budgeted, value: formatCurrency(item.budgeted, baseCode) },
          { label: labels.spent, value: formatCurrency(item.spent, baseCode) },
          {
            label: labels.percent,
            value: formatPercentage(item.budgeted, item.spent, labels.unbudgeted),
          },
        ],
      }))
    );

  const productsTable = (
    key: string,
    items: BudgetProductItem[],
    title: string = labels.products,
    showBoundTo = true
  ) =>
    table(
      key,
      title,
      labels.product,
      items.map((item, index) => {
        const task = boundTask(allTasks || [], item);
        return {
          key: `product-${index}`,
          name: nameCell(
            item.product_name || item.product?.name || String(item.id),
            task ? getTaskLabel(task) : null,
            item.description,
            showBoundTo
          ),
          lines: quantityRateAmount(
            item,
            item.unit_symbol || item.measurement_unit?.symbol || '',
            item.currency?.code || baseCode
          ),
        };
      }),
      { label: labels.total, value: formatCurrency(linesTotal(items), baseCode) }
    );

  const ledgerItemsTable = (
    key: string,
    items: BudgetLedgerItem[],
    title: string = labels.ledgerItems,
    showBoundTo = true
  ) =>
    table(
      key,
      title,
      labels.expense,
      items.map((item, index) => {
        const task = boundTask(allTasks || [], item);
        return {
          key: `ledger-${index}`,
          name: nameCell(
            item.ledger?.name || String(item.ledger_id),
            task ? getTaskLabel(task) : null,
            item.description,
            showBoundTo
          ),
          lines: quantityRateAmount(
            item,
            item.measurement_unit?.symbol || '',
            item.currency?.code || baseCode
          ),
        };
      }),
      { label: labels.total, value: formatCurrency(linesTotal(items), baseCode) }
    );

  const subcontractTasksTable = (
    key: string,
    items: BudgetSubcontractTaskItem[],
    title: string = labels.subcontractTasks
  ) =>
    table(
      key,
      title,
      labels.task,
      items.map((item, index) => ({
        key: `subcontract-${index}`,
        name: nameCell(
          item.project_task?.name || item.project_task?.label || '',
          null,
          item.description,
          false
        ),
        lines: [
          { label: labels.expense, value: item.expense_ledger?.name || '' },
          ...quantityRateAmount(
            item,
            item.project_task?.measurement_unit?.symbol || '',
            item.currency?.code || baseCode
          ),
        ],
      })),
      { label: labels.total, value: formatCurrency(linesTotal(items), baseCode) }
    );

  // Web getGroupHeading.
  const groupHeading = (group: TaskItemGroup<unknown>) =>
    group.key === 'unbound' ? (
      <Text style={[styles.italic, { color: palette.textPrimary }]}>{labels.unassignedItems}</Text>
    ) : (
      <Text style={{ color: palette.textPrimary }}>
        {`${labels.boundTo}: `}
        {group.title}
      </Text>
    );

  const groupedSection = <T,>(
    key: string,
    title: string,
    groups: TaskItemGroup<T>[],
    renderTable: (group: TaskItemGroup<T>) => React.ReactNode
  ) =>
    groups.length > 0 ? (
      <View key={key} style={styles.section}>
        <Text style={[styles.sectionTitle, { color: headerColor }]}>{title}</Text>
        {groups.map((group) => (
          <View key={`${key}-${group.key}`} style={styles.group}>
            {groupHeading(group)}
            {renderTable(group)}
          </View>
        ))}
      </View>
    ) : null;

  return (
    <View>
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.title, { color: headerColor }]}>{labels.budgetDetails}</Text>
        <Text style={[styles.subtitle, { color: palette.textPrimary }]}>
          {budgetDetails.name || labels.unnamedBudget}
        </Text>
      </View>

      {/* Summary */}
      {!hideSummary ? (
        <View style={styles.summary}>
          {[
            [labels.totalBudgeted, formatCurrency(totalBudgetedAmount, baseCode)],
            [labels.totalSpent, formatCurrency(totalSpentAmount, baseCode)],
            [labels.percentageSpent, `${percentageSpent.toFixed(2)}%`],
          ].map(([label, value]) => (
            <View key={label}>
              <Text style={[styles.summaryLabel, { color: headerColor }]}>{label}</Text>
              <Text style={{ color: palette.textPrimary }}>{value}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {/* Details */}
      {!withDetails && expenses.length > 0 ? expensesTable(expenses) : null}

      {withDetails && groupingMode !== 'task' ? (
        <>
          {ledgerItems.length > 0 ? ledgerItemsTable('ledgerItems', ledgerItems) : null}
          {productItems.length > 0 ? productsTable('productItems', productItems) : null}
          {subcontractTaskItems.length > 0
            ? subcontractTasksTable('subcontractTasks', subcontractTaskItems)
            : null}
        </>
      ) : null}

      {withDetails && groupingMode === 'task' ? (
        <>
          {groupedSection('ledger', labels.ledgerItems, ledgerGroups, (group) =>
            ledgerItemsTable(`ledger-${group.key}`, group.items, '', false)
          )}
          {groupedSection('product', labels.products, productGroups, (group) =>
            productsTable(`product-${group.key}`, group.items, '', false)
          )}
          {groupedSection('subcontract', labels.subcontractTasks, subcontractGroups, (group) =>
            subcontractTasksTable(`subcontract-${group.key}`, group.items, '')
          )}
          {ledgerGroups.length === 0 &&
          productGroups.length === 0 &&
          subcontractGroups.length === 0 ? (
            <View style={[styles.alert, { borderColor: palette.info }]}>
              <Text style={{ color: palette.textPrimary }}>{labels.noTaskGrouped}</Text>
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontFamily: fonts.semiBold },
  italic: { fontStyle: 'italic' },
  header: { marginTop: 4, marginBottom: 12, gap: 2 },
  title: { fontFamily: fonts.bold, fontSize: 20 },
  subtitle: { fontFamily: fonts.medium, fontSize: 14 },
  summary: { gap: 8, marginBottom: 12 },
  summaryLabel: { fontFamily: fonts.medium, fontSize: 14 },
  tableWrap: { marginTop: 12, gap: 6 },
  tableTitle: { fontFamily: fonts.semiBold, fontSize: 17 },
  table: { borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  headerBar: { flexDirection: 'row', paddingHorizontal: 10, paddingVertical: 8, gap: 8 },
  serial: { width: 32 },
  row: { paddingHorizontal: 10, paddingVertical: 8, gap: 4 },
  rowHead: { flexDirection: 'row', gap: 8 },
  name: { fontFamily: fonts.medium },
  line: { flexDirection: 'row', gap: 8, paddingLeft: 40 },
  value: { textAlign: 'right', flexShrink: 1 },
  totalRow: { flexDirection: 'row', paddingHorizontal: 10, paddingVertical: 8, gap: 8 },
  section: { marginTop: 20 },
  sectionTitle: { fontFamily: fonts.bold, fontSize: 18 },
  group: { marginTop: 10 },
  alert: { borderWidth: 1, borderRadius: 10, padding: 12, marginTop: 16 },
});
