import type {
  BudgetDetails,
  BudgetLedgerItem,
  BudgetProductItem,
  BudgetSubcontractTaskItem,
} from '../../../../../../api/modules/accounts/budgets/services';
import type { Dictionary } from '../../../../../../i18n';

// Helpers that live-repo repeats in preview/BudgetsOnscreen.tsx and preview/BudgetsPDF.tsx
// (and the budget details Excel export): one copy here for the on-screen view and the PDF HTML.

export type BudgetTask = { id: number; label?: string; name?: string };
export type GroupingMode = 'default' | 'task';
export type PreviewLabels = Dictionary['accountsExtra']['budgets']['preview'];

export type TaskItemGroup<T> = { key: string; title: string; items: T[] };

const AMOUNT_DIGITS = { minimumFractionDigits: 2, maximumFractionDigits: 2 };

// Web formatCurrency: currency style with 2 decimals; USD when no code is known yet.
export const formatCurrency = (amount: number, currencyCode: string = 'USD'): string => {
  if (isNaN(amount)) return '0.00';
  try {
    return amount.toLocaleString('en-US', {
      style: 'currency',
      currency: currencyCode,
      ...AMOUNT_DIGITS,
    });
  } catch {
    return `${currencyCode} ${amount.toLocaleString('en-US', AMOUNT_DIGITS)}`;
  }
};

export const formatPercentage = (budgeted: number, spent: number, unbudgetedLabel: string) => {
  if (budgeted === 0) return unbudgetedLabel;
  return `${((spent / budgeted) * 100).toFixed(2)}%`;
};

export const getTaskLabel = (task: BudgetTask | undefined) =>
  task ? task.label || task.name || '' : '';

// The task an item is bound to (web: allTasks.find(task => task.id === item.budget_itemable_id)).
export const boundTask = (allTasks: BudgetTask[], item: { budget_itemable_id?: number | null }) =>
  allTasks.find((task) => task.id === item?.budget_itemable_id);

// quantity × rate × exchange rate: the amount of a budget line in the base currency.
export const lineAmount = (item: { quantity?: number; rate?: number; exchange_rate?: number }) =>
  Number(item.quantity || 0) * Number(item.rate || 0) * Number(item.exchange_rate || 1);

export const linesTotal = (items: { quantity?: number; rate?: number; exchange_rate?: number }[]) =>
  items.reduce((total, item) => total + lineAmount(item), 0);

// Web buildGroupsByTask: the project's tasks in timeline order, then tasks the timeline doesn't
// list, then the items bound to no task.
export function buildGroupsByTask<T>(
  labels: PreviewLabels,
  items: T[],
  allTasks: BudgetTask[],
  getTaskId: (item: T) => number | null | undefined,
  getTaskLabelFromItem?: (item: T) => string | undefined,
  isBound?: (item: T) => boolean
): TaskItemGroup<T>[] {
  const groups = new Map<string, TaskItemGroup<T>>();
  const taskOrder = allTasks.map((task) => Number(task.id));

  const ensureGroup = (key: string, title: string) => {
    if (!groups.has(key)) groups.set(key, { key, title, items: [] });
    return groups.get(key);
  };

  items.forEach((item) => {
    const rawTaskId = getTaskId(item);
    const taskIdNum = Number(rawTaskId);
    const hasValidId =
      rawTaskId !== undefined && rawTaskId !== null && !Number.isNaN(taskIdNum) && taskIdNum !== 0;
    const boundCheck = isBound ? isBound(item) : true;

    if (!(hasValidId && boundCheck)) {
      ensureGroup('unbound', labels.notBoundToAnyTask)?.items.push(item);
      return;
    }

    const taskId = Number(rawTaskId);
    const task = allTasks.find((entry) => Number(entry.id) === taskId);
    const groupTitle =
      getTaskLabel(task) ||
      getTaskLabelFromItem?.(item) ||
      labels.taskId.replace('{id}', String(taskId));

    ensureGroup(`task-${taskId}`, groupTitle)?.items.push(item);
  });

  const orderedTaskGroups = taskOrder
    .map((taskId) => groups.get(`task-${taskId}`))
    .filter(Boolean) as TaskItemGroup<T>[];

  const extraTaskGroups = Array.from(groups.values()).filter(
    (group) =>
      group.key !== 'unbound' && !taskOrder.includes(Number(group.key.replace('task-', '')))
  );

  const unboundGroup = groups.get('unbound');

  return [...orderedTaskGroups, ...extraTaskGroups, ...(unboundGroup ? [unboundGroup] : [])].filter(
    (group) => group.items.length > 0
  );
}

const isBoundToTask = (item: BudgetLedgerItem | BudgetProductItem) =>
  item.bound_to === 'ProjectTask' && !!item.budget_itemable_id;

// The three "Group By Task" sections of the document, built the same way as web.
export function budgetTaskGroups(
  labels: PreviewLabels,
  budgetDetails: BudgetDetails,
  allTasks: BudgetTask[]
) {
  return {
    ledgerGroups: buildGroupsByTask<BudgetLedgerItem>(
      labels,
      budgetDetails.ledger_items || [],
      allTasks,
      (item) => item.budget_itemable_id,
      undefined,
      isBoundToTask
    ),
    productGroups: buildGroupsByTask<BudgetProductItem>(
      labels,
      budgetDetails.product_items || [],
      allTasks,
      (item) => item.budget_itemable_id,
      undefined,
      isBoundToTask
    ),
    subcontractGroups: buildGroupsByTask<BudgetSubcontractTaskItem>(
      labels,
      budgetDetails.subcontract_task_items || [],
      allTasks,
      (item) => item.project_task_id || item.project_task?.id,
      (item) => item.project_task?.label || item.project_task?.name
    ),
  };
}

type RawEntry = Record<string, unknown>;

// Port of normalizeBudgetDetails in live-repo BudgetsAccordionDetails.jsx: the budgeted cost items
// of one ledger come back either as an items array (subcontract, product or ledger lines) or as
// a budget-like object; both become a BudgetDetails for the document dialog.
export function normalizeBudgetDetails(payload: unknown, fallbackName?: string): BudgetDetails {
  const wrapped = payload as { budgetDetails?: unknown; budget_details?: unknown } | null;
  const rawPayload = wrapped?.budgetDetails || wrapped?.budget_details || payload;

  if (Array.isArray(rawPayload)) {
    const entries = rawPayload as RawEntry[];
    const hasSubcontractItems = entries.some(
      (entry) => entry?.project_task_id || entry?.expense_ledger_id
    );
    const hasProductItems = entries.some(
      (entry) => entry?.product_name || entry?.product || entry?.unit_symbol
    );

    if (hasSubcontractItems) {
      return {
        name: fallbackName,
        subcontract_task_items: entries as unknown as BudgetSubcontractTaskItem[],
      };
    }
    if (hasProductItems) {
      return { name: fallbackName, product_items: entries as unknown as BudgetProductItem[] };
    }
    return { name: fallbackName, ledger_items: entries as unknown as BudgetLedgerItem[] };
  }

  if (rawPayload && typeof rawPayload === 'object') {
    const details = rawPayload as BudgetDetails;
    return { ...details, name: details.name || fallbackName };
  }

  return { name: fallbackName, ledger_items: [], product_items: [], subcontract_task_items: [] };
}
