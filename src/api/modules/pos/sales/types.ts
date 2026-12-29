import type { Currency, Stakeholder } from '../../masters/types';

// Port of live-repo pos/counter/SalesOrderType.tsx (the sale shape every POS screen shares).
export type SaleDebitLedger = { id: number; name: string; ledger_group_id: number };

export type SaleItem = {
  id: number;
  product: { name: string; vat_exempted?: boolean };
  description?: string;
  quantity: number;
  rate: number;
  measurement_unit: { symbol: string };
  vat_exempted?: number;
};

export type SalesOrderStatus =
  'Complete' | 'Fulfilled' | 'Partially Fulfilled' | 'Over Fulfilled' | 'Pending' | 'Ordered';

export type SalesOrder = {
  id?: number;
  transaction_date: string;
  saleNo: string;
  reference: string | null;
  amount: number;
  created_at: string;
  currency: Currency;
  currency_id?: number;
  debit_ledger: SaleDebitLedger;
  asset_booking?: {
    id: number;
    code: string;
    start_at: string;
    end_at: string;
    asset_detail?: { id: number; code: string; product_item?: { identification: string } };
  } | null;
  exchange_rate: number;
  has_receipts: boolean;
  is_fully_paid: boolean;
  is_instant_sale: boolean;
  is_invoiceable: boolean;
  is_invoiced: boolean;
  creator?: { name: string };
  sales_outlet?: { name: string };
  sale_items?: SaleItem[];
  items?: SaleItem[];
  is_receiptable: boolean;
  payment_method: string;
  receiptable_amount: number;
  remarks: string | null;
  sales_person: string;
  stakeholder: Stakeholder;
  status: SalesOrderStatus;
  vat_amount: number;
  vat_percentage: number;
  // WEB-QUIRK: web types this as `null`, but screens branch on it being set (VFD-posted sale).
  vfd_receipt: unknown;
  attachments_count?: number;
};
