import { api } from '../../../../client';
import type { Stakeholder } from '../../../masters/types';
import type { DeliveryNoteInvoiceItems } from '../invoices/services';
import type { SaleItem } from '../types';

// Port of the dispatch (delivery note) functions in live-repo pos/pos-services.js. Their BFF
// routes live in src/app/api/pos/counter/ and forward to the /pos/delivery-note(s) and
// /pos/sale/{id} backend endpoints.

type Message = { message?: string };
type UnitSymbol = { symbol: string };

// A row of GET /pos/sale/{id}/delivery-notes (web SaleDeliveryNotes DeliveryNote).
export type SaleDeliveryNote = {
  id: number;
  deliveryNo: string;
  dispatch_date: string;
  dispatch_from: string;
  destination: string;
  driver_information?: string | null;
  vehicle_information?: string | null;
  remarks?: string | null;
  is_invoiced: boolean;
};

// An item of GET /pos/delivery-note/{id}.
export type DeliveryNoteItem = {
  product: {
    id: number;
    name: string;
    measurement_unit?: UnitSymbol;
    vat_exempted?: boolean | number;
  };
  sale_item: { id: number; measurement_unit?: UnitSymbol; undispatched_quantity: number };
  measurement_unit_id: number;
  measurement_unit?: UnitSymbol;
  quantity: number;
  store: { id: number; name: string };
};

// GET /pos/delivery-note/{id}: what DeliveryNotePDF, DispatchPDF and the edit form read.
export type DeliveryNoteDetails = SaleDeliveryNote & {
  sale_id: number;
  creator: { name: string };
  sale: { stakeholder: Stakeholder };
  items: DeliveryNoteItem[];
};

// The sale item fields SalesDispatchForm reads from GET /pos/sale/{id} (web passes them `as any`).
export type DispatchableSaleItem = SaleItem & {
  product_id: number;
  measurement_unit_id: number;
  undispatched_quantity: number;
};

// One row of the dispatch form, as web sends it in `items`.
export type DispatchItemPayload = {
  sale_item_id: number;
  product_id: number;
  product: {
    id: number;
    name: string;
    measurement_unit?: UnitSymbol;
    vat_exempted?: boolean | number;
  };
  measurement_unit_id: number;
  measurement_unit?: UnitSymbol;
  undispatched_quantity: number;
  quantity: number;
  rate?: number;
  available_balance: number | string;
  current_balance: number | string;
  store_id: number | null;
  store?: { id: number; name: string };
  vat_exempted?: number;
};

// Web SalesDispatchForm values (POST /pos/delivery-note, PUT /pos/delivery-note/{id}).
export type DispatchPayload = {
  sale_id: number;
  id?: number;
  dispatch_from: string;
  destination: string;
  vehicle_information?: string;
  driver_information?: string;
  remarks?: string;
  dispatch_date: string;
  items: DispatchItemPayload[];
};

// GET /pos/delivery-addresses (posSalesApi.addresses): web AddressSuggestions.
export type DeliveryAddressSuggestions = {
  sources: string[];
  destinations: string[];
  vehicles: string[];
  drivers: string[];
};

// GET /pos/sale/{id}/dispatch-report (web SalesDispatchReport / DispatchReportOnScreen).
export type DispatchReportDispatchedItem = {
  deliveryNo: string;
  dispatch_date: string;
  quantity: number;
  productId?: number | string;
  measurement_unit?: UnitSymbol;
};

export type DispatchReportItem = {
  id: number | string;
  product: { id: number | string; name: string };
  quantity: number;
  measurement_unit: UnitSymbol;
  dispatched_items: DispatchReportDispatchedItem[];
};

export type SaleDispatchReport = {
  saleNo: string;
  transaction_date: string;
  items: DispatchReportItem[];
  creator?: { name: string };
  stakeholder?: { name: string };
};

export const posDeliveryNotesApi = {
  // Web: saleDeliveryNotes → /api/pos/counter/{id}/saleDeliveryNotes →
  // GET /pos/sale/{id}/delivery-notes.
  async list(saleId: number) {
    const { data } = await api.get<SaleDeliveryNote[]>(`/pos/sale/${saleId}/delivery-notes`);
    return data ?? [];
  },

  // Web: deliveryNoteDetails → /api/pos/counter/{id}/deliveryNoteDetails →
  // GET /pos/delivery-note/{id}.
  async show(id: number) {
    const { data } = await api.get<DeliveryNoteDetails>(`/pos/delivery-note/${id}`);
    return data;
  },

  // Web: dispatchSale → /api/pos/counter/dispatchSale → POST /pos/delivery-note.
  async dispatch(payload: DispatchPayload) {
    const { data } = await api.post<Message>('/pos/delivery-note', payload);
    return data;
  },

  // Web: updateDeliveryNote → /api/pos/counter/{id}/updateDeliveryNote →
  // PUT /pos/delivery-note/{id}.
  async update(payload: DispatchPayload & { id: number }) {
    const { data } = await api.put<Message>(`/pos/delivery-note/${payload.id}`, payload);
    return data;
  },

  // Web: deleteDeliveryNote → /api/pos/counter/{id}/deleteDeliveryNote →
  // DELETE /pos/delivery-note/{id}.
  async remove(id: number) {
    const { data } = await api.delete<Message>(`/pos/delivery-note/${id}`);
    return data;
  },

  // Web: saleDispatchReport → /api/pos/counter/{id}/saleDispatchReport →
  // GET /pos/sale/{id}/dispatch-report.
  async dispatchReport(saleId: number) {
    const { data } = await api.get<SaleDispatchReport>(`/pos/sale/${saleId}/dispatch-report`);
    return data;
  },

  // Web: deliveryNotesSalesItems → /api/pos/counter/deliveryNotesSalesItems →
  // GET /pos/delivery-notes/invoice-items (the sale invoice form's delivery note lines).
  async invoiceItems(params: { delivery_note_ids: number[] } & Record<string, unknown>) {
    const { data } = await api.get<DeliveryNoteInvoiceItems[]>(
      '/pos/delivery-notes/invoice-items',
      { params }
    );
    return data ?? [];
  },
};
