import React from 'react';
import { dictionary } from '../../../i18n';
import ClearableSelect from '../reports/shared/ClearableSelect';

const t = dictionary.procurementExtra.consumptionsReports.consumptions;

// What a Work Center consumption can be used in. Web offers this single type.
const CONSUMPTIONABLE_TYPES = [{ value: 'production_batch', label: t.productionBatch }];

// Port of live-repo procurement/inventoryConsumptions/ConsumptionableSelector.jsx (single
// choice, clearable like web's Autocomplete).
export default function ConsumptionableSelector({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  return (
    <ClearableSelect
      label={label}
      options={CONSUMPTIONABLE_TYPES}
      value={value ?? ''}
      onChange={(option) => onChange(option ? option.value : null)}
    />
  );
}
