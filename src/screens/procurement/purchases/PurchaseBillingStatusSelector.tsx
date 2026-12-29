import React from 'react';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';

const t = dictionary.procurementExtra.purchases.list;

// Values the backend filters by (web MenuItem values).
const BILLING_STATUSES = [
  { value: 'All', label: t.billingOptions.all },
  { value: 'unbilled', label: t.billingOptions.unbilled },
  { value: 'billed', label: t.billingOptions.billed },
];

type Props = {
  value: string;
  onChange: (billingStatus: string) => void;
};

// Port of live-repo procurement/purchases/PurchaseBillingStatusSelector.jsx.
export default function PurchaseBillingStatusSelector({ value, onChange }: Props) {
  return (
    <SelectInput
      label={t.billingStatus}
      options={BILLING_STATUSES}
      value={value}
      onChange={(option) => onChange(option.value)}
    />
  );
}
