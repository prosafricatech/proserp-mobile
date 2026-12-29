// Mobile stand-in for what live-repo's SaleShiftForm hands its parts: the react-hook-form
// methods (web FormProvider), the station (web StationFormContext's activeStation) and the
// previous shift's closing readings. It is provided inside the form dialog, so it works within
// the Paper portal (see the brief's Portal rule).

import React, { createContext, useContext } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import type { FuelStation } from '../../../../api/modules/fuelStations/types';
import type { LastClosingReadings, ShiftFormValues } from './shiftForm';

export type ShiftFormContextValue = {
  form: UseFormReturn<ShiftFormValues>;
  station: FuelStation;
  /**
   * Call after every change the user makes: it keeps the device draft and starts web's
   * autosave countdown (web listens for input events on the whole dialog).
   */
  markChanged: () => void;
  /** Web lastClosingReadings: the previous shift's closing reading per pump, or null. */
  lastClosingReadings: LastClosingReadings | null;
  /** Shows a message in the form's snackbar (web enqueueSnackbar). */
  notify: (message: string) => void;
};

const ShiftFormContext = createContext<ShiftFormContextValue | null>(null);

export function ShiftFormProvider({
  value,
  children,
}: {
  value: ShiftFormContextValue;
  children: React.ReactNode;
}) {
  return <ShiftFormContext.Provider value={value}>{children}</ShiftFormContext.Provider>;
}

export function useShiftForm() {
  const value = useContext(ShiftFormContext);
  if (!value) throw new Error('useShiftForm must be used inside ShiftFormProvider');
  return value;
}
