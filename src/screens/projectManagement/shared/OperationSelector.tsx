import React from 'react';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';

const t = dictionary.projectManagement.core.operationSelector;

export type Operation = '+' | '-';
export type OperationOption = { value: Operation; label: string };

export const OPERATION_OPTIONS: OperationOption[] = [
  { label: t.add, value: '+' },
  { label: t.deduct, value: '-' },
];

export type OperationSelectorProps = {
  value: Operation | null | undefined;
  onChange: (option: OperationOption | null) => void;
  label?: string;
  error?: string;
  disabled?: boolean;
};

// Port of live-repo sharedComponents/OperationSelector.jsx (claim and certificate adjustments):
// "Add (+)" or "Deduct (-)". Mobile makes it controlled by `value`; web only reads
// `defaultValue`.
// WEB-QUIRK: CertifiedAdjustments passes `value`, which web's selector ignores, so on web a new
// certificate adjustment starts blank; callers decide what they pass here.
// Web's MUI field can also be cleared (onChange(null)); the mobile picker always picks an option,
// so onChange receives null only if a caller clears it itself.
export default function OperationSelector({
  value,
  onChange,
  label = t.operator,
  error,
  disabled,
}: OperationSelectorProps) {
  return (
    <SelectInput
      label={label}
      options={OPERATION_OPTIONS}
      value={value ?? ''}
      error={error}
      disabled={disabled}
      onChange={(option) =>
        onChange(OPERATION_OPTIONS.find((operation) => operation.value === option.value) ?? null)
      }
    />
  );
}
