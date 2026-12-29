import { api } from '../../../client';
import type { PageResult, Stakeholder } from '../../masters/types';

type Currency = { id?: number; name?: string; code?: string };

// A row of GET /approved-requisitions/{id}/purchase-orders (web ApprovedPurchaseListItem Order).
export type ApprovedPurchaseOrderRow = {
  id: number;
  orderNo: string;
  order_date: string;
  stakeholder: Pick<Stakeholder, 'id' | 'name'> & Partial<Stakeholder>;
  status: string;
  amount: number;
  vat_amount: number;
  currency: Currency;
  has_payment_requisition: boolean;
};

export type PurchaseOrderItem = {
  id?: number;
  requisition_approval_product_item_id?: number;
  product_id?: number;
  product?: { id: number; name: string; type?: string; unit_symbol?: string };
  quantity: number;
  rate: number;
  vat_percentage: number;
  measurement_unit?: { id?: number; symbol?: string };
  measurement_unit_id?: number;
  // Lines built by the order form (web PurchaseOrderItemForm values).
  unit_symbol?: string;
  store_id?: number | null;
  amount?: number;
  item_vat?: number;
};

export type PurchaseOrderAdditionalCost = {
  id?: number;
  requisition_additional_cost_id?: number;
  credit_ledger_name?: string;
  name?: string;
  ledger_id?: number;
  // Costs added in the order form (web PurchaseOrderAdditionalCostsTab values).
  ledger_name?: string;
  ledger?: { id?: number; name?: string };
  currency_id?: number;
  currency?: Currency;
  currency_name?: string;
  exchange_rate?: number;
  reference?: string;
  amount?: number;
  vat_exempted?: boolean;
};

// GET /purchase_orders rows (list), GET /purchase_orders/{id} (document) and
// GET /purchase_orders/{id}/edit (form).
export type PurchaseOrder = {
  id: number;
  orderNo: string;
  order_date: string;
  date_required?: string | null;
  status?: string;
  reference?: string | null;
  requisitionNo?: string | null;
  remarks?: string | null;
  terms_of_payment?: string | null;
  currency_id?: number;
  currency?: Currency;
  exchange_rate?: number;
  stakeholder_id?: number | null;
  stakeholder?: Partial<Stakeholder> & { id?: number; name?: string };
  store?: { id: number; name?: string };
  instant_pay?: boolean;
  instant_receive?: boolean;
  credit_ledger?: { id: number; name?: string };
  cost_centers?: { id: number; name: string }[];
  purchase_order_items: PurchaseOrderItem[];
  additional_costs?: PurchaseOrderAdditionalCost[];
  paid_from?: { name?: string } | null;
  creator?: { name?: string };
  closures?: {
    id: number;
    datetime_closed: string;
    closing_remarks?: string | null;
    creator: { name?: string };
  }[];
  // List rows (web PurchaseOrderListItem / PurchaseOrderListItemAction).
  amount?: number;
  vat_amount?: number;
  billed?: boolean;
  unbilled_amount?: number;
  attachments_count?: number;
  requisition_attachments_count?: number;
  requisition_id?: number | null;
  requisition_approval_id?: number | null;
  has_payment_requisition?: boolean;
  // The open closure a re-open undoes (web CloseOrReopenForm closure_id).
  closure?: { id: number } | null;
};

// Web PurchasesOrdersList queryParams plus JumboRqList's page and limit.
export type PurchaseOrdersParams = {
  page: number;
  limit: number;
  keyword?: string;
  status?: string;
  billing_status?: string;
  cost_center_ids?: (number | string)[];
  from?: string | null;
  to?: string | null;
};

// Web CloseOrReopenForm values.
export type CloseOrReopenPayload = {
  id: number;
  closure_id: number | null;
  datetime_closed: string | null;
  datetime_reopened: string | null;
  remarks: string;
};

// GET /purchase_orders/{id}/grns-report (web PurchaseGrnsReportOnScreen / PDF / Excel).
export type PurchaseGrnsReceivedItem = {
  grnNo: string;
  date_received: string;
  quantity: number;
};

