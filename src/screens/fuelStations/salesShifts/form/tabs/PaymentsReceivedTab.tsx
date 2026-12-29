// The "Payments Received" tab of live-repo SaleShiftForm.jsx (web renders it inline): the
// payment form, then one row per payment, or "No payments received yet." The payments are the
// form's `payments_received` (web keeps them in paymentItems state).
//
// Deviation (user decision, 2026-12-23): web's Hold and Close Shift ignore a payment that was
// typed but not added. Mobile asks first; the handle below lets "Add and Submit" add it.

import React, { useImperativeHandle, useRef } from 'react';
import { useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { dictionary } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { useShiftForm } from '../ShiftFormContext';
import type { ShiftPaymentValue } from '../shiftForm';
import PaymentsReceived, { type PaymentFormHandle } from './PaymentsReceived';
import PaymentsReceivedItemRow from './PaymentsReceivedItemRow';

const t = dictionary.fuelStations.shifts;

/** What Hold and Close Shift need from this tab (the Add and Submit rule). */
export type PaymentsReceivedHandle = {
  /** The add form or a row being edited holds input that is not on the list. */
  hasUnaddedLine: () => boolean;
  /** Applies those forms one after another (the add form first); false at the first invalid. */
  applyUnaddedLines: () => Promise<boolean>;
};

export default function PaymentsReceivedTab({ ref }: { ref?: React.Ref<PaymentsReceivedHandle> }) {
  const { palette } = useAppTheme();
  const { form, markChanged } = useShiftForm();
  const { control, getValues, setValue } = form;
  const watchedPayments = useWatch({ control, name: 'payments_received' });
  const payments = Array.isArray(watchedPayments) ? watchedPayments : [];

  // The open payment forms, by 'add' or 'edit-{index}'.
  const paymentForms = useRef(new Map<string, PaymentFormHandle>());
  const trackForm = (key: string, handle: PaymentFormHandle | null) => {
    if (handle) paymentForms.current.set(key, handle);
    else paymentForms.current.delete(key);
  };

  useImperativeHandle(ref, () => ({
    hasUnaddedLine: () => [...paymentForms.current.values()].some((handle) => handle.isDirty()),
    applyUnaddedLines: async () => {
      const order = (key: string) => (key === 'add' ? -1 : Number(key.slice('edit-'.length)));
      const dirty = [...paymentForms.current.entries()]
        .filter(([, handle]) => handle.isDirty())
        .sort(([a], [b]) => order(a) - order(b));
      for (const [, handle] of dirty) {
        // One after another: each applies to the list the previous one left.
        if (!(await handle.submit())) return false;
      }
      return true;
    },
  }));

  // Web setPaymentItems; every change counts for the autosave and the device draft.
  const updatePayments = (update: (current: ShiftPaymentValue[]) => ShiftPaymentValue[]) => {
    const current = getValues('payments_received') ?? [];
    setValue('payments_received', update(current), { shouldDirty: true });
    markChanged();
  };

  return (
    <View style={styles.container}>
      <PaymentsReceived
        onSave={(item) => updatePayments((current) => [...current, item])}
        ref={(handle) => trackForm('add', handle)}
      />

      {payments.length === 0 ? (
        <Text style={[styles.empty, { color: palette.textSecondary }]}>
          {t.messages.noPaymentsReceived}
        </Text>
      ) : (
        payments.map((item, index) => (
          <PaymentsReceivedItemRow
            // Web keys the rows by position too.
            key={index}
            item={item}
            index={index}
            trackForm={(handle) => trackForm(`edit-${index}`, handle)}
            onChange={(updated) =>
              updatePayments((current) => current.map((row, i) => (i === index ? updated : row)))
            }
            onRemove={() => updatePayments((current) => current.filter((_, i) => i !== index))}
          />
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  empty: { textAlign: 'center', paddingVertical: 24 },
});
