import React from 'react';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';

const t = dictionary.procurementExtra.purchases.list;

// Values the backend filters by (web MenuItem values).
const STATUSES = [
  { value: 'All', label: t.statusOptions.all },
  { value: 'closed', label: t.statusOptions.closed },
  { value: 'Pending', label: t.statusOptions.pending },
  { value: 'Partially Received', label: t.statusOptions.partiallyReceived },
  { value: 'Fully Received', label: t.statusOptions.fullyReceived },
];

type Props = {
  value: string;
  onChange: (status: string) => void;
};

// Port of live-repo procurement/purchases/PurchasesOrderStatusSelector.jsx.
export default function PurchasesOrderStatusSelector({ value, onChange }: Props) {
  return (
    <SelectInput
      label={t.status}
      options={STATUSES}
      value={value}
      onChange={(option) => onChange(option.value)}
    />
  );
}
