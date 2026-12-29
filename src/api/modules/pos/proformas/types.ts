import type { Currency, Stakeholder } from '../../masters/types';

// Port of live-repo pos/proformaInvoices/ProformaType.tsx, plus the item fields the web
// list, documents (ProformaInvoicePDF / ProformaOnScreen) and sale form read.

export type ProformaCreator = { id: number; name: string; email: string; phone: string };

export type ProformaItemProduct = {
  id: number;
  name?: string;
  type?: string;
  description?: string | null;
  vat_exempted?: boolean;
  unit_symbol?: string;
  thumbnail?: string | null;
  main_photo?: { full_path?: string | null } | null;
};

export type ProformaItem = {
  id?: number;
  product_id: number;
  product?: ProformaItemProduct;
  product_type?: string;
  quantity: number;
  measurement_unit_id?: number | null;
  description?: string;
  measurement_unit?: { id: number; name?: string; symbol?: string; unit_symbol?: string } | null;
  // Set by the item form for lines added on this device (web unit_symbol).
  unit_symbol?: string | null;
  rate: number;
  store_id?: number;
  amount?: number;
  vat_amount?: number;
  // Web keeps the currency the selling-price lookup answered with on the line.
  currency_id?: number;
};

export type Proforma = {
  id?: number;
  proformaNo?: string;
  proforma_date: string;
  expiry_date?: string | null;
  amount?: number;
  vat_amount?: number;
  vat_percentage?: number;
  remarks?: string | null;
  currency_id?: number;
  currency: Currency;
  exchange_rate?: number;
  creator?: ProformaCreator;
  stakeholder?: Stakeholder;
  stakeholder_id?: number;
  items?: ProformaItem[];
  vat_registered?: boolean;
  reference?: string;
  sales_outlet_id?: number;
  attachments_count?: number;
};

// GET /proforma-invoice query (web ProformaInvoicesList queryParams + JumboRqList paging).
export type ProformaListParams = {
  page: number;
  limit: number;
  keyword?: string;
  sales_outlet_id?: number | string;
  from?: string | null;
  to?: string | null;
};

// One line of the payload web ProformaForm builds in orderTotalAmount().
export type ProformaPayloadItem = {
  product_id: number;
  description?: string;
  product_type?: string;
  quantity: number;
  measurement_unit_id?: number;
  rate: number;
  store_id?: number;
};

// The body web ProformaForm posts (its react-hook-form values).
export type ProformaPayload = {
  id?: number;
  proforma_date: string;
  expiry_date: string | null;
  currency_id: number;
  exchange_rate: number;
  vat_registered: boolean;
  vat_percentage: number;
  reference?: string;
  stakeholder_id: number;
  sales_outlet_id?: number | string;
  items: ProformaPayloadItem[];
  remarks?: string;
};

// GET /products/{id}/balances (web productServices.getStoreBalances), as the sale form reads it.
export type ProductStoreBalances = {
  stock_balances?: { store_id: number; cost_center_id?: number | null; balance: number }[];
};
