// Port of live-repo fuelStation/shifts/StationShiftsStatusSelector.jsx: the shifts list's
// "Status" filter (All, Pending, Closed); the value goes to the list as `status`.
//
// Deviation: web waits 300 ms before passing a change on, so quick changes send one request.
// A mobile pick is one final choice from a full-screen list, so it is passed on at once.

import React from 'react';
import type { SalesShiftStatusFilter } from '../../../api/modules/fuelStations/types';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';

const labels = dictionary.fuelStations.common.shiftFilters;

const OPTIONS: { value: SalesShiftStatusFilter; label: string }[] = [
  { value: 'All', label: labels.all },
  { value: 'Pending', label: labels.pending },
  { value: 'Closed', label: labels.closed },
];

type Props = {
  value: SalesShiftStatusFilter;
  onChange: (value: SalesShiftStatusFilter) => void;
};

export default function StationShiftsStatusSelector({ value, onChange }: Props) {
  return (
    <SelectInput
      label={dictionary.tooltips.status}
      options={OPTIONS}
      value={value}
      onChange={(option) => onChange(option.value as SalesShiftStatusFilter)}
    />
  );
}
