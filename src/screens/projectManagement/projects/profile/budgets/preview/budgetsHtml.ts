import type {
  BudgetDetails,
  BudgetExpense,
  BudgetLedgerItem,
  BudgetProductItem,
  BudgetSubcontractTaskItem,
} from '../../../../../../api/modules/accounts/budgets/services';
import type { Organization } from '../../../../../../auth/types';
import { documentColors, esc } from '../../../../../../components/documents/documentHtml';
import {
  getLetterhead,
  letterheadBody,
  letterheadCss,
} from '../../../../../../components/documents/letterhead';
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
  type PreviewLabels,
  type TaskItemGroup,
} from './budgetPreviewUtils';

// Port of live-repo projectManagement/projects/profile/budgets/preview/BudgetsPDF.tsx. Web draws
// it with @react-pdf/renderer; mobile writes the same A4 layout as HTML for the document viewer
// (expo-print turns it into the PDF that is shared).

type Colors = ReturnType<typeof documentColors>;

type Column = { key: string; label: string; flex: number; align?: 'left' | 'right' };

type Total = {
  label: string;
  value: string;
  valueColumnKey?: string;
  valuesByColumn?: Record<string, string>;
};

// Web PDFTable: an optional title, the S/N + columns header in the organization colour, striped
// rows and a total row. Nothing at all for an empty list.
function pdfTable<T>({
  columns,
  data,
  renderCell,
  colors,
  title,
  total,
}: {
  columns: Column[];
  data: T[];
  renderCell: (item: T, column: Column) => string;
  colors: Colors;
  title?: string;
  total?: Total;
}) {
  if (!data || data.length === 0) return '';

  const totalFlex = 0.3 + columns.reduce((sum, column) => sum + column.flex, 0);
  const width = (flex: number) => `${((flex / totalFlex) * 100).toFixed(2)}%`;
  const headerCell = (content: string, flex: number, align = 'left', bold = true) =>
    `<th style="background:${colors.main};color:${colors.contrast};width:${width(flex)};text-align:${align};font-weight:${bold ? 700 : 400}">${content}</th>`;

  // WEB-QUIRK: the PDF's S/N header is hardcoded English on web (the on-screen view uses labels.sn).
  const header = `<tr>${headerCell('S/N', 0.3)}${columns
    .map((column) => headerCell(esc(column.label), column.flex, column.align))
    .join('')}</tr>`;

  const rows = data
    .map((item, index) => {
      const background = index % 2 === 0 ? '#FFF' : colors.light;
      return `<tr><td style="background:${background}">${index + 1}</td>${columns
        .map(
          (column) =>
            `<td style="background:${background};text-align:${column.align || 'left'}">${renderCell(item, column)}</td>`
        )
        .join('')}</tr>`;
    })
    .join('');

  const totalRow = total
    ? `<tr>${headerCell('&nbsp;', 0.3)}${columns
        .map((column, index) => {
          const isLabelCell = index === 0;
          const isValueCell = column.key === (total.valueColumnKey || 'amount');
          const explicitValue = total.valuesByColumn?.[column.key];
          const content = isLabelCell
            ? total.label
            : explicitValue || (isValueCell ? total.value : ' ');
          return headerCell(
            esc(content) || '&nbsp;',
            column.flex,
            column.align,
            isLabelCell || isValueCell || !!explicitValue
          );
        })
        .join('')}</tr>`
    : '';

  return `${title ? `<div class="table-title">${esc(title)}</div>` : ''}<table>${header}${rows}${totalRow}</table>`;
}

// The name cell of a ledger / product line: "Bound To:" and the task, then (description).
const nameCell = (
  name: string,
  labels: PreviewLabels,
  taskLabel: string | null,
  description: string | null | undefined,
  showBoundTo: boolean
) =>
  `<div>${esc(name)}</div>${
    taskLabel && showBoundTo
      ? `<div style="font-weight:bold;margin-top:2px">${esc(labels.boundTo)}:</div><div>${esc(taskLabel)}</div>`
      : ''
  }${description ? `<div>(${esc(description)})</div>` : ''}`;

function expensesTable(
  labels: PreviewLabels,
  expenses: BudgetExpense[],
  colors: Colors,
  baseCode?: string
) {
  const totalBudgeted = expenses.reduce((total, item) => total + Number(item.budgeted || 0), 0);
  const totalSpent = expenses.reduce((total, item) => total + Number(item.spent || 0), 0);

  return pdfTable<BudgetExpense>({
    columns: [
      { key: 'name', label: labels.expenseName, flex: 2 },
      { key: 'budgeted', label: labels.budgeted, flex: 1.5, align: 'right' },
      { key: 'spent', label: labels.spent, flex: 1.5, align: 'right' },
      { key: 'percent', label: labels.percent, flex: 1, align: 'right' },
    ],
    data: expenses,
    colors,
    total: {
      label: labels.total,
      value: '',
      valuesByColumn: {
        budgeted: formatCurrency(totalBudgeted, baseCode),
        spent: formatCurrency(totalSpent, baseCode),
        percent: formatPercentage(totalBudgeted, totalSpent, labels.unbudgeted),
      },
    },
    renderCell: (item, column) => {
      switch (column.key) {
        case 'name':
          return esc(item.name);
        case 'budgeted':
          return esc(formatCurrency(item.budgeted, baseCode));
        case 'spent':
          return esc(formatCurrency(item.spent, baseCode));
        default:
          return esc(formatPercentage(item.budgeted, item.spent, labels.unbudgeted));
      }
    },
  });
}

