import { api } from '../../../client';

// Port of the Fuel Voucher invoice calls of live-repo fuelStation/fuelStationServices.js. A
// Fuel Voucher invoice bills a customer for the fuel vouchers issued to it over a period; it is
// listed (and paid, viewed and deleted) with the Accounts > Customer Invoices.

// A fuel voucher not yet invoiced, and a line of an invoice (the voucher it bills).
export type FuelVoucherLine = {
  id: number;
  date: string;
  voucherNo: string;
  station?: string | null;
  product: string;
  product_id?: number | null;
  reference?: string | null;
  narration?: string | null;
  quantity: number;
  unit?: string | null;
  price: number;
  amount: number;
};

// A receipt linked to the invoice (FuelVoucherInvoicePaymentsPanel and the PDF receipts table).
export type FuelVoucherInvoiceReceipt = {
  id: number;
  voucherNo?: string;
  transaction_date?: string;
  reference?: string | null;
  narration?: string | null;
  // The amount THIS receipt applied to the invoice.
  amount: number;
  debit_ledger?: { id: number; name: string } | null;
  cancelled_at?: string | null;
};

// The customer as the invoice document prints it (web DocumentStakeholders).
export type FuelVoucherInvoiceCustomer = {
  id: number;
  name: string;
  tin?: string | null;
  vrn?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
};

// FuelVoucherInvoiceController::show(), also returned by the create call.
export type FuelVoucherInvoice = {
  id: number;
  invoice_no: string;
  invoice_date: string;
  due_date?: string | null;
  from_date?: string | null;
  to_date?: string | null;
  internal_reference?: string | null;
  customer_reference?: string | null;
  terms_and_instructions?: string | null;
  narration?: string | null;
  stakeholder?: FuelVoucherInvoiceCustomer | null;
  currency?: { id?: number; code?: string } | null;
  lines: FuelVoucherLine[];
  total: number;
  paid_amount: number;
  unpaid_amount: number;
  manually_paid_at?: string | null;
  receipts?: FuelVoucherInvoiceReceipt[];
  creator?: { name?: string } | null;
};

// FuelVoucherInvoices createInvoice body.
export type FuelVoucherInvoicePayload = {
  stakeholder_id: number;
  voucher_ids: number[];
  invoice_date: string;
  due_date: string | null;
  from_date: string;
  to_date: string;
  internal_reference: string | null;
  customer_reference: string | null;
  terms_and_instructions: string | null;
  narration: string | null;
};

export type UninvoicedVouchersParams = {
  stakeholder_id: number;
  station_id?: number;
  from: string;
  to: string;
};

export const fuelVoucherInvoicesApi = {
  // Web: uninvoicedFuelVouchers → /api/fuelStations/fuelVoucherInvoices/uninvoicedVouchers → GET /fuel-stations/fuel-voucher-invoices/uninvoiced-vouchers.
  async uninvoicedVouchers(params: UninvoicedVouchersParams) {
    const { data } = await api.get<FuelVoucherLine[]>(
      '/fuel-stations/fuel-voucher-invoices/uninvoiced-vouchers',
      { params }
    );
    return data;
  },

  // Web: createFuelVoucherInvoice → /api/fuelStations/fuelVoucherInvoices → POST /fuel-stations/fuel-voucher-invoices.
  async create(payload: FuelVoucherInvoicePayload) {
    const { data } = await api.post<FuelVoucherInvoice>(
      '/fuel-stations/fuel-voucher-invoices',
      payload
    );
    return data;
  },

  // Only allowed while no receipt is linked; its vouchers can then be invoiced again.
  // Web: deleteFuelVoucherInvoice → /api/fuelStations/fuelVoucherInvoices/{id} → DELETE /fuel-stations/fuel-voucher-invoices/{id}.
  async remove(id: number) {
    const { data } = await api.delete<{ message?: string }>(
      `/fuel-stations/fuel-voucher-invoices/${id}`
    );
    return data;
  },
};
