import { api } from '../../../client';
import type { Paginated } from '../../../../auth/types';

// Process types as the backend stores them on a requisition.
export type RequisitionProcessType =
  'PURCHASE' | 'MATERIAL' | 'PAYMENT' | 'IMPREST' | 'LEAVE_REQUEST';

// The list filter sends lowercase values, like web's RequisitionsTypeSelector.
// MATERIAL is commented out on web pending a rework of the feature.
export type RequisitionTypeFilter = 'all' | 'purchase' | 'payment' | 'imprest';

export type UnitOption = {
  id: number;
  unit_symbol?: string;
  symbol?: string;
  conversion_factor?: number;
  allows_fractional?: boolean;
};

// One row of GET /product_options (web useProductsSelect shape).
export type ProductOption = {
  id: number;
  name: string;
  type?: string;
  measurement_unit_id?: number;
  measurement_unit?: { id: number; symbol: string; allows_fractional?: boolean };
  primary_unit?: UnitOption;
  secondary_units?: UnitOption[];
  code?: string;
  product_id?: number;
  product_category_id?: number;
  unit_symbol?: string;
  vat_exempted?: boolean;
  is_fuel?: boolean;
  thumbnail?: string | null;
};

// GET /ledgers/related-transactions: purchase orders, certificates… a payment can settle.
export type RelatableTransaction = {
  id: number;
  relatableNo?: string;
  orderNo?: string;
  invoiceNo?: string;
  certificateNo?: string;
  order_date?: string;
  certificate_date?: string;
  transaction_date?: string;
  unapproved_amount?: number;
  capped_by_purchase_order?: boolean;
  purchase_order_no?: string;
  currency?: { code?: string };
};

export type RequisitionVendor = {
  id?: number;
  stakeholder_id: number;
  stakeholder?: { id: number; name: string };
  remarks?: string;
};

export type RequisitionItem = {
  id?: number;
  quantity?: number;
  rate?: number;
  amount?: number;
  vat_percentage?: number;
  product_item_vat?: number;
  remarks?: string | null;
  product_id?: number;
  ledger_id?: number;
  measurement_unit_id?: number;
  conversion_factor?: number;
  unit_symbol?: string;
  relatable_id?: number | null;
  relatable_type?: string | null;
  relatableNo?: string;
  relatable?: RelatableTransaction | null;
  vendors?: RequisitionVendor[];
  product?: ProductOption;
  ledger?: { id?: number; name?: string };
  measurement_unit?: { id?: number; symbol?: string };
  // Approval-side fields (web PurchaseItem/PaymentItem + ApprovalForm state).
  requisition_product?: { id?: number; product?: ProductOption };
  requisition_ledger_item?: {
    id?: number;
    ledger?: { id?: number; name?: string };
    measurement_unit?: { id?: number; symbol?: string };
  };
  requisition_ledger_item_id?: number;
  credit_ledger_id?: number | null;
  credit_ledger?: { id?: number; name?: string };
  fulfillment_type?: MaterialFulfillment;
  store_id?: number | null;
  store?: { id: number; name: string } | null;
  stock_balances?: StockBalance[];
};

export type MaterialFulfillment = 'STOCK' | 'PURCHASE' | 'IMPREST';

export type StockBalance = {
  store_id: number;
  store_name: string;
  balance: number;
  product_id?: number;
};

export type LedgerBalance = { amount: number; side: string };

// web RequisitionType.tsx Approval.
export type RequisitionApproval = {
  id: number;
  approval_chain_level_id?: number;
  items?: RequisitionItem[];
  additional_costs?: RequisitionAdditionalCost[];
  requisition?: { id?: number; requisitionNo?: string; attachments_count?: number };
  approval_date?: string;
  date_required?: string;
  amount?: number;
  vat_amount?: number;
  has_orders?: boolean;
  has_payments?: boolean;
  is_superseded?: boolean;
  is_final?: number;
  remarks?: string | null;
  status?: string;
  status_label?: string;
  creator?: { id?: number | string; name?: string };
  approval_chain_level?: { label?: string; role?: { name?: string } };
  returned_to_level?: { label?: string; role?: { name?: string } } | null;
  imprest_ledger?: { id?: number; name?: string };
  imprest_ledger_balance_at_approval?: LedgerBalance;
};

