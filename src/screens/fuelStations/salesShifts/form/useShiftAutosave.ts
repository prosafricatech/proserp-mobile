// Port of live-repo SaleShiftForm.jsx's server autosave. Once the user has touched the form, the
// first change starts a one-minute countdown; later changes do not restart it. When it runs out
// the form is sent as it stands (no validation) with submit_type 'suspend' and only the cashiers
// that have a pump, silently. Afterwards the countdown waits for the next change.
// WEB-QUIRK: changes made while that save is on its way are not counted again (web clears the
// countdown after the save), so they wait for the next change, Hold or Close Shift.
//
// Mobile: nothing is sent while `paused` (offline, or after the server said the shift already
// exists); the countdown carries on and the save goes out once it may.

import { useCallback, useEffect, useRef } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import type { ShiftFormValues } from './shiftForm';

/** Web AUTO_SAVE_INTERVAL: a minute after the first unsaved change. */
const AUTO_SAVE_INTERVAL = 60 * 1000;
/** Web AUTO_SAVE_TICK. */
const AUTO_SAVE_TICK = 1000;

type Options = {
  form: UseFormReturn<ShiftFormValues>;
  paused: boolean;
  /** Web handleSubmitForm(values, { silent: true }). */
  save: (values: ShiftFormValues) => Promise<unknown>;
};

export function useShiftAutosave({ form, paused, save }: Options) {
  const hasUserInteracted = useRef(false);
  const hasPendingSave = useRef(false);
  const hasQueuedCycle = useRef(false);
  const lastChangeAt = useRef<number | null>(null);
  const isSaving = useRef(false);
  const snapshot = useRef<string | null>(null);
  const latest = useRef({ paused, save });

  useEffect(() => {
    latest.current = { paused, save };
  });

  // Web resetAutoSaveTracking.
  const resetTracking = useCallback(() => {
    hasPendingSave.current = false;
    lastChangeAt.current = null;
    hasQueuedCycle.current = false;
  }, []);

  // Web markAutoSaveChange: the first change starts the countdown, later ones keep it.
  const markChange = useCallback(() => {
    if (!hasUserInteracted.current) return;
    if (hasPendingSave.current) {
      hasQueuedCycle.current = true;
      return;
    }
    hasPendingSave.current = true;
    lastChangeAt.current = Date.now();
  }, []);

  // Web markUserInteraction (its input events on the dialog). The form calls this with every
  // change the user makes, before markChange, so that first change counts as on web.
  const markInteraction = useCallback(() => {
    hasUserInteracted.current = true;
  }, []);

  // Web: a change is any difference from the last snapshot of the values.
  useEffect(() => {
    snapshot.current = JSON.stringify(form.getValues());
    const subscription = form.watch((values) => {
      const next = JSON.stringify(values);
      if (next === snapshot.current) return;
      snapshot.current = next;
      markChange();
    });
    return () => {
      subscription.unsubscribe();
      resetTracking();
    };
  }, [form, markChange, resetTracking]);

  // Web's one-second tick.
  useEffect(() => {
    const timer = setInterval(() => {
      if (!hasPendingSave.current || !lastChangeAt.current || isSaving.current) return;
      if (latest.current.paused) return;
      if (Date.now() - lastChangeAt.current < AUTO_SAVE_INTERVAL) return;

      isSaving.current = true;
      void (async () => {
        try {
          const values = form.getValues();
          const cashiers = (values.cashiers ?? []).filter(
            (cashier) => cashier.selected_pumps && cashier.selected_pumps.length > 0
          );
          // Web skips the save when no cashier has a pump yet.
          if (cashiers.length > 0) {
            await latest.current.save({ ...values, cashiers, submit_type: 'suspend' });
          }
        } catch {
          // The save shows its own messages; like web, a failed autosave waits for a change.
        } finally {
          // The snapshot follows every change already, so only the countdown is cleared.
          resetTracking();
          isSaving.current = false;
        }
      })();
    }, AUTO_SAVE_TICK);
    return () => clearInterval(timer);
  }, [form, resetTracking]);

  return { markInteraction, markChange, resetTracking };
}