// Quantity / Rate / Amount cells, shared by the three detailed tables.
function quantityRateAmount(
  item: { quantity?: number; rate?: number; exchange_rate?: number },
  column: Column,
  unitSymbol: string,
  currencyCode: string | undefined,
  baseCode: string | undefined
) {
  if (column.key === 'quantity') return esc(`${Number(item.quantity || 0)} ${unitSymbol}`);
  if (column.key === 'rate') return esc(formatCurrency(Number(item.rate || 0), currencyCode));
  return esc(formatCurrency(lineAmount(item), baseCode));
}

function productsTable(
  labels: PreviewLabels,
  products: BudgetProductItem[],
  allTasks: BudgetTask[],
  colors: Colors,
  baseCode?: string,
  title: string = labels.products,
  showBoundTo = true
) {
  return pdfTable<BudgetProductItem>({
    columns: [
      { key: 'product', label: labels.product, flex: 2.5 },
      { key: 'quantity', label: labels.quantity, flex: 1, align: 'right' },
      { key: 'rate', label: labels.rate, flex: 1, align: 'right' },
      { key: 'amount', label: labels.amount, flex: 1.5, align: 'right' },
    ],
    data: products,
    title,
    colors,
    total: { label: labels.total, value: formatCurrency(linesTotal(products), baseCode) },
    renderCell: (item, column) => {
      if (column.key === 'product') {
        const task = boundTask(allTasks, item);
        return nameCell(
          item.product_name || item.product?.name || String(item.id),
          labels,
          task ? getTaskLabel(task) : null,
          item.description,
          showBoundTo
        );
      }
      return quantityRateAmount(
        item,
        column,
        item.unit_symbol || item.measurement_unit?.symbol || '',
        item.currency?.code || baseCode,
        baseCode
      );
    },
  });
}

function ledgerItemsTable(
  labels: PreviewLabels,
  ledgerItems: BudgetLedgerItem[],
  allTasks: BudgetTask[],
  colors: Colors,
  baseCode?: string,
  title: string = labels.ledgerItems,
  showBoundTo = true
) {
  return pdfTable<BudgetLedgerItem>({
    columns: [
      { key: 'expense', label: labels.expense, flex: 2.5 },
      { key: 'quantity', label: labels.quantity, flex: 1, align: 'right' },
      { key: 'rate', label: labels.rate, flex: 1, align: 'right' },
      { key: 'amount', label: labels.amount, flex: 1.5, align: 'right' },
    ],
    data: ledgerItems,
    title,
    colors,
    total: { label: labels.total, value: formatCurrency(linesTotal(ledgerItems), baseCode) },
    renderCell: (item, column) => {
      if (column.key === 'expense') {
        const task = boundTask(allTasks, item);
        return nameCell(
          item.ledger?.name || String(item.ledger_id),
          labels,
          task ? getTaskLabel(task) : null,
          item.description,
          showBoundTo
        );
      }
      return quantityRateAmount(
        item,
        column,
        item.measurement_unit?.symbol || '',
        item.currency?.code || baseCode,
        baseCode
      );
    },
  });
}

function subcontractTasksTable(
  labels: PreviewLabels,
  tasks: BudgetSubcontractTaskItem[],
  colors: Colors,
  baseCode?: string,
  title: string = labels.subcontractTasks
) {
  return pdfTable<BudgetSubcontractTaskItem>({
    columns: [
      { key: 'taskName', label: labels.task, flex: 1.5 },
      { key: 'expenseName', label: labels.expense, flex: 1 },
      { key: 'quantity', label: labels.quantity, flex: 1, align: 'right' },
      { key: 'rate', label: labels.rate, flex: 1, align: 'right' },
      { key: 'amount', label: labels.amount, flex: 1.5, align: 'right' },
    ],
    data: tasks,
    title,
    colors,
    total: { label: labels.total, value: formatCurrency(linesTotal(tasks), baseCode) },
    renderCell: (item, column) => {
      if (column.key === 'taskName') {
        const name = item.project_task?.name || item.project_task?.label || '';
        return `<div>${esc(name)}</div>${item.description ? `<div>(${esc(item.description)})</div>` : ''}`;
      }
      if (column.key === 'expenseName') return esc(item.expense_ledger?.name || '');
      return quantityRateAmount(
        item,
        column,
        item.project_task?.measurement_unit?.symbol || '',
        item.currency?.code || baseCode,
        baseCode
      );
    },
  });
}

