import { api } from '../../../client';
import type { FuelVoucherInvoice } from '../../fuelStations/fuelVoucherInvoices/services';
import type { PageResult } from '../../masters/types';
import type { InvoiceDetails } from '../../pos/sales/invoices/services';
import type { TransactionCancellation, TransactionMessage } from '../transactions/types';

// Port of live-repo accounts/invoices/customerInvoice-services.js. Customer Invoices cover
// invoices raised from Sales, from Project Payment Claims (IPCs) and Fuel Voucher invoices.
// The pickers (InvoicePicker) read details and listByStakeholder too.

// ---- Port of live-repo accounts/customerInvoices/CustomerInvoiceType.ts ----------------------

export type CustomerInvoiceSource = {
  // 'Sale' for invoices raised from POS sales, 'ProjectPaymentClaim' for IPC invoices,
  // 'FuelVoucher' for batch invoices raised over fuel vouchers.
  type: 'Sale' | 'ProjectPaymentClaim' | 'FuelVoucher';
  no?: string | null;
};

export type CustomerInvoiceCurrency = {
  id?: number;
  code?: string;
  symbol?: string;
  name?: string;
};

export type CustomerInvoicePayingReceipt = {
  id: number;
  voucherNo?: string;
  reference?: string | null;
  narration?: string | null;
  transaction_date?: string;
  // The amount THIS receipt applied to this invoice, not necessarily the receipt's own total.
  amount: number;
  debit_ledger?: { id: number; name: string } | null;
  // Set when the receipt was later cancelled: it stays listed as history but no longer counts
  // towards the amount paid.
  cancelled_at?: string | null;
};

// A row of GET /accounts/customer-invoices.
export type CustomerInvoice = {
  id: number;
  // Fuel Voucher invoices are listed with Customer Invoices but are a separate record, so ids
  // can repeat across kinds; list_key is the unique one.
  kind?: 'customer_invoice' | 'fuel_voucher_invoice';
  list_key?: string;
  invoiceNo: string;
  transaction_date: string;
  due_date?: string | null;
  manually_paid_at?: string | null;
  // Set once the invoice is cancelled (its revenue and VAT are reversed; it stays on record).
  cancelled_at?: string | null;
  cancel_reason?: string | null;
  cancelled_by?: { id: number; name: string } | null;
  // False while receipts / vouchers settle it, a manual paid mark is set, a fiscal (VFD)
  // receipt exists, or it comes from a project claim.
  cancellable?: boolean;
  // Fuel Voucher invoices only: receipts are linked to it, so it can't be deleted.
  has_receipts?: boolean;
  internal_reference?: string | null;
  customer_reference?: string | null;
  stakeholder?: { id: number; name: string } | null;
  currency?: CustomerInvoiceCurrency | null;
  amount: number;
  adjustment_amount?: number;
  vat_amount: number;
  net_amount: number;
  paid_amount: number;
  unpaid_amount: number;
  receipts?: CustomerInvoicePayingReceipt[];
  source?: CustomerInvoiceSource | null;
};

export type CustomerInvoiceLine = {
  id?: number;
  // Invoices generated from an IPC carry 'deliverable' / 'adjustment' lines.
  kind?: 'deliverable' | 'adjustment';
  description?: string | null;
  code?: string | null;
  product?: { name?: string } | null;
  // An object on most lines; web reads only its symbol.
  measurement_unit?: { name?: string; symbol?: string } | string | null;
  quantity?: number | null;
  rate?: number | null;
  amount?: number | null;
  vat_amount?: number | null;
  adjustment_type?: 'addition' | 'deduction' | string;
};

// A journal voucher that settled part of the invoice (e.g. withholding tax).
export type CustomerInvoiceJournalVoucher = {
  id: number;
  voucherNo?: string;
  reference?: string | null;
  narration?: string | null;
  transaction_date?: string;
  amount: number;
  cancelled_at?: string | null;
};

// The invoice's customer as the document prints it (web DocumentStakeholders).
export type CustomerInvoiceCustomer = {
  id: number;
  name: string;
  tin?: string | null;
  vrn?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
};

// GET /accounts/customer-invoices/{id} as CustomerInvoiceOnScreenPreview and CustomerInvoicePDF
// read it.
export type CustomerInvoiceDetails = Omit<CustomerInvoice, 'stakeholder' | 'source'> & {
  narration?: string | null;
  terms_and_instructions?: string | null;
  creator?: { name?: string } | null;
  stakeholder?: CustomerInvoiceCustomer | null;
  items?: CustomerInvoiceLine[];
  journal_vouchers?: CustomerInvoiceJournalVoucher[];
  // Set once the invoice is fiscalised (the PDF heading becomes TAX INVOICE).
  vfd_receipt?: unknown;
  // Invoices generated from a Project Payment Claim.
  source?: { claimNo?: string | null; project?: { name?: string } | null } | null;
};

