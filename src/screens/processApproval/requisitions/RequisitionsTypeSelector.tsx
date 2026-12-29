import React from 'react';
import { Chip } from 'react-native-paper';
import type { RequisitionTypeFilter } from '../../../api/modules/processApproval/requisitions/services';
import { dictionary } from '../../../i18n';

const types = dictionary.processApproval.processTypes;

// Same options as live-repo RequisitionsTypeSelector.tsx. MATERIAL stays out: web has it
// commented out "pending reassessment/improvement of the feature".
const TYPE_OPTIONS: { value: RequisitionTypeFilter; label: string }[] = [
  { value: 'all', label: types.all },
  { value: 'purchase', label: types.PURCHASE },
  { value: 'payment', label: types.PAYMENT },
  { value: 'imprest', label: types.IMPREST },
];

type Props = {
  value: RequisitionTypeFilter;
  onChange: (value: RequisitionTypeFilter) => void;
};

export default function RequisitionsTypeSelector({ value, onChange }: Props) {
  return (
    <>
      {TYPE_OPTIONS.map((option) => (
        <Chip
          key={option.value}
          selected={value === option.value}
          showSelectedCheck={false}
          mode={value === option.value ? 'flat' : 'outlined'}
          onPress={() => onChange(option.value)}
          accessibilityLabel={`${dictionary.processApproval.type}: ${option.label}`}
        >
          {option.label}
        </Chip>
      ))}
    </>
  );
}
