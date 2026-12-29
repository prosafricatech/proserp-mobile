import React, { useEffect, useRef, useState } from 'react';
import type { MovementType } from '../../../../../api/modules/humanResources/employeeAuditTrail/services';
import { SelectInput, type SelectOption } from '../../../../../components/form/SelectField';
import { dictionary } from '../../../../../i18n';

const t = dictionary.hr.auditTrail;

const MOVEMENT_TYPES: SelectOption[] = [
  { value: 'all', label: t.movementTypes.all },
  { value: 'cost_center', label: t.movementTypes.cost_center },
  { value: 'department', label: t.movementTypes.department },
  { value: 'manager', label: t.movementTypes.manager },
];

type Props = {
  value: MovementType;
  onChange: (value: MovementType) => void;
};

// Port of live-repo employees/profile/auditTrail/MovementTypeSelector.tsx: the picked value
// shows at once, and onChange fires after a 200 ms debounce.
export default function MovementTypeSelector({ value, onChange }: Props) {
  const [selectedType, setSelectedType] = useState<MovementType>(value || 'all');
  const [lastValue, setLastValue] = useState(value);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Follow an outside change of `value` (adjust state while rendering, no effect).
  if (value !== lastValue) {
    setLastValue(value);
    setSelectedType(value);
  }

  useEffect(
    () => () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    },
    []
  );

  const handleChange = (option: SelectOption) => {
    const next = option.value as MovementType;
    setSelectedType(next);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => onChange(next), 200);
  };

  return (
    <SelectInput
      label={t.movementType}
      options={MOVEMENT_TYPES}
      value={selectedType}
      onChange={handleChange}
    />
  );
}
