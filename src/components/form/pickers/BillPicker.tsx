import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { View } from 'react-native';
import { purchaseBillsApi } from '../../../api/modules/procurement/purchaseBills/services';
import { useAuth } from '../../../auth/AuthProvider';
import { dictionary, format } from '../../../i18n';
import { purchaseBillKeys } from '../../../screens/procurement/grns/grnQueries';
import { readableDate } from '../../../screens/dashboard/format';
import PickerField from './PickerField';
import { usePickerParties, usePickerStakeholder } from './usePickerStakeholder';

// Port of live-repo shared/pickers/BillPicker.tsx: a Bill (purchase invoice) picker, optionally
// narrowed to a known supplier. Bills are only listable per stakeholder, so without one it is a
// two-step Supplier -> Bill picker. Users: TransactionItemForm (payments, 'bill' lines) and the
// requisition ledger item form.

export interface BillOption {
  id: number;
  invoiceNo: string;
  transaction_date?: string;
  amount?: number;
  vat_amount?: number;
  net_amount?: number;
  total_amount?: number;
  approved_payment_amount?: number;
  unapproved_amount?: number;
  // When true, the amounts above are capped against the bill's originating Purchase Order (an
  // advance already approved on it) rather than the bill's own value.
  capped_by_purchase_order?: boolean;
  purchase_order_no?: string | null;
  // Any other fields the backend sends.
  [key: string]: unknown;
  stakeholder?: { id: number; name: string } | null;
}

export type BillPickerProps = {
  value?: BillOption | null;
  onChange: (bill: BillOption | null) => void;
  label?: string;
  frontError?: { message?: string } | null;
  // Locks the supplier; otherwise the picker asks for one first.
  stakeholder?: { id: number; name: string } | null;
  // Bills raised against a Purchase Order / GRN in this currency.
  currencyId?: number | null;
  disabled?: boolean;
};

type BillsResponse = BillOption[] | { data?: BillOption[] };

// Web getOptionLabel.
function billLabel(bill: BillOption) {
  if (!bill.invoiceNo) return '';
  const amount = Number(bill.unapproved_amount ?? bill.net_amount ?? bill.total_amount ?? 0);
  const capped = bill.capped_by_purchase_order
    ? ` - ${format(dictionary.accountsExtra.transactions.pickers.cappedBy, {
        orderNo: bill.purchase_order_no ?? '',
      })}`
    : '';
  return `${bill.invoiceNo} (${readableDate(bill.transaction_date, false)} - ${amount.toLocaleString()}${capped})`;
}

export default function BillPicker({
  value = null,
  onChange,
  label = dictionary.accounts.forms.transactions.itemForm.labels.bill,
  frontError = null,
  stakeholder = null,
  currencyId = null,
  disabled = false,
}: BillPickerProps) {
  const t = dictionary.accountsExtra.transactions.pickers;
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;

  const [supplier, setSupplier] = usePickerStakeholder(stakeholder, value?.stakeholder);
  const supplierId = supplier?.id ?? null;

  // ---- Queries ----

  // Editing a saved line only gives {id, invoiceNo}: resolve the bill once so the supplier step
  // can be preselected.
  const resolveQuery = useQuery({
    queryKey: purchaseBillKeys.details(organizationId, value?.id ?? 0),
    queryFn: () => purchaseBillsApi.details(value?.id as number),
    enabled: !!value?.id && !supplierId,
  });
  const resolvedSupplier = resolveQuery.data?.stakeholder ?? null;
  if (resolvedSupplier && !supplier) {
    setSupplier({ id: resolvedSupplier.id, name: resolvedSupplier.name });
  }

  const suppliers = usePickerParties('suppliers', !stakeholder);

  const billsQuery = useQuery({
    queryKey: [...purchaseBillKeys.all(organizationId), 'picker', supplierId, currencyId],
    queryFn: () =>
      purchaseBillsApi.listByStakeholder<BillsResponse>(supplierId as number, {
        currency_id: currencyId,
        // Leaves out cancelled bills and bills with nothing left to request for payment.
        only_linkable: true,
      }),
    enabled: !!supplierId,
  });

  const response = billsQuery.data;
  const bills = Array.isArray(response) ? response : (response?.data ?? []);
  const options = value && !bills.some((bill) => bill.id === value.id) ? [value, ...bills] : bills;

  // ---- Handlers ----

  const selectSupplier = (key: string | null) => {
    if (key === (supplierId === null ? null : String(supplierId))) return;
    setSupplier(suppliers.parties.find((party) => String(party.id) === key) ?? null);
    onChange(null);
  };

  const selectBill = (key: string | null) => {
    onChange(key === null ? null : (options.find((bill) => String(bill.id) === key) ?? null));
  };

  return (
    <View>
      {!stakeholder ? (
        <PickerField
          label={t.supplier}
          options={suppliers.options}
          selectedKey={supplierId === null ? null : String(supplierId)}
          selectedLabel={supplier?.name}
          onSelect={selectSupplier}
          loading={suppliers.isFetching}
          disabled={disabled}
        />
      ) : null}

      <PickerField
        label={label}
        options={options.map((bill) => ({ key: String(bill.id), label: billLabel(bill) }))}
        selectedKey={value ? String(value.id) : null}
        selectedLabel={value ? billLabel(value) : ''}
        onSelect={selectBill}
        loading={billsQuery.isFetching}
        disabled={disabled || !supplierId}
        error={frontError?.message}
      />
    </View>
  );
}
