import dayjs from 'dayjs';
import type { Currency, Id } from '../../../../../../api/modules/masters/types';
import type {
  ProductOption,
  UnitOption,
} from '../../../../../../api/modules/processApproval/requisitions/services';
import type { SelectOption } from '../../../../../../components/form/SelectField';

// Shapes and helpers shared by the budget form and its item tabs (live-repo
// projectManagement/projects/profile/budgets/BudgetsForm.jsx and budgetItems/tabs/*). A line is
// either a budget item loaded from GET /budgets/{id} or one built by an item form; like web,
// the form keeps both in the same lists and sends them back as they are.

type NamedRef = { id: number; name: string };
type CurrencyRef = { id: Id; code?: string; name?: string; symbol?: string };
type UnitRef = { id: Id; name?: string; symbol?: string; allows_fractional?: boolean };

// A task of the project's timeline (web BudgetsForm getTaskOptions). The whole object is kept
// because web sends it back with a bound line as `selectedItemable`.
export type TaskOption = {
  id: number;
  label?: string;
  name?: string;
  code?: string | null;
  handlers?: unknown;
  dependencies?: unknown;
  quantity?: number | null;
  measurement_unit?: UnitRef | null;
  start_date?: string;
  end_date?: string;
  weighted_percentage?: number | null;
  project_deliverable_id?: number | null;
};

// Web "Bound To": the only choice is Task (sent as bound_to 'ProjectTask').
export type BoundTo = '' | 'Task';

export type LedgerLine = {
  id?: number;
  type?: string;
  ledger_id?: number | null;
  ledger?: NamedRef | null;
  expense_ledger?: NamedRef | null;
  currency_id?: number;
  currency?: CurrencyRef | null;
  exchange_rate?: number;
  rate?: number;
  quantity?: number;
  measurement_unit_id?: number | null;
  measurement_unit?: UnitRef | null;
  description?: string | null;
  bound_to?: string | null;
  budget_itemable_id?: number | null;
  selectedItemable?: TaskOption | null;
};

export type ProductRef = Partial<ProductOption> & { id: number; name: string };

export type ProductLine = {
  id?: number;
  type?: string;
  product_id?: number | null;
  product?: ProductRef | null;
  product_name?: string;
  currency_id?: number;
  currency?: CurrencyRef | null;
  exchange_rate?: number;
  rate?: number;
  quantity?: number;
  alternative_product_ids?: number[];
  alternative_products?: { id?: number; name: string }[];
  description?: string | null;
  unit_symbol?: string | null;
  measurement_unit_id?: number | null;
  measurement_unit?: UnitRef | null;
  bound_to?: string | null;
  budget_itemable_id?: number | null;
  selectedItemable?: TaskOption | null;
};

export type SubcontractLine = {
  id?: number;
  type?: string;
  bound_to?: string;
  expense_ledger_id?: number | null;
  expense_ledger?: NamedRef | null;
  project_task_id?: number | null;
  project_task?: TaskOption | null;
  currency_id?: number;
  currency?: CurrencyRef | null;
  exchange_rate?: number;
  quantity?: number;
  rate?: number;
  description?: string | null;
};

// The cost center fields the form reads (authOrganization.costCenters).
export type BudgetCostCenter = {
  id: number;
  name: string;
  type?: string | null;
  cost_centerable_id?: number | null;
};

// ---------- Project tasks ----------

type TimelineTask = Omit<TaskOption, 'label' | 'start_date' | 'end_date'> & {
  start_date?: string | null;
  end_date?: string | null;
};
type TimelineActivity = { tasks?: TimelineTask[]; children?: TimelineActivity[] };

// Web getTaskOptions: every task of the timeline, depth first, in web's shape.
export function toTaskOptions(activities: unknown): TaskOption[] {
  if (!Array.isArray(activities)) return [];
  return (activities as TimelineActivity[]).flatMap((activity) => [
    ...(activity.tasks || []).map((task) => ({
      id: task.id,
      label: task.name,
      handlers: task.handlers,
      code: task.code,
      dependencies: task.dependencies,
      quantity: task.quantity,
      measurement_unit: task.measurement_unit,
      start_date: dayjs(task.start_date).format('YYYY-MM-DD'),
      end_date: dayjs(task.end_date).format('YYYY-MM-DD'),
      weighted_percentage: task.weighted_percentage,
      project_deliverable_id: task.project_deliverable_id,
    })),
    ...toTaskOptions(activity.children),
  ]);
}

// Web formatTaskOptionLabel / formatTaskLabel: "code - name", or the name alone.
export function formatTaskLabel(task?: Pick<TaskOption, 'code' | 'name' | 'label'> | null) {
  if (!task) return '';
  const code = String(task.code || '').trim();
  const name = String(task.name || task.label || '').trim();
  return code && name ? `${code} - ${name}` : name;
}

export const taskSelectOptions = (tasks: TaskOption[]): SelectOption[] =>
  tasks.map((task) => ({ value: String(task.id), label: formatTaskLabel(task) }));

// ---------- Currencies ----------

// Web CurrencySelector option label.
export const currencySelectOptions = (currencies: Currency[]): SelectOption[] =>
  currencies.map((currency) => ({
    value: String(currency.id),
    label: `${currency.name_plural} (${currency.symbol})`,
  }));

export const baseCurrencyOf = (currencies: Currency[]) =>
  currencies.find((currency) => currency.is_base === 1);

// ---------- Amounts ----------

// The form keeps amounts as typed text (AmountField); a blank stays blank.
export const amountText = (value: number | string | null | undefined) =>
  value === null || value === undefined || value === '' ? '' : String(value);

// The item rows' amount: quantity × rate, in the line's currency.
export const lineAmount = (line: { quantity?: number; rate?: number }) =>
  Number(line.quantity || 0) * Number(line.rate || 0);

// The summary's amount: quantity × rate × exchange rate (web BudgetSummaryTab itemAmount).
export const summaryAmount = (line: { quantity?: number; rate?: number; exchange_rate?: number }) =>
  (Number(line.quantity) || 0) * (Number(line.rate) || 0) * (Number(line.exchange_rate) || 1);

// ---------- Product units ----------

// Web ProductItemsTab unit choices: the secondary units and the primary unit, or the legacy
// single measurement unit.
export function productUnitChoices(product?: ProductRef | null): UnitOption[] {
  if (!product) return [];
  if (product.primary_unit) {
    return [...(product.secondary_units ?? []), product.primary_unit];
  }
  return product.measurement_unit
    ? [{ id: product.measurement_unit.id, unit_symbol: product.measurement_unit.symbol }]
    : [];
}

// Port of live-repo measurement-unit-helpers.js unitAllowsFractional(): the picked unit (or
// the primary unit) decides; unknown means fractions are allowed.
export function unitAllowsFractional(product?: ProductRef | null, unitId?: number | null) {
  if (!product) return true;
  const unit = unitId
    ? [...(product.secondary_units || []), product.primary_unit].find((u) => u?.id === unitId)
    : product.primary_unit;
  return unit?.allows_fractional !== false;
}
