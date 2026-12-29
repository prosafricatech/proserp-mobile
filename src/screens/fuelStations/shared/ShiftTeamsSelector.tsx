// Port of live-repo fuelStation/shifts/ShiftTeamsSelector.jsx: the shifts list's "Shift Team"
// filter. The options are "All" (value 'null', web's "every team") and the station's shift teams;
// the value goes to the list as `sales_outlet_shift_id`. Web reads the station from
// StationFormContext; here it is a prop (contexts do not reach Paper portals).
//
// Deviation: web waits 300 ms before passing a change on, so quick changes send one request.
// A mobile pick is one final choice from a full-screen list, so it is passed on at once.

import React from 'react';
import type { FuelStation } from '../../../api/modules/fuelStations/types';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';

/** A shift team id, or 'null' for every team (web sends the string 'null'). */
export type ShiftTeamFilter = number | 'null';

type Props = {
  station: FuelStation;
  value: ShiftTeamFilter;
  onChange: (value: ShiftTeamFilter) => void;
};

export default function ShiftTeamsSelector({ station, value, onChange }: Props) {
  const options = [
    { value: 'null', label: dictionary.fuelStations.common.shiftFilters.all },
    ...(station.shifts ?? []).map((team) => ({ value: String(team.id), label: team.name })),
  ];

  return (
    <SelectInput
      label={dictionary.tooltips.shiftTeam}
      options={options}
      value={String(value)}
      onChange={(option) => onChange(option.value === 'null' ? 'null' : Number(option.value))}
    />
  );
}
