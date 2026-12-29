// Port of live-repo fuelStation/Stations/StationSelector.tsx in its `multiple` form, the only one
// web uses (the shifts summary report; the tank adjustments report draws the same picker inline):
// the user's stations as chips, picked with checkboxes. Web shows a progress bar while the
// stations load; ReportMultiSelect shows its spinner.

import React from 'react';
import type { FuelStation } from '../../../api/modules/fuelStations/types';
import ReportMultiSelect from '../../procurement/reports/shared/ReportMultiSelect';
import { useUserStations } from '../shared/fuelReferenceQueries';

export type StationSelectorProps = {
  label: string;
  /** The picked station ids, in the order they were picked. */
  value: number[];
  onChange: (stations: FuelStation[]) => void;
};

export default function StationSelector({ label, value, onChange }: StationSelectorProps) {
  const { data: stations = [], isLoading } = useUserStations();

  return (
    <ReportMultiSelect
      label={label}
      loading={isLoading}
      options={stations.map((station) => ({ id: station.id, label: station.name }))}
      value={value}
      onChange={(ids) =>
        onChange(
          ids
            .map((id) => stations.find((station) => station.id === id))
            .filter((station): station is FuelStation => !!station)
        )
      }
    />
  );
}