// Web getGroupHeading: "Bound To: <task>", or the unassigned-items note in italics.
const groupHeading = (group: TaskItemGroup<unknown>, labels: PreviewLabels) =>
  group.key === 'unbound'
    ? `<div class="min"><span style="font-style:italic;font-weight:400">${esc(labels.unassignedItems)}</span></div>`
    : `<div class="min"><b>${esc(labels.boundTo)}: </b><span>${esc(group.title)}</span></div>`;

function groupedSection<T>(
  title: string,
  groups: TaskItemGroup<T>[],
  colors: Colors,
  marginTop: number,
  renderTable: (items: T[]) => string,
  labels: PreviewLabels
) {
  if (groups.length === 0) return '';
  return `<div style="margin-top:${marginTop}px">
    <div class="section-title" style="color:${colors.main}">${esc(title)}</div>
    ${groups
      .map(
        (group) =>
          `<div style="margin-top:10px">${groupHeading(group, labels)}${renderTable(group.items)}</div>`
      )
      .join('')}
  </div>`;
}

export function budgetsHtml({
  allTasks,
  budgetDetails,
  baseCurrency,
  withDetails,
  groupingMode = 'default',
  organization,
  labels,
}: {
  allTasks: BudgetTask[];
  budgetDetails: BudgetDetails;
  baseCurrency?: { code: string };
  withDetails: boolean;
  groupingMode?: GroupingMode;
  organization: Organization;
  labels: PreviewLabels;
}) {
  const colors = documentColors(organization);
  const baseCode = baseCurrency?.code;
  const { ledgerGroups, productGroups, subcontractGroups } = budgetTaskGroups(
    labels,
    budgetDetails,
    allTasks
  );

  let body = '';
  if (!withDetails && budgetDetails.expenses_budgeted) {
    body = expensesTable(labels, budgetDetails.expenses_budgeted, colors, baseCode);
  }
  if (withDetails && groupingMode !== 'task') {
    body = [
      budgetDetails.ledger_items
        ? ledgerItemsTable(labels, budgetDetails.ledger_items, allTasks, colors, baseCode)
        : '',
      budgetDetails.product_items
        ? productsTable(labels, budgetDetails.product_items, allTasks, colors, baseCode)
        : '',
      budgetDetails.subcontract_task_items
        ? subcontractTasksTable(labels, budgetDetails.subcontract_task_items, colors, baseCode)
        : '',
    ].join('');
  }
  if (withDetails && groupingMode === 'task') {
    body = [
      groupedSection(
        labels.ledgerItems,
        ledgerGroups,
        colors,
        16,
        (items) => ledgerItemsTable(labels, items, allTasks, colors, baseCode, '', false),
        labels
      ),
      groupedSection(
        labels.products,
        productGroups,
        colors,
        18,
        (items) => productsTable(labels, items, allTasks, colors, baseCode, '', false),
        labels
      ),
      groupedSection(
        labels.subcontractTasks,
        subcontractGroups,
        colors,
        18,
        (items) => subcontractTasksTable(labels, items, colors, baseCode, ''),
        labels
      ),
    ].join('');
  }

  // Web <PdfPage size='A4'>: the organization's letterhead; PdfLogo gives way to its header.
  const letterhead = getLetterhead(organization);
  const logo = letterhead.header
    ? ''
    : organization.logo_path
      ? `<img class="logo" src="${esc(organization.logo_path)}" />`
      : `<div class="major">${esc(organization.name)}</div>`;

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  @page { size: A4; margin: 30px; }
  body { font-family: Helvetica, Arial, sans-serif; color: #000; margin: 0; padding: 12px; }
  .head { display: flex; flex-direction: row; margin-bottom: 20px; align-items: flex-start; }
  .logo { max-width: 120px; max-height: 70px; }
  .major { font-size: 12px; padding: 3px; }
  .min { font-size: 8px; padding: 1px; }
  .table-title { font-size: 14px; font-weight: 700; margin-top: 20px; margin-bottom: 4px; }
  .section-title { font-size: 14px; font-weight: 700; }
  table { width: 100%; border-collapse: separate; border-spacing: 1px 0; }
  th { font-size: 10px; padding: 4px; }
  td { font-size: 8px; padding: 2px; vertical-align: top; }
  ${letterheadCss(letterhead, '30px')}
</style></head>
<body>${letterheadBody(
    letterhead,
    `
  <div class="head">
    <div style="flex:1;max-width:120px">${logo}</div>
    <div style="flex:1;text-align:right">
      <div class="major" style="color:${colors.main}">${esc(labels.budgetDetails)}</div>
      <div class="min">${esc(budgetDetails.name || labels.unnamedBudget)}</div>
    </div>
  </div>
  ${body}
`
  )}</body></html>`;
}
