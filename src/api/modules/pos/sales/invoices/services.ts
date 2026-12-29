import { api } from '../../../../client';
import type { CostCenter, Currency, Stakeholder } from '../../../masters/types';

// Port of the sale-invoice functions in live-repo pos/pos-services.js. Their BFF routes live in
// src/app/api/pos/counter/ and forward to the /accounts customer-invoice endpoints and the
// /pos sale endpoints copied below.

// One row of the sale's Invoices tab (live-repo SaleInvoices.tsx `Invoice`).
export type SaleInvoice = {
  id: number;
  invoiceNo: string;
  transaction_date: string;
  internal_reference?: string | null;
  customer_reference?: string | null;
  narration?: string | null;
  // null until the invoice is posted to TRA VFD; web hides edit/adjust/delete once set.
  vfd_receipt: unknown;
};

export type VfdReceipt = {
  verification_url: string;
  verification_code: string;
  receipt_date: string;
  receipt_time: string;
};

// A line of GET /accounts/customer-invoices/{id} (InvoicePDF, SalesInvoiceEditForm and the
// adjustment form read these fields).
export type InvoiceItem = {
  id: number;
  product: {
    id?: number;
    name: string;
    vat_exempted?: number | boolean;
    category?: { income_ledger_id?: number | null } | null;
  } | null;
  description?: string | null;
  measurement_unit?: { id?: number; symbol?: string } | string | null;
  quantity: number;
  rate: number;
  vat_amount: number;
  vat_exempted?: number;
  vat_percentage?: number;
};

export type InvoiceDetails = {
  id: number;
  invoiceNo: string;
  transaction_date: string;
  due_date?: string | null;
  internal_reference?: string | null;
  customer_reference?: string | null;
  narration?: string | null;
  terms_and_instructions?: string | null;
  amount: number;
  currency: Pick<Currency, 'id' | 'code'> & Partial<Currency>;
  items: InvoiceItem[];
  vfd_receipt?: VfdReceipt | null;
  creator: { name: string };
  stakeholder: Stakeholder;
  cost_centers?: Pick<CostCenter, 'id' | 'name'>[];
};

// A line of GET /pos/delivery-notes/invoice-items (posDeliveryNotesApi.invoiceItems), as the
// invoice form reads it.
export type DeliveryNoteInvoiceItem = {
  product?: { name: string; vat_exempted?: number | boolean } | null;
  product_name?: string;
  description?: string | null;
  measurement_unit?: { symbol: string } | null;
  unit?: string;
  quantity: number;
  rate: number;
  [key: string]: unknown;
};

export type DeliveryNoteInvoiceItems = {
  id: number;
  deliveryNo: string;
  items?: DeliveryNoteInvoiceItem[];
};

// SaleInvoiceForm's react-hook-form values, sent as they are (web posts the form data).
export type InvoiceSalePayload = {
  id: number;
  is_instant_sale: boolean;
  internal_reference: string;
  vat_percentage?: number;
  customer_reference: string;
  delivery_note_ids: number[];
  narration: string;
  is_tax_invoice: boolean;
  transaction_date: string;
  due_date?: string;
  terms_and_instructions?: string;
};

// SalesInvoiceEditForm's values.
export type InvoiceUpdatePayload = {
  id: number;
  internal_reference?: string | null;
  customer_reference?: string | null;
  narration?: string | null;
  terms_and_instructions?: string | null;
  transaction_date: string;
  due_date: string;
};

type MessageResponse = { message?: string };

export const posSaleInvoicesApi = {
  // Web: saleInvoices → /api/pos/counter/{id}/saleInvoices → GET /pos/sale/{id}/invoices.
  async list(saleId: number) {
    const { data } = await api.get<SaleInvoice[]>(`/pos/sale/${saleId}/invoices`);
    return data ?? [];
  },

  // Web: invoiceDetails → /api/pos/counter/{id}/invoiceDetails →
  // GET /accounts/customer-invoices/{id}.
  async details(id: number) {
    const { data } = await api.get<InvoiceDetails>(`/accounts/customer-invoices/${id}`);
    return data;
  },

  // Web: invoiceSale → /api/pos/counter/{id}/invoiceSale → POST /accounts/invoice-sale/{id}.
  async create(invoice: InvoiceSalePayload) {
    const { data } = await api.post<MessageResponse>(
      `/accounts/invoice-sale/${invoice.id}`,
      invoice
    );
    return data;
  },

  // Web: updateInvoice → /api/pos/counter/{id}/updateInvoice →
  // PUT /accounts/customer-invoices/{id}.
  async update(invoice: InvoiceUpdatePayload) {
    const { data } = await api.put<MessageResponse>(
      `/accounts/customer-invoices/${invoice.id}`,
      invoice
    );
    return data;
  },

  // Web: deleteInvoice → /api/pos/counter/{id}/deleteInvoice →
  // DELETE /accounts/customer-invoices/{id}.
  async remove(id: number) {
    const { data } = await api.delete<MessageResponse>(`/accounts/customer-invoices/${id}`);
    return data;
  },
};
