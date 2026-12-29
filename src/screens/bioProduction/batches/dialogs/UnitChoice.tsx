// Port of live-repo bioProduction/batches/dialogs/UnitChoice.tsx: a searchable list of the
// farm's other units. A unit already at its limit, or not set up for the species at the stage
// the batch will be in, is shown but cannot be chosen, with the reason beside it; the server
// refuses it too. Web useFarmUnits (['bioFarmUnits', farmId]) is the shared useBioFarmUnits.

import React from 'react';
import type { Batch } from '../../../../api/modules/bioProduction/types';
import { dictionary, format } from '../../../../i18n';
import BioSelect, { type BioOption } from '../../shared/BioSelect';
import { useBioFarmUnits } from '../../shared/bioReferenceQueries';
import { unitOccupancy } from '../../shared/unitOccupancy';
import { unitSuits } from '../../shared/unitSuitability';

const labels = dictionary.bioProduction.batches.labels;

type UnitChoiceProps = {
  batch: Batch;
  label: string;
  value?: number | '' | null;
  onChange: (unitId: number | '') => void;
  error?: boolean;
  helperText?: string;
  /**
   * The stage the batch will be in once it is in the unit; units not set up for its species at
   * that stage are shown but cannot be chosen.
   */
  stageName?: string | null;
};

export default function UnitChoice({
  batch,
  label,
  value,
  onChange,
  error,
  helperText,
  stageName,
}: UnitChoiceProps) {
  const { data: units, isLoading } = useBioFarmUnits(batch.farm_id);
  const stage = stageName ?? batch.current_stage?.name;

  const options: BioOption[] = (units ?? [])
    .filter((unit) => unit.id !== batch.production_unit_id)
    .map((unit) => {
      const { held, max, full, names } = unitOccupancy(unit);
      const suits = unitSuits(unit, batch.species_template_id, stage);

      return {
        value: unit.id,
        label: unit.name,
        disabled: full || !suits,
        hint: !suits
          ? format(labels.notSetUp, {
              species: batch.species_template?.name ?? '',
              stage: stage ?? '',
            })
          : full
            ? format(labels.occupiedBy, { batches: names })
            : held > 0
              ? format(labels.partlyOccupied, { held: String(held), max: String(max) })
              : undefined,
      };
    });

  return (
    <BioSelect
      label={label}
      loading={isLoading}
      options={options}
      value={value}
      onChange={(unitId) => onChange(unitId === '' ? '' : Number(unitId))}
      error={error}
      helperText={helperText}
    />
  );
}
