import { api } from '../../../client';
import type { PageResult } from '../../masters/types';

// Port of live-repo accounts/budgets/budgets-services.js plus the budget calls of
// projectManagement/projects/project-services.js (web reuses the project budget components for
// Accounts > Budgets). Web routes: /api/accountsAndFinance/budgets and
// /api/projectManagement/project/**. The response generics default to the types below; the
// budget form (S10) may pass its own.

type Message = { message?: string };

type CurrencyRef = { id: number; name: string; symbol: string; code: string };
type UnitRef = { id: number; name: string; symbol: string };

// One row of GET /budgets (web BudgetItem in Budgets.tsx and BudgetsListItemInMaters.tsx).
export type BudgetListRow = {
  id: number;
  name: string;
  start_date: string;
  end_date: string;
  attachments_count?: number;
  cost_center_id?: number | null;
  cost_center?: { id: number; name: string; type?: string | null } | null;
  remarks?: string | null;
};

// expenses_budgeted of GET /budgets/{id}: one row per expense ledger.
export type BudgetExpense = {
  ledger_id: number;
  name: string;
  budgeted: number;
  spent: number;
  committed?: number;
  // Budgeted - Spent - Stock On Hand, computed by the backend per ledger.
  available?: number;
  increasesWith?: 'DR' | 'CR';
};

export type BudgetLedgerItem = {
  id: number;
  budget_id?: number;
  ledger_id: number;
  currency_id?: number;
  exchange_rate?: number;
  measurement_unit_id?: number;
  quantity: number;
  rate: number;
  bound_to?: string | null;
  description?: string | null;
  budget_itemable_id?: number | null;
  ledger?: { id: number; name: string } | null;
  currency?: CurrencyRef | null;
  measurement_unit?: UnitRef | null;
};

export type BudgetProductItem = {
  id: number;
  measurement_unit_id?: number;
  quantity: number;
  rate: number;
  exchange_rate?: number;
  product_name?: string;
  product?: { id: number; name: string } | null;
  budget_itemable_id?: number | null;
  bound_to?: string | null;
  description?: string | null;
  unit_symbol?: string | null;
  measurement_unit?: UnitRef | null;
  currency?: CurrencyRef | null;
};

export type BudgetSubcontractTaskItem = {
  id: number;
  expense_ledger_id?: number;
  project_task_id?: number | null;
  currency_id?: number;
  exchange_rate?: number;
  quantity?: number;
  rate?: number;
  description?: string | null;
  project_task?: {
    id: number;
    name?: string;
    label?: string;
    measurement_unit?: UnitRef | null;
  } | null;
  expense_ledger?: { id: number; name: string } | null;
  currency?: CurrencyRef | null;
};

// GET /budgets/{id} (web getbudgetItemsDetails): the budget with its items and the per-ledger
// position. The budgeted-cost-items drill-down is normalized into the same shape.
export type BudgetDetails = {
  id?: number;
  name?: string;
  start_date?: string;
  end_date?: string;
  remarks?: string | null;
  cost_center_id?: number | null;
  cost_center?: { id: number; name: string; type?: string | null } | null;
  attachments_count?: number;
  expenses_budgeted?: BudgetExpense[];
  ledger_items?: BudgetLedgerItem[];
  product_items?: BudgetProductItem[];
  subcontract_task_items?: BudgetSubcontractTaskItem[];
};

// One row of GET /budgets/{id}/position (web BudgetPositionDialog).
export type BudgetPositionItem = {
  type: 'product' | 'ledger' | 'subcontract_task';
  id: number;
  name?: string;
  description?: string | null;
  budgeted_amount?: number;
  committed_amount?: number;
  spent_amount?: number;
  // Budgeted - Spent - Stock On Hand, computed by the backend.
  remaining_amount?: number;
  ledger_id?: number | null;
  ledger_name?: string;
  quantity?: number;
  rate?: number;
  unit_symbol?: string | null;
  // A currency code.
  currency?: string | null;
  spent_quantity?: number;
  executed_quantity?: number;
  executed_rate?: number | null;
};

export type BudgetPosition = {
  items?: BudgetPositionItem[];
  process_approval_active?: boolean;
  has_subcontract_tasks?: boolean;
};

