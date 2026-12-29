type OrgId = number | string | undefined;

// Query keys of Accounts > Customer Invoices: ['accounts', organizationId, 'customerInvoices', ...].
// Web used ['customer-invoices', params], ['customer-invoice-details', id] and
// ['fuel-voucher-invoice-details', id]; every web mutation invalidates ['customer-invoices'],
// which here is the `all` prefix (list and details). Receipts (S2) invalidate the same prefix.
export const customerInvoiceKeys = {
  all: (organizationId: OrgId) => ['accounts', organizationId, 'customerInvoices'],
  list: (organizationId: OrgId) => ['accounts', organizationId, 'customerInvoices', 'list'],
  details: (organizationId: OrgId, invoiceId: number) => [
    'accounts',
    organizationId,
    'customerInvoices',
    'details',
    invoiceId,
  ],
  fuelVoucherInvoice: (organizationId: OrgId, invoiceId: number) => [
    'accounts',
    organizationId,
    'customerInvoices',
    'fuelVoucherInvoice',
    invoiceId,
  ],
};
