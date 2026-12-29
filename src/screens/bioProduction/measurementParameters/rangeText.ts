// Port of live-repo bioProduction/measurementParameters/rangeText.ts: how a measurement
// parameter's limits read, and where a reading stands against them. Used by the parameters
// list, the unit conditions (UnitEnvironment) and the daily measurement records.

import type {
  BioMeasurementParameter,
  MeasurementStatus,
} from '../../../api/modules/bioProduction/types';

/**
 * A range as text: "4 – …" for a lower limit only, "… – 9" for an upper one only, "—" for
 * neither.
 */
export const rangeText = (min?: number | null, max?: number | null) =>
  min == null && max == null ? '—' : `${min ?? '…'} – ${max ?? '…'}`;

/** Where a value stands against a parameter's limits: the same rule the server applies. */
export const statusOf = (
  parameter: Pick<
    BioMeasurementParameter,
    'watch_min' | 'watch_max' | 'critical_min' | 'critical_max'
  >,
  value: number
): MeasurementStatus => {
  const outside = (min?: number | null, max?: number | null) =>
    (min != null && value < min) || (max != null && value > max);

  if (outside(parameter.critical_min, parameter.critical_max)) return 'critical';
  if (outside(parameter.watch_min, parameter.watch_max)) return 'watch';
  return 'ok';
};

/** The palette colour of a status (web MUI colour names): `palette[statusColor(status)]`. */
export const statusColor = (status: MeasurementStatus): 'success' | 'warning' | 'error' => {
  if (status === 'critical') return 'error';
  if (status === 'watch') return 'warning';
  return 'success';
};
