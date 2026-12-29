import { api } from '../../../client';
import type { PageResult } from '../../masters/types';

// Port of live-repo procurement/grns/grn-services.js and the GRN calls in
// purchases/purchase-services.js. The BFF routes rewrite to these backend paths.

type GrnCurrency = { id: number; name?: string; code?: string; symbol?: string };

// A row of GET /stores/{id}/grns (web GrnsListItem).
export type StoreGrn = {
  id: number;
  grnNo: string;
  date_received: string;
  reference?: string | null;
  cost_centers?: { id: number; name: string }[];
};

// A row of GET /purchase_orders/{id}/grns (web PurchaseOrderGrns).
export type OrderGrn = {
  id: number;
  grnNo: string;
  date_received: string;
  reference?: string | null;
  store?: { id?: number; name?: string } | null;
  billed?: boolean;
  bill_id?: number | null;
  unbilled_amount?: number;
  vat_exempt_amount?: number;
};

export type GrnItem = {
  id?: number;
  purchase_order_item_id: number;
  quantity: number;
  rate: number;
  product: { id?: number; name: string };
  measurement_unit?: { symbol?: string } | null;
};

export type GrnAdditionalCost = {
  id?: number;
  name?: string;
  credit_ledger_name?: string;
  credit_ledger_id?: number | null;
  currency_id?: number;
  currency?: GrnCurrency | null;
  currency_name?: string;
  exchange_rate: number;
  amount: number;
  reference?: string | null;
  owed_to_supplier?: boolean;
  vat_exempted?: boolean;
};

// GET /grns/{id}: web grnDetails, read by GrnOnScreenPreview, GrnPDF and the edit form.
export type GrnDetails = {
  id: number;
  grnNo: string;
  date_received: string;
  reference?: string | null;
  remarks?: string | null;
  cost_factor: number;
  exchange_rate: number;
  currency: GrnCurrency;
  store: { id: number; name: string };
  order: {
    id?: number;
    orderNo?: string;
    stakeholder?: { name?: string } | null;
    cost_centers?: { id: number; name: string }[] | null;
  };
  cost_center?: { id: number; name: string } | null;
  creator?: { name?: string } | null;
  items: GrnItem[];
  additional_costs: GrnAdditionalCost[];
  change_cost_center?: boolean | number | null;
  destination_cost_center_id?: number | null;
  receivable_ledger_id?: number | null;
};

export type ReceivableOrderItem = {
  id: number;
  product: { id: number; name: string; type?: string };
  measurement_unit?: { id?: number; symbol?: string; allows_fractional?: boolean } | null;
  quantity: number;
  rate: number;
  unreceived_quantity: number;
  identifications?: (string | null)[];
};

export type ReceivableOrderCost = {
  id?: number;
  name?: string;
  credit_ledger_name?: string;
  ledger?: { id?: number; name?: string } | null;
  currency_id?: number;
  currency?: GrnCurrency | null;
  currency_name?: string;
  exchange_rate?: number;
  amount?: number;
  reference?: string | null;
  owed_to_supplier?: boolean;
  vat_exempted?: boolean;
};

// GET /purchase_orders/{id} as the receive form reads it (web purchaseServices.orderDetails).
export type ReceivableOrder = {
  id: number;
  orderNo: string;
  exchange_rate?: number;
  currency: GrnCurrency;
  cost_centers?: { id: number; name: string }[];
  purchase_order_items: ReceivableOrderItem[];
  additional_costs: ReceivableOrderCost[];
};

export type StoreGrnsParams = {
  store_id: number;
  page: number;
  limit: number;
  keyword?: string;
  type?: string;
  from?: string | null;
  to?: string | null;
};

type Message = { message?: string };

export const grnsApi = {
  // Web: getGrnsList → /api/stores/{id}/getGrnsList → GET /stores/{id}/grns.
  async storeGrns(params: StoreGrnsParams) {
    const { data } = await api.get<PageResult<StoreGrn>>(`/stores/${params.store_id}/grns`, {
      params,
    });
    // The page numbers are filled in when the backend only returns { data, total }.
    return {
      ...data,
      current_page: data.current_page ?? params.page,
      last_page: data.last_page ?? Math.max(1, Math.ceil((data.total ?? 0) / params.limit)),
    };
  },

  // Web: grnDetails → /api/grns/{id}/grnDetails → GET /grns/{id}.
  async details(id: number) {
    const { data } = await api.get<GrnDetails>(`/grns/${id}`);
    return data;
  },

  // Web: getPurchaseOrderGrns → /api/purchaseOrders/{id}/getPurchaseOrderGrns → GET /purchase_orders/{id}/grns.
  async orderGrns(orderId: number) {
    const { data } = await api.get<OrderGrn[]>(`/purchase_orders/${orderId}/grns`);
    return Array.isArray(data) ? data : [];
  },

  // Web: orderDetails → /api/purchaseOrders/{id}/orderDetails → GET /purchase_orders/{id}.
  async receivableOrder(orderId: number) {
    const { data } = await api.get<ReceivableOrder>(`/purchase_orders/${orderId}`);
    return data;
  },

  // Web: receive → /api/purchaseOrders/{id}/receive → POST /purchase_orders/{id}/receive.
  async receive(payload: { id: number } & Record<string, unknown>) {
    const { data } = await api.post<Message>(`/purchase_orders/${payload.id}/receive`, payload);
    return data;
  },

  // Web: editGrn → /api/grns/{id}/editGrn → PUT /grns/{id}.
  async update(grnId: number, payload: Record<string, unknown>) {
    const { data } = await api.put<Message>(`/grns/${grnId}`, payload);
    return data;
  },

  // Web: unReceiveOrderGrn → /api/purchaseOrders/{id}/unReceiveOrderGrn → DELETE /grns/{id}.
  async unreceive(grnId: number) {
    const { data } = await api.delete<Message>(`/grns/${grnId}`);
    return data;
  },
};