export type CustomerInvoicesListParams = {
  page?: number;
  limit?: number;
  keyword?: string;
  source?: string;
  from?: string | null;
  to?: string | null;
} & Record<string, unknown>;

export const customerInvoicesApi = {
  // Web: getList → /api/accountsAndFinance/customerInvoices → GET /accounts/customer-invoices.
  async list<T = CustomerInvoice>({
    page = 1,
    limit = 20,
    ...params
  }: CustomerInvoicesListParams = {}) {
    const { data } = await api.get<PageResult<T>>('/accounts/customer-invoices', {
      params: { page, limit, ...params },
    });
    return data;
  },

  // Customer Invoices for a given customer (InvoicePicker, mirroring purchase bills'
  // listByStakeholder).
  // Web: listByStakeholder → /api/masters/stakeholders/{id}/customer-invoices → GET /stakeholders/{id}/customer-invoices.
  async listByStakeholder<T = Record<string, unknown>>(
    stakeholderId: number,
    params: Record<string, unknown> = {}
  ) {
    const { data } = await api.get<T>(`/stakeholders/${stakeholderId}/customer-invoices`, {
      params,
    });
    return data;
  },

  // The same backend call the POS invoice screens make (posSaleInvoicesApi.details); the
  // Customer Invoices screens read it as CustomerInvoiceDetails.
  // Web: details → /api/pos/counter/{id}/invoiceDetails → GET /accounts/customer-invoices/{id}.
  async details<T = InvoiceDetails>(id: number) {
    const { data } = await api.get<T>(`/accounts/customer-invoices/${id}`);
    return data;
  },

  // Manual override for the Due Invoices card: removes an invoice settled through a Receipt that
  // was never linked through InvoicePicker.
  // Web: markPaid → /api/pos/counter/{id}/markInvoicePaid → POST /accounts/customer-invoices/{id}/mark-paid.
  async markPaid(id: number) {
    const { data } = await api.post<TransactionMessage>(
      `/accounts/customer-invoices/${id}/mark-paid`
    );
    return data;
  },

  // Web: unmarkPaid → /api/pos/counter/{id}/unmarkInvoicePaid → POST /accounts/customer-invoices/{id}/unmark-paid.
  async unmarkPaid(id: number) {
    const { data } = await api.post<TransactionMessage>(
      `/accounts/customer-invoices/${id}/unmark-paid`
    );
    return data;
  },

  // Reverses the invoice's revenue and VAT journals with offsetting entries; nothing is deleted.
  // Web: cancel → /api/pos/counter/{id}/cancelInvoice → POST /accounts/customer-invoices/{id}/cancel.
  async cancel(id: number, body: TransactionCancellation) {
    const { data } = await api.post<TransactionMessage>(
      `/accounts/customer-invoices/${id}/cancel`,
      body
    );
    return data;
  },

  // Web: reverseCancellation → /api/pos/counter/{id}/reverseInvoiceCancellation → POST /accounts/customer-invoices/{id}/reverse-cancellation.
  async reverseCancellation(id: number) {
    const { data } = await api.post<TransactionMessage>(
      `/accounts/customer-invoices/${id}/reverse-cancellation`
    );
    return data;
  },

  // Fuel Voucher invoices share the list but live in their own table.
  // Web: fuelVoucherInvoiceDetails → /api/accountsAndFinance/customerInvoices/fuelVoucherInvoices/{id} → GET /accounts/customer-invoices/fuel-voucher-invoices/{id}.
  async fuelVoucherInvoiceDetails<T = FuelVoucherInvoice>(id: number) {
    const { data } = await api.get<T>(`/accounts/customer-invoices/fuel-voucher-invoices/${id}`);
    return data;
  },

  // Web: markFuelVoucherInvoicePaid → /api/accountsAndFinance/customerInvoices/fuelVoucherInvoices/{id}/markPaid → POST /accounts/customer-invoices/fuel-voucher-invoices/{id}/mark-paid.
  async markFuelVoucherInvoicePaid(id: number) {
    const { data } = await api.post<TransactionMessage>(
      `/accounts/customer-invoices/fuel-voucher-invoices/${id}/mark-paid`
    );
    return data;
  },

  // Web: unmarkFuelVoucherInvoicePaid → /api/accountsAndFinance/customerInvoices/fuelVoucherInvoices/{id}/unmarkPaid → POST /accounts/customer-invoices/fuel-voucher-invoices/{id}/unmark-paid.
  async unmarkFuelVoucherInvoicePaid(id: number) {
    const { data } = await api.post<TransactionMessage>(
      `/accounts/customer-invoices/fuel-voucher-invoices/${id}/unmark-paid`
    );
    return data;
  },
};
