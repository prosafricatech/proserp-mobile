import { isAxiosError } from 'axios';
import { api } from '../../../client';
import type { PageResult } from '../../masters/types';

// Port of live-repo procurement/grns/purchaseBill-services.js (the purchase bill form, the
// procurement bill details and Accounts > Supplier Bills) and
// accounts/purchaseBills/PurchaseBillType.ts.

export type PurchaseBillSource = {
  id: number;
  orderNo?: string;
  grnNo?: string;
  // Bills generated from a Subcontract Certificate.
  certificateNo?: string;
  source_type?: string;
  reference?: string;
  date_received?: string;
};

export type PurchaseBillItem = {
  purchase_order_item_id?: number;
  purchase_order_additional_cost_id?: number;
  product?: { id: number; name?: string; item_name?: string } | null;
  quantity?: number | null;
  rate?: number | null;
  amount: number;
  vat_exempted?: boolean;
};

export type PurchaseBillAttachment = {
  source: 'Purchase Order' | 'Requisition' | string;
  attachment: { id: number; name: string; full_path?: string };
};

export type PurchaseBillPayment = {
  id: number;
  voucherNo?: string;
  reference?: string | null;
  narration?: string | null;
  transaction_date?: string;
  // The amount THIS payment applied to this bill, not necessarily the payment's own total.
  amount: number;
  credit_ledger?: { id: number; name: string } | null;
  // Set when the payment was later cancelled; the link (and the amount above) stays.
  cancelled_at?: string | null;
};

export type PurchaseBillAdjustment = {
  id: number;
  complement_ledger_id?: number;
  complement_ledger?: { id: number; name: string } | null;
  type: 'addition' | 'deduction';
  description?: string;
  amount: number;
  purchase_order_items?: { id: number }[];
};

// GET /purchase-bills/{id}, and a row of GET /purchase-bills (the Supplier Bills list).
export type PurchaseBill = {
  id: number;
  invoiceNo: string;
  transaction_date: string;
  due_date?: string | null;
  internal_reference?: string | null;
  supplier_reference?: string | null;
  narration?: string | null;
  amount: number;
  vat_amount?: number;
  adjustment_amount?: number;
  net_amount: number;
  approved_payment_amount?: number;
  unapproved_amount?: number;
  // When true, approved_payment_amount / unapproved_amount are capped against the bill's
  // originating Purchase Order (an advance already approved on it), not this bill's own value.
  capped_by_purchase_order?: boolean;
  purchase_order_no?: string | null;
  total_amount?: number;
  paid_amount?: number;
  unpaid_amount?: number;
  payment_status?: 'paid' | 'partial' | 'unpaid';
  vat_percentage?: number | null;
  cancelled_at?: string | null;
  cancel_reason?: string | null;
  canceller?: { id: number; name: string } | null;
  // False once cancelled, or once a payment has been recorded against the bill.
  cancellable?: boolean;
  vat_transaction?: unknown;
  payments?: PurchaseBillPayment[];
  adjustments?: PurchaseBillAdjustment[];
  stakeholder?: { id: number; name: string } | null;
  source?: PurchaseBillSource | null;
  items?: PurchaseBillItem[];
  attachments?: PurchaseBillAttachment[];
  cost_centers?: { id: number; name: string }[];
  creator?: { name?: string } | null;
};

// The Supplier Bills list filters (web PurchaseBills queryParams). Web axios sends
// cost_center_ids as cost_center_ids[]= and leaves out null dates; the mobile client does the
// same.
export type PurchaseBillsListParams = {
  page?: number;
  limit?: number;
  keyword?: string;
  // 'All', 'paid', 'partial' or 'unpaid'.
  status?: string;
  cost_center_ids?: (number | string)[];
  from?: string | null;
  to?: string | null;
} & Record<string, unknown>;

export type BillableOrderItem = {
  id: number;
  product?: { id?: number; name?: string; item_name?: string; type?: string } | null;
  remaining_amount?: number | string;
  vat_percentage?: number | string | null;
  vat_exempted?: boolean;
};

export type BillableOrderCost = {
  id: number;
  ledger?: { id?: number; name?: string } | null;
  remaining_amount?: number | string;
  vat_exempted?: boolean;
};

// GET /purchase_orders/{id}/edit as the bill form reads it (web getEditComplements).
export type BillableOrder = {
  id: number;
  has_grn?: boolean;
  purchase_order_items?: BillableOrderItem[];
  additional_costs?: BillableOrderCost[];
};

export type PurchaseBillPayload = {
  transaction_date: string;
  due_date: string | null;
  internal_reference: string;
  supplier_reference: string;
  narration: string;
  vat_percentage?: number;
  adjustments: {
    complement_ledger_id: number;
    type: 'addition' | 'deduction';
    description: string;
    amount: number;
    purchase_order_item_ids?: number[];
  }[];
  items: {
    purchase_order_item_id: number;
    amount: number;
    debit_ledger_id?: number;
    vat_exempted: boolean;
  }[];
  additional_costs: { purchase_order_additional_cost_id: number; amount: number }[];
};