// GET /users/{id}/ledgers rows (web ApprovalForm ImprestLedgerOption).
export type UserLedgerOption = {
  id: number;
  type?: string;
  ledger_id?: number;
  name?: string;
  ledger?: { id?: number; name?: string };
};

export type StoreOption = { id: number; name: string; children?: StoreOption[] };

export type RequisitionAdditionalCost = {
  id?: number;
  ledger_id: number;
  credit_ledger_name?: string;
  reference?: string;
  amount: number;
  ledger?: { id?: number; name?: string };
  name?: string;
  exchange_rate?: number;
  currency_id?: number;
  currency?: { id?: number; name?: string; code?: string };
  currency_name?: string;
  requisition_additional_cost?: { id?: number };
  requisition_additional_cost_id?: number;
};

export type Requisition = {
  id: number;
  requisitionNo: string;
  requisition_date: string;
  date_required?: string;
  amount: number;
  vat_amount?: number;
  currency?: { id?: number; code?: string; name?: string; exchangeRate?: number };
  cost_center?: { id?: number; name?: string };
  currency_id?: number;
  cost_center_id?: number;
  exchange_rate?: number;
  approval_chain?: { id?: number; process_type?: RequisitionProcessType };
  next_approval_level?: {
    id: number;
    label?: string;
    is_final?: number | boolean;
    role?: { name?: string };
  } | null;
  attachments_count?: number;
  is_returned_to_requester?: boolean;
  is_fully_ordered?: boolean;
  is_fully_paid?: boolean;
  is_fully_fulfilled?: boolean;
  imprest_ledger_id?: number;
  imprest_ledger?: { id?: number; name?: string };
  imprest_ledger_balance?: LedgerBalance;
  process_type: RequisitionProcessType;
  status?: string;
  status_label?: string;
  remarks?: string | null;
  reference?: string | null;
  creator?: { id?: number | string; name?: string };
  approvals?: RequisitionApproval[];
  items?: RequisitionItem[];
  additional_costs?: RequisitionAdditionalCost[];
  leave_items?: {
    id?: number;
    start_date?: string;
    end_date?: string;
    days_requested?: number;
    reason?: string;
    employee?: { first_name?: string; last_name?: string };
    leave_type?: { name?: string };
  }[];
};

// Same query params as web's Requisitions.tsx queryOptions.
export type RequisitionsFilters = {
  process_type: RequisitionTypeFilter;
  my_requisitions?: boolean;
  cost_center_ids: number[];
  next_approval_role_id: number | null;
  from: string | null;
  to: string | null;
};

export type ApprovingRole = { id: number; name: string };

export type ApprovalChainLevel = {
  id: number;
  label?: string;
  position_index: number;
  role?: { id?: number; name?: string };
};

export type RequisitionsPageParams = {
  page: number;
  limit: number;
  keyword: string;
} & RequisitionsFilters;

// Body of POST /requisitions and PUT /requisitions/{id}, as web's RequisitionsForm sends it.
export type RequisitionPayload = {
  id?: number;
  requisition_date: string;
  date_required?: string | null;
  process_type: 'PURCHASE' | 'PAYMENT' | 'IMPREST';
  cost_center_id: number;
  currency_id: number;
  exchange_rate: number;
  remarks?: string;
  submit_type: 'submitted' | 'suspended';
  product_items: RequisitionItem[] | null;
  ledger_items: RequisitionItem[] | null;
  additional_costs: RequisitionAdditionalCost[] | null;
  imprest_ledger_id: number | null;
};

