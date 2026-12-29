import type { Id } from '../../../../../../../api/modules/masters/types';

// Shapes shared by SalesInvoiceAdjustment, SaleAdjustmentItemForm and SaleAdjustmentItemRow
// (live-repo invoice/saleAdjustment/form/*).

export type AdjustmentProduct = {
  id?: number;
  name: string;
  vat_exempted?: number | boolean;
  category?: { income_ledger_id?: number | null } | null;
};

export type AdjustmentUnit = { id?: Id; symbol?: string; name?: string };

// A line the note can adjust: a line of the invoice (creating), of the note (editing), or
// one added with the item form.
export type AdjustmentSourceItem = {
  id?: number;
  product?: AdjustmentProduct | null;
  product_id?: number | null;
  description?: string | null;
  complement_ledger_id?: number | null;
  measurement_unit?: AdjustmentUnit | string | null;
  measurement_unit_id?: Id | null;
  quantity: number;
  rate: number;
  vat_percentage?: number;
  isSelected?: boolean;
  isFromItemForm?: boolean;
};

// The invoice a new note adjusts (GET /accounts/customer-invoices/{id}) or the note being
// edited (GET /accounts/adjustment-notes-details/{type}/{id}).
export type AdjustmentFormSource = {
  id: number;
  invoiceNo?: string;
  voucherNo?: string;
  transaction_date: string;
  narration?: string | null;
  note_type?: string;
  corresponding_id?: number;
  currency?: { id?: Id; code?: string } | null;
  stakeholder?: { id?: Id } | null;
  cost_centers?: { id: Id }[] | null;
  items: AdjustmentSourceItem[];
};

// One row of the form's `items` (web FormData.items). Quantity is '' while a just-checked
// line waits for its new quantity.
export type AdjustmentRowValues = {
  product_id: number | null;
  measurement_unit_id: number | null;
  vat_percentage?: number;
  quantity: number | string;
  rate: number | string;
  description: string;
  complement_ledger_id: number | null;
  isSelected: boolean;
};

export type AdjustmentFormValues = {
  id?: number;
  narration: string;
  transaction_date: string;
  note_type: string;
  currency_id: Id;
  corresponding_to: string;
  corresponding_id?: number;
  stakeholder_id?: Id;
  cost_center_ids: Id[];
  items: AdjustmentRowValues[];
};

// The unit object of a line (web reads `item.measurement_unit?.id` / `.symbol`).
export const unitOf = (item?: AdjustmentSourceItem | null): AdjustmentUnit | null =>
  item && typeof item.measurement_unit === 'object' ? (item.measurement_unit ?? null) : null;

// Web productOptions: the distinct products of the lines.
export const productOptionsOf = (items: AdjustmentSourceItem[]) =>
  items
    .map((item) => item.product)
    .filter((product): product is AdjustmentProduct => !!product)
    .filter((product, index, self) => self.findIndex((p) => p.id === product.id) === index);

// Optional numeric id from a picker value ('' = none).
export const idOrNull = (value: string) => (value === '' ? null : Number(value));
