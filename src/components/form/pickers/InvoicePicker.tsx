import { keepPreviousData, useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { View } from 'react-native';
import { customerInvoicesApi } from '../../../api/modules/accounts/customerInvoices/services';
import { useAuth } from '../../../auth/AuthProvider';
import { dictionary } from '../../../i18n';
import { customerInvoiceKeys } from '../../../screens/accounts/customerInvoices/customerInvoiceQueries';
import { readableDate } from '../../../screens/dashboard/format';
import PickerField, { searchKeyword, useDebouncedValue } from './PickerField';
import { usePickerParties, usePickerStakeholder } from './usePickerStakeholder';

// Port of live-repo shared/pickers/InvoicePicker.tsx: a Customer Invoice picker, optionally
// narrowed to a known customer. Invoices are only listable per stakeholder, so without one it is
// a two-step Customer -> Invoice picker (mirrors BillPicker). Users: TransactionItemForm
// (receipts, 'invoice' lines) and the journal item form.

export interface InvoiceOption {
  id: number;
  // Fuel Voucher invoices are listed with Customer Invoices but are a separate record, so an id
  // alone doesn't identify an option: id + kind does.
  kind?: 'customer_invoice' | 'fuel_voucher_invoice';
  invoiceNo: string;
  transaction_date?: string;
  due_date?: string | null;
  net_amount?: number;
  paid_amount?: number;
  unpaid_amount?: number;
  // Any other fields the backend sends.
  [key: string]: unknown;
  stakeholder?: { id: number; name: string } | null;
}

export type InvoicePickerProps = {
  value?: InvoiceOption | null;
  onChange: (invoice: InvoiceOption | null) => void;
  label?: string;
  frontError?: { message?: string } | null;
  // Locks the customer; otherwise the picker asks for one first.
  stakeholder?: { id: number; name: string } | null;
  // Invoices raised in this currency.
  currencyId?: number | null;
  // The document's selected cost centers narrow the list (Receipts).
  costCenterIds?: number[] | null;
  // Hides fully settled invoices; the selected one always stays in the list.
  onlyUnpaid?: boolean;
  disabled?: boolean;
};

type InvoicesResponse = InvoiceOption[] | { data?: InvoiceOption[] };

const invoiceKind = (invoice: InvoiceOption) => invoice.kind ?? 'customer_invoice';
const invoiceKey = (invoice: InvoiceOption) => `${invoiceKind(invoice)}-${invoice.id}`;

const sameInvoice = (a?: InvoiceOption | null, b?: InvoiceOption | null) =>
  !!a && !!b && a.id === b.id && invoiceKind(a) === invoiceKind(b);

// Web getOptionLabel.
function invoiceLabel(invoice: InvoiceOption) {
  if (!invoice.invoiceNo) return '';
  const amount = Number(invoice.unpaid_amount ?? invoice.net_amount ?? 0);
  return `${invoice.invoiceNo} (${readableDate(invoice.transaction_date, false)} - ${amount.toLocaleString()})`;
}

export default function InvoicePicker({
  value = null,
  onChange,
  label = dictionary.accounts.forms.transactions.itemForm.labels.invoice,
  frontError = null,
  stakeholder = null,
  currencyId = null,
  costCenterIds = null,
  onlyUnpaid = true,
  disabled = false,
}: InvoicePickerProps) {
  const t = dictionary.accountsExtra.transactions.pickers;
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;

  const [customer, setCustomer] = usePickerStakeholder(stakeholder, value?.stakeholder);
  const customerId = customer?.id ?? null;

  // Typing searches the customer's invoices on the server (invoice no., references, narration),
  // so an invoice beyond the first page is still reachable.
  const [searchText, setSearchText] = useState('');
  const keyword = searchKeyword(useDebouncedValue(searchText));

  // ---- Queries ----

  // Editing a saved line only gives {id, invoiceNo}: resolve the invoice once so the customer
  // step can be preselected. Fuel Voucher invoices can't be resolved through this endpoint.
  const resolveQuery = useQuery({
    queryKey: customerInvoiceKeys.details(organizationId, value?.id ?? 0),
    queryFn: () => customerInvoicesApi.details(value?.id as number),
    enabled: !!value?.id && !customerId && value?.kind !== 'fuel_voucher_invoice',
  });
  const resolvedCustomer = resolveQuery.data?.stakeholder ?? null;
  if (resolvedCustomer && !customer) {
    setCustomer({ id: Number(resolvedCustomer.id), name: resolvedCustomer.name });
  }

  const customers = usePickerParties('customers', !stakeholder);

  const costCenterKey = (costCenterIds ?? []).join(',');
  const invoicesQuery = useQuery({
    queryKey: [
      ...customerInvoiceKeys.all(organizationId),
      'picker',
      customerId,
      currencyId,
      costCenterKey,
      onlyUnpaid,
      keyword,
    ],
    queryFn: () =>
      customerInvoicesApi.listByStakeholder<InvoicesResponse>(customerId as number, {
        currency_id: currencyId,
        cost_center_ids: costCenterIds?.length ? costCenterIds : undefined,
        only_unpaid: onlyUnpaid ? 1 : undefined,
        keyword: keyword || undefined,
      }),
    enabled: !!customerId,
    // Keep the previous options on screen while a new search loads.
    placeholderData: keepPreviousData,
  });

  const response = invoicesQuery.data;
  const invoices = Array.isArray(response) ? response : (response?.data ?? []);
  const options =
    value && !invoices.some((invoice) => sameInvoice(invoice, value))
      ? [value, ...invoices]
      : invoices;

  // ---- Handlers ----

  const selectCustomer = (key: string | null) => {
    if (key === (customerId === null ? null : String(customerId))) return;
    setCustomer(customers.parties.find((party) => String(party.id) === key) ?? null);
    onChange(null);
  };

  const selectInvoice = (key: string | null) => {
    onChange(
      key === null ? null : (options.find((invoice) => invoiceKey(invoice) === key) ?? null)
    );
  };

  return (
    <View>
      {!stakeholder ? (
        <PickerField
          label={t.customer}
          options={customers.options}
          selectedKey={customerId === null ? null : String(customerId)}
          selectedLabel={customer?.name}
          onSelect={selectCustomer}
          loading={customers.isFetching}
          disabled={disabled}
        />
      ) : null}

      <PickerField
        label={label}
        options={options.map((invoice) => ({
          key: invoiceKey(invoice),
          label: invoiceLabel(invoice),
        }))}
        selectedKey={value ? invoiceKey(value) : null}
        selectedLabel={value ? invoiceLabel(value) : ''}
        onSelect={selectInvoice}
        onSearchChange={setSearchText}
        loading={invoicesQuery.isFetching}
        disabled={disabled || !customerId}
        error={frontError?.message}
      />
    </View>
  );
}