export type ApprovalPayload = {
  id?: number;
  requisition_id: number;
  chain_level_id: number;
  approval_date: string;
  date_required?: string | null;
  remarks?: string;
  submit_type: 'approved' | 'on hold' | 'rejected' | 'returned';
  returned_to_level_id?: number | null;
  process_type?: string;
  product_items?: unknown[];
  ledger_items?: unknown[];
  additional_costs?: unknown[];
  imprest_ledger_id?: number | null;
};

export const requisitionsApi = {
  async list(params: RequisitionsPageParams) {
    const { data } = await api.get<Paginated<Requisition>>('/requisitions', { params });
    return data;
  },
  async get(id: number) {
    const { data } = await api.get<Requisition>(`/requisitions/${id}`);
    return data;
  },
  async create(payload: RequisitionPayload) {
    const { data } = await api.post<{ message?: string }>('/requisitions', payload);
    return data;
  },
  async update(id: number, payload: RequisitionPayload) {
    const { data } = await api.put<{ message?: string }>(`/requisitions/${id}`, payload);
    return data;
  },
  async remove(id: number) {
    const { data } = await api.delete<{ message?: string }>(`/requisitions/${id}`);
    return data;
  },
  async approve(payload: ApprovalPayload) {
    const { data } = await api.post<{ message?: string }>('/requisition-approvals', payload);
    return data;
  },
  async updateApproval(id: number, payload: ApprovalPayload) {
    const { data } = await api.put<{ message?: string }>(`/requisition-approvals/${id}`, payload);
    return data;
  },
  // Web: requisitionsServices.retrieveApprovalDetails → GET /requisition-approvals/{id}.
  async approvalDetails(id: number) {
    const { data } = await api.get<RequisitionApproval>(`/requisition-approvals/${id}`);
    return data;
  },
  // Web: userLedgerServices.getUserLedgers(userId) → GET /users/{id}/ledgers.
  async userLedgers(userId: number | string) {
    const { data } = await api.get<
      UserLedgerOption[] | { data: UserLedgerOption[] | { data: UserLedgerOption[] } }
    >(`/users/${userId}/ledgers`);
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.data)) return data.data;
    return Array.isArray(data?.data?.data) ? data.data.data : [];
  },
  // Web: storeServices.getStoreOptions → GET /store_options. WEB-QUIRK: StoreSelector passes
  // the function straight to useQuery, so mainOnly receives React Query's (truthy) context.
  async storeOptions() {
    const { data } = await api.get<StoreOption[]>('/store_options', {
      params: { mainOnly: true },
    });
    return data ?? [];
  },
  async removeApproval(id: number) {
    const { data } = await api.delete<{ message?: string }>(`/requisition-approvals/${id}`);
    return data;
  },
  // Web: requisitionsServices.getRolesOptions(mainOnly = true) → GET /approving-roles.
  async approvingRoles(mainOnly = true) {
    const { data } = await api.get<ApprovingRole[]>('/approving-roles', {
      params: { mainOnly },
    });
    return data;
  },
  async approvalChainLevels(chainId: number) {
    const { data } = await api.get<ApprovalChainLevel[] | { data: ApprovalChainLevel[] }>(
      `/approval-chains/${chainId}/levels`
    );
    return Array.isArray(data) ? data : (data?.data ?? []);
  },
  // Web: productServices.getProductSelectOptions → /product_options (all products).
  async productOptions() {
    const { data } = await api.get<ProductOption[] | { data: ProductOption[] }>('/product_options');
    return Array.isArray(data) ? data : (data?.data ?? []);
  },
  // Web: requisitionsServices.getRelatedTransactions → /ledgers/related-transactions.
  async relatedTransactions(params: {
    ledger_id: number;
    type: string;
    currency_id?: number;
    payment_status: 'partially_and_not_approved';
  }) {
    const { data } = await api.get<RelatableTransaction[] | { data: RelatableTransaction[] }>(
      '/ledgers/related-transactions',
      { params }
    );
    return Array.isArray(data) ? data : (data?.data ?? []);
  },
};