export type PurchaseGrnsReportItem = {
  id: number;
  quantity: number;
  product: { id?: number; name: string };
  measurement_unit?: { symbol?: string } | null;
  received_items: PurchaseGrnsReceivedItem[];
};

export type PurchaseGrnsReport = {
  id?: number;
  orderNo: string;
  order_date?: string;
  stakeholder?: { name?: string } | null;
  creator?: { name?: string } | null;
  purchase_order_items: PurchaseGrnsReportItem[];
};

// Web PurchaseOrderItemForm retrieveLastPrice params.
export type LastPriceParams = {
  stakeholder_id: number;
  product_id: number;
  as_at: string | null;
  currency_id: number;
  measurement_unit_id?: number | null;
};

type Message = { message?: string };

// live-repo purchase-services.js; the BFF routes rewrite to these backend paths.
export const purchaseOrdersApi = {
  // List rows carry no lines, so purchase_order_items defaults to []. The page numbers are
  // filled in when the backend only returns { data, total }.
  // Web: getList → /api/purchaseOrders → GET /purchase_orders.
  async list(params: PurchaseOrdersParams) {
    const { data } = await api.get<PageResult<PurchaseOrder>>('/purchase_orders', { params });
    return {
      ...data,
      data: (data.data ?? []).map((row) => ({
        ...row,
        purchase_order_items: row.purchase_order_items ?? [],
      })),
      current_page: data.current_page ?? params.page,
      last_page: data.last_page ?? Math.max(1, Math.ceil((data.total ?? 0) / params.limit)),
    };
  },

  // Web: orderDetails → /api/purchaseOrders/{id}/orderDetails → GET /purchase_orders/{id}.
  async show(id: number) {
    const { data } = await api.get<PurchaseOrder>(`/purchase_orders/${id}`);
    return data;
  },

  // Web: getEditComplements → /api/purchaseOrders/{id}/getEditComplements → GET /purchase_orders/{id}/edit.
  async editComplements(id: number) {
    const { data } = await api.get<PurchaseOrder>(`/purchase_orders/${id}/edit`);
    return data;
  },

  // Web: add → /api/purchaseOrders/add → POST /purchase_orders.
  async add(order: Record<string, unknown>) {
    const { data } = await api.post<Message>('/purchase_orders', order);
    return data;
  },

  // Web: update → /api/purchaseOrders/{id}/update → PUT /purchase_orders/{id}.
  async update(order: { id: number } & Record<string, unknown>) {
    const { data } = await api.put<Message>(`/purchase_orders/${order.id}`, order);
    return data;
  },

  // Web: delete → /api/purchaseOrders/{id}/delete → DELETE /purchase_orders/{id}.
  async remove(id: number) {
    const { data } = await api.delete<Message>(`/purchase_orders/${id}`);
    return data;
  },

  // Web: closeOrder → /api/purchaseOrders/{id}/closeOrder → POST /purchase_orders/{id}/close.
  async close(payload: CloseOrReopenPayload) {
    const { data } = await api.post<Message>(`/purchase_orders/${payload.id}/close`, payload);
    return data;
  },

  // Web: reOpenOrder → /api/purchaseOrders/{id}/reOpenOrder → PUT /purchase_orders/{id}/reopen.
  async reopen(payload: CloseOrReopenPayload) {
    const { data } = await api.put<Message>(`/purchase_orders/${payload.id}/reopen`, payload);
    return data;
  },

  // Web: PurchaseGrnsReport → /api/purchaseOrders/{id}/PurchaseGrnsReport → GET /purchase_orders/{id}/grns-report.
  async grnsReport(id: number) {
    const { data } = await api.get<PurchaseGrnsReport>(`/purchase_orders/${id}/grns-report`);
    return data;
  },

  // The price comes back in `message`.
  // Web: getLastPrice → /api/purchaseOrders/getLastPrice → GET /stakeholders/product-last-price/purchase.
  async lastPrice(params: LastPriceParams) {
    const { data } = await api.get<{ message?: number | string | null }>(
      '/stakeholders/product-last-price/purchase',
      { params }
    );
    return data;
  },
};
