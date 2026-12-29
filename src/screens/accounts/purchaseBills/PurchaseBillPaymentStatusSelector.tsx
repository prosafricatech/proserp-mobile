import React from 'react';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';

const t = dictionary.accountsExtra.billsInvoices.supplierBills;

// Values the backend filters by (web MenuItem values).
const PAYMENT_STATUSES = [
  { value: 'All', label: t.statusOptions.all },
  { value: 'paid', label: t.statusOptions.paid },
  { value: 'partial', label: t.statusOptions.partial },
  { value: 'unpaid', label: t.statusOptions.unpaid },
];

type Props = {
  value?: string;
  onChange: (status: string) => void;
};

// Port of live-repo accounts/purchaseBills/PurchaseBillPaymentStatusSelector.tsx.
export default function PurchaseBillPaymentStatusSelector({ value, onChange }: Props) {
  return (
    <SelectInput
      label={dictionary.tooltips.paymentStatus}
      options={PAYMENT_STATUSES}
      value={value || 'All'}
      onChange={(option) => onChange(option.value)}
    />
  );
}