type Message = { message?: string };

export const purchaseBillsApi = {
  // Web: getEditComplements → /api/purchaseOrders/{id}/getEditComplements → GET /purchase_orders/{id}/edit.
  async billableOrder(orderId: number) {
    const { data } = await api.get<BillableOrder>(`/purchase_orders/${orderId}/edit`);
    return data;
  },
  // Web: create → /api/grns/{id}/bill → POST /grns/{id}/bill.
  async createForGrn(grnId: number, payload: PurchaseBillPayload) {
    const { data } = await api.post<Message>(`/grns/${grnId}/bill`, payload);
    return data;
  },
  // Web: createForOrder → /api/purchaseOrders/{id}/bill → POST /purchase_orders/{id}/bill.
  async createForOrder(orderId: number, payload: PurchaseBillPayload) {
    // For orders (services, etc.) that never go through a GRN.
    const { data } = await api.post<Message>(`/purchase_orders/${orderId}/bill`, payload);
    return data;
  },
  // Web: details → /api/purchaseBills/{id} → GET /purchase-bills/{id}.
  async details(id: number) {
    const { data } = await api.get<PurchaseBill>(`/purchase-bills/${id}`);
    return data;
  },
  // Web: update → /api/purchaseBills/{id} → PUT /purchase-bills/{id}.
  async update(id: number, payload: PurchaseBillPayload) {
    const { data } = await api.put<Message>(`/purchase-bills/${id}`, payload);
    return data;
  },

  // ---- Accounts > Supplier Bills ----

  // Web: getList → /api/accountsAndFinance/purchaseBills → GET /purchase-bills (keyword, status, cost_center_ids, from, to).
  async list<T = PurchaseBill>({ page = 1, limit = 10, ...params }: PurchaseBillsListParams = {}) {
    const { data } = await api.get<PageResult<T>>('/purchase-bills', {
      params: { page, limit, ...params },
    });
    return data;
  },
  // Web: delete → /api/purchaseBills/{id} → DELETE /purchase-bills/{id}.
  async remove(id: number) {
    const { data } = await api.delete<Message>(`/purchase-bills/${id}`);
    return data;
  },
  // Bills (purchase invoices) for a supplier: the Bill picker (payment requisitions and payments).
  // Web: listByStakeholder → /api/masters/stakeholders/{id}/purchase-bills → GET /stakeholders/{id}/purchase-bills.
  async listByStakeholder<T = Record<string, unknown>>(
    stakeholderId: number,
    params: Record<string, unknown> = {}
  ) {
    const { data } = await api.get<T>(`/stakeholders/${stakeholderId}/purchase-bills`, {
      params,
    });
    return data;
  },
  // Manual override for the Due Invoices card: removes a bill settled through a Payment that was
  // never linked through the Bill picker.
  // Web: markPaid → /api/purchaseBills/{id}/mark-paid → POST /purchase-bills/{id}/mark-paid.
  async markPaid(id: number) {
    const { data } = await api.post<Message>(`/purchase-bills/${id}/mark-paid`);
    return data;
  },
  // Web: unmarkPaid → /api/purchaseBills/{id}/unmark-paid → POST /purchase-bills/{id}/unmark-paid.
  async unmarkPaid(id: number) {
    const { data } = await api.post<Message>(`/purchase-bills/${id}/unmark-paid`);
    return data;
  },
  // Reverses the bill's journals with offsetting entries; `reason` is required.
  // Web: cancel → /api/purchaseBills/{id}/cancel → POST /purchase-bills/{id}/cancel.
  async cancel(id: number, body: { reason: string; cancellation_date: string }) {
    const { data } = await api.post<Message>(`/purchase-bills/${id}/cancel`, body);
    return data;
  },
  // Web: reverseCancellation → /api/purchaseBills/{id}/reverse-cancellation → POST /purchase-bills/{id}/reverse-cancellation.
  async reverseCancellation(id: number) {
    const { data } = await api.post<Message>(`/purchase-bills/${id}/reverse-cancellation`);
    return data;
  },
};

// Web: PurchaseBillFormDialog onError (no request) → every validation message joined, else
// the message.
export function purchaseBillErrorMessage(error: unknown, fallback: string) {
  if (!isAxiosError(error)) return fallback;
  const data = error.response?.data as
    { message?: string; validation_errors?: Record<string, string[] | string> } | undefined;
  const validationErrors = data?.validation_errors;
  const detail = validationErrors ? Object.values(validationErrors).flat().join(' ') : null;
  return detail || data?.message || fallback;
}