// GET /committed-cost-items/{budgetId}/{ledgerId} (web committed dialog).
export type CommittedCostItems = {
  committed_purchase_orders?: number;
  purchase_orders?: {
    order_id: number;
    order_no: string;
    stakeholder?: string;
    order_date?: string | null;
    amount_display: number;
    currency?: string | null;
  }[];
  committed_stock_on_hand?: number;
  stock_on_hand?: { category_id?: number | null; category?: string; amount: number }[];
  process_approval_active?: boolean;
  committed_payments?: number;
  payments?: {
    requisition_id: number;
    requisition_no: string;
    requester?: string;
    date_required?: string | null;
    amount: number;
  }[];
};

export type BudgetsListParams = {
  // 'all' or cost center ids; axios sends arrays as cost_center_ids[]=1&cost_center_ids[]=2,
  // which is what web's BFF forwards.
  cost_center_ids?: 'all' | (number | string)[];
  keyword?: string;
  page?: number;
  limit?: number;
  // A project's budgets (web passes the project page's route id).
  id?: number;
} & Record<string, unknown>;

export const budgetsApi = {
  // showProjectBudgets → /api/projectManagement/project/showProjectBudgets is the same call.
  // Web: getBudgets → /api/accountsAndFinance/budgets → GET /budgets.
  async list<T = BudgetListRow>(params: BudgetsListParams) {
    const { data } = await api.get<PageResult<T>>('/budgets', { params });
    return data;
  },

  // Web: getbudgetItemsDetails → /api/projectManagement/project/{id}/getbudgetItemsDetails → GET /budgets/{id}.
  async details<T = BudgetDetails>(id: number) {
    const { data } = await api.get<T>(`/budgets/${id}`);
    return data;
  },

  // Web: addBudget → /api/projectManagement/project/addBudget → POST /budgets.
  async add(budget: Record<string, unknown>) {
    const { data } = await api.post<Message>('/budgets', budget);
    return data;
  },

  // Web: addBudgetItems → /api/projectManagement/project/addBudgetItems → POST /budget-items.
  async addItems(budget: Record<string, unknown>) {
    const { data } = await api.post<Message>('/budget-items', budget);
    return data;
  },

  // Web: EditBudget → /api/projectManagement/project/{id}/EditBudget → PUT /budgets/{id}.
  async update(budget: { id: number } & Record<string, unknown>) {
    const { data } = await api.put<Message>(`/budgets/${budget.id}`, budget);
    return data;
  },

  // Web: deleteBudget → /api/projectManagement/project/{id}/deleteBudget → DELETE /budgets/{id}.
  async remove(id: number) {
    const { data } = await api.delete<Message>(`/budgets/${id}`);
    return data;
  },

  // Web: deleteExistingBudgetItem → /api/projectManagement/project/deleteExistingBudgetItem/{type}/{id} → DELETE /budget-items/{type}/{id}.
  async removeItem({ id, type }: { id: number; type: string }) {
    const { data } = await api.delete<Message>(`/budget-items/${type}/${id}`);
    return data;
  },

  // Web: getBudgetPosition → /api/projectManagement/project/{id}/budget-position → GET /budgets/{id}/position.
  async position<T = BudgetPosition>(budgetId: number) {
    const { data } = await api.get<T>(`/budgets/${budgetId}/position`);
    return data;
  },

  // The BFF also forwards its query string (?ledgerId=…) upstream, so mobile sends it too. The
  // payload is either an items array or a budget-like object; see normalizeBudgetDetails.
  // Web: getBudgetedCostItems → /api/projectManagement/project/{id}/budgeted-cost-items?ledgerId → GET /budgeted-cost-items/{budgetId}/{ledgerId}.
  async budgetedCostItems<T = unknown>(budgetId: number, ledgerId: number) {
    const { data } = await api.get<T>(`/budgeted-cost-items/${budgetId}/${ledgerId}`, {
      params: { ledgerId },
    });
    return data;
  },

  // The BFF forwards ?ledgerId=… upstream as well.
  // Web: getCommittedCostItems → /api/projectManagement/project/{id}/committed-cost-items?ledgerId → GET /committed-cost-items/{budgetId}/{ledgerId}.
  async committedCostItems<T = CommittedCostItems>(budgetId: number, ledgerId: number) {
    const { data } = await api.get<T>(`/committed-cost-items/${budgetId}/${ledgerId}`, {
      params: { ledgerId },
    });
    return data;
  },
};
