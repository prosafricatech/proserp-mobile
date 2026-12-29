import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { purchaseOrdersApi } from '../../../api/modules/procurement/purchaseOrders/services';
import { requisitionsApi } from '../../../api/modules/processApproval/requisitions/services';
import { useAuth } from '../../../auth/AuthProvider';
import { dictionary } from '../../../i18n';
import { purchaseOrderKeys } from '../../../screens/procurement/purchases/purchaseOrderQueries';
import { readableDate } from '../../../screens/dashboard/format';
import PickerField, { searchKeyword, useDebouncedValue } from './PickerField';

// Port of live-repo shared/pickers/PurchaseOrderPicker.tsx. With `ledgerId` the results are the
// ledger's supplier orders (and currency, if given) from the related-transactions endpoint
// Payment Requisitions use, each showing its unpaid (unapproved) balance. Without it, a search
// over GET /purchase_orders. Users: TransactionItemForm (payments, 'purchase' lines).

export interface PurchaseOrderOption {
  id: number;
  orderNo: string;
  order_date?: string;
  amount?: number;
  vat_amount?: number;
  total_amount?: number;
  approved_payment_amount?: number;
  unapproved_amount?: number;
  currency?: { id?: number; code?: string } | null;
  stakeholder?: { id: number; name: string } | null;
  // Any other fields the backend sends.
  [key: string]: unknown;
}

export type PurchaseOrderPickerProps = {
  value?: PurchaseOrderOption | null;
  onChange: (order: PurchaseOrderOption | null) => void;
  label?: string;
  frontError?: { message?: string } | null;
  // With a ledger, lists the ledger's related purchase transactions instead of searching orders.
  ledgerId?: number | null;
  currencyId?: number | null;
  disabled?: boolean;
};

// Web formatAmount.
function formatAmount(amount: number | undefined, code?: string) {
  const value = Number(amount ?? 0);
  if (!code) return value.toLocaleString();
  try {
    return value.toLocaleString('en-US', { style: 'currency', currency: code });
  } catch {
    return `${code} ${value.toLocaleString()}`;
  }
}

// Web getOptionLabel: the unpaid balance in ledger mode, the supplier in search mode.
function orderLabel(order: PurchaseOrderOption, ledgerMode: boolean) {
  if (!order.orderNo) return '';
  const date = readableDate(order.order_date, false);
  if (ledgerMode) {
    return `${order.orderNo} (${date} - ${formatAmount(order.unapproved_amount, order.currency?.code)})`;
  }
  const supplier = order.stakeholder?.name ? ` - ${order.stakeholder.name}` : '';
  return `${order.orderNo}${supplier} (${date})`;
}

export default function PurchaseOrderPicker({
  value = null,
  onChange,
  label = dictionary.accounts.forms.transactions.itemForm.labels.purchaseOrder,
  frontError = null,
  ledgerId = null,
  currencyId = null,
  disabled = false,
}: PurchaseOrderPickerProps) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const ledgerMode = !!ledgerId;

  const [searchText, setSearchText] = useState('');
  const keyword = searchKeyword(useDebouncedValue(searchText));

  // ---- Queries ----

  // Web purchaseServices.getList({ keyword, limit: 20 }).
  const searchQuery = useQuery({
    queryKey: [...purchaseOrderKeys.all(organizationId), 'picker', keyword],
    queryFn: () => purchaseOrdersApi.list({ page: 1, limit: 20, keyword }),
    enabled: !ledgerMode,
  });

  const relatedQuery = useQuery({
    queryKey: [...purchaseOrderKeys.all(organizationId), 'picker', 'related', ledgerId, currencyId],
    queryFn: () =>
      requisitionsApi.relatedTransactions({
        ledger_id: ledgerId as number,
        type: 'purchase',
        currency_id: currencyId ?? undefined,
        payment_status: 'partially_and_not_approved',
      }),
    enabled: ledgerMode,
  });

  const orders = (
    ledgerMode ? (relatedQuery.data ?? []) : (searchQuery.data?.data ?? [])
  ) as PurchaseOrderOption[];
  const options =
    value && !orders.some((order) => order.id === value.id) ? [value, ...orders] : orders;
  const isFetching = ledgerMode ? relatedQuery.isFetching : searchQuery.isFetching;

  const selectOrder = (key: string | null) => {
    onChange(key === null ? null : (options.find((order) => String(order.id) === key) ?? null));
  };

  return (
    <PickerField
      label={label}
      options={options.map((order) => ({
        key: String(order.id),
        label: orderLabel(order, ledgerMode),
      }))}
      selectedKey={value ? String(value.id) : null}
      selectedLabel={value ? orderLabel(value, ledgerMode) : ''}
      onSelect={selectOrder}
      // Ledger mode lists everything the ledger has and filters on the device, like web.
      onSearchChange={ledgerMode ? undefined : setSearchText}
      loading={isFetching}
      disabled={disabled}
      error={frontError?.message}
    />
  );
}
