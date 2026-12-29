import { api } from '../../../../client';
import type { CostCenter, Currency, Id, Stakeholder } from '../../../masters/types';

// Port of the invoice-adjustment (debit/credit note) functions in live-repo
// pos/pos-services.js. Their BFF routes live in src/app/api/pos/counter/ and
// src/app/api/accountsAndFinance/transactions/[type]/[id]/ and forward to the
// /accounts adjustment-note endpoints copied below.

export type AdjustmentNoteType = 'debit' | 'credit';

// One row of GET /accounts/relatable-adjustment-notes/sale/{id} (live-repo SaleAdjustments.tsx).
export type SaleAdjustment = {
  id: number;
  adjustmentableNo: string;
  transaction_date: string;
  type: AdjustmentNoteType;
  narration?: string | null;
  // WEB-QUIRK: web reads `VoucherNo` (capital V) for the view tooltip.
  VoucherNo?: number | string;
  amount: number;
  currency: Pick<Currency, 'code'> & Partial<Currency>;
};

// A line of an adjustment note (and of the invoice it adjusts, once loaded into the form).
export type AdjustmentItem = {
  id?: number;
  product?: {
    id: number;
    name: string;
    vat_exempted?: number | boolean;
    category?: { income_ledger_id?: number | null } | null;
  } | null;
  product_id?: number | null;
  description?: string | null;
  measurement_unit?: { id?: number; symbol?: string; name?: string } | string | null;
  measurement_unit_id?: number | null;
  quantity: number;
  rate: number;
  vat_amount?: number;
  vat_percentage?: number;
  vat_exempted?: number;
  complement_ledger_id?: number | null;
};

// GET /accounts/adjustment-notes-details/{type}/{id}.
export type AdjustmentDetails = {
  id: number;
  voucherNo: string;
  note_type: AdjustmentNoteType;
  transaction_date: string;
  // WEB-QUIRK: AdjustmentOnScreen prints this date while AdjustmentPDF prints transaction_date.
  adjustment_date?: string;
  narration: string;
  corresponding_to?: string;
  corresponding_id: number;
  currency: Pick<Currency, 'id' | 'code'> & Partial<Currency>;
  stakeholder: Pick<Stakeholder, 'id'> & Partial<Stakeholder>;
  cost_centers: Pick<CostCenter, 'id' | 'name'>[];
  items: AdjustmentItem[];
  creator: { name: string };
};

// SalesInvoiceAdjustment's payload (POST to create, PUT with the id to update).
export type AdjustmentPayload = {
  id?: number;
  narration: string;
  transaction_date: string;
  note_type: string;
  currency_id: Id;
  corresponding_to: string;
  corresponding_id?: number;
  stakeholder_id?: Id;
  cost_center_ids: Id[];
  items: {
    id?: number;
    complement_ledger_id: number | null;
    product_id: number | null;
    measurement_unit_id?: Id | null;
    quantity: number;
    rate: number;
    vat_percentage?: number;
    description: string;
  }[];
};

type MessageResponse = { message?: string };

export const posSaleAdjustmentsApi = {
  // Web: saleRelatableAdjustments → /api/pos/counter/{id}/saleRelatableAdjustments →
  // GET /accounts/relatable-adjustment-notes/sale/{id}.
  async listForSale(saleId: number) {
    const { data } = await api.get<SaleAdjustment[]>(
      `/accounts/relatable-adjustment-notes/sale/${saleId}`
    );
    return data ?? [];
  },

  // Web: invoiceAdjustmentDetails(id, type) →
  // /api/accountsAndFinance/transactions/{type}/{id}/invoiceAdjustmentDetails →
  // GET /accounts/adjustment-notes-details/{type}/{id}.
  async details(id: number, type: AdjustmentNoteType) {
    const { data } = await api.get<AdjustmentDetails>(
      `/accounts/adjustment-notes-details/${type}/${id}`
    );
    return data;
  },

  // Web: invoiceAdjustment → /api/pos/counter/invoiceAdjustment → POST /accounts/adjustment-notes.
  async create(adjustment: AdjustmentPayload) {
    const { data } = await api.post<MessageResponse>('/accounts/adjustment-notes', adjustment);
    return data;
  },

  // Web: updateInvoiceAdjustment →
  // /api/accountsAndFinance/transactions/{note_type}/{id}/updateInvoiceAdjustment →
  // PUT /accounts/adjustment-notes/{type}/{id}.
  async update(adjustment: AdjustmentPayload & { id: number }) {
    const { data } = await api.put<MessageResponse>(
      `/accounts/adjustment-notes/${adjustment.note_type}/${adjustment.id}`,
      adjustment
    );
    return data;
  },

  // Web: deleteSaleInvoiceAdjustment({ id, type }) →
  // /api/accountsAndFinance/transactions/{type}/{id}/deleteSaleInvoiceAdjustment →
  // DELETE /accounts/adjustment-notes/{type}/{id}.
  async remove({ id, type }: { id: number; type: string }) {
    const { data } = await api.delete<MessageResponse>(`/accounts/adjustment-notes/${type}/${id}`);
    return data;
  },
};
