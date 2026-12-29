// Port of live-repo fuelStation/shifts/SaleShiftForm/tabs/adjustments/AdjustmentsTab.jsx: the
// cashier's tank adjustments: the add form, then one row per adjustment. Web keeps a local copy
// in CashierAccordion and writes it back to the form; here the rows are the form value itself.

import React from 'react';
import { useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { dictionary } from '../../../../../../i18n';
import { useAppTheme } from '../../../../../../theme/ThemeProvider';
import { useShiftForm } from '../../ShiftFormContext';
import type { ShiftAdjustmentValue } from '../../shiftForm';
import type { CashierPumpProduct } from '../../shiftMath';
import Adjustments from './Adjustments';
import AdjustmentsRow from './AdjustmentsRow';

const t = dictionary.fuelStations.shifts;

type Props = {
  cashierIndex: number;
  cashierPumpProducts: CashierPumpProduct[];
};

export default function AdjustmentsTab({ cashierIndex, cashierPumpProducts }: Props) {
  const { palette } = useAppTheme();
  const { form, markChanged } = useShiftForm();
  const { control, getValues, setValue } = form;
  const watchedAdjustments = useWatch({ control, name: `cashiers.${cashierIndex}.adjustments` });
  const adjustments = Array.isArray(watchedAdjustments) ? watchedAdjustments : [];

  // Web updateAdjustments: every change goes back to the form (validated, dirty).
  const updateAdjustments = (
    update: (current: ShiftAdjustmentValue[]) => ShiftAdjustmentValue[]
  ) => {
    const current = getValues(`cashiers.${cashierIndex}.adjustments`) ?? [];
    setValue(`cashiers.${cashierIndex}.adjustments`, update(current), {
      shouldValidate: true,
      shouldDirty: true,
    });
    markChanged();
  };

  return (
    <View style={styles.container}>
      <Adjustments
        cashierPumpProducts={cashierPumpProducts}
        onSave={(adjustment) => updateAdjustments((current) => [...current, adjustment])}
      />

      {adjustments.map((adjustment, index) => (
        <AdjustmentsRow
          // Web keys the rows by position too.
          key={index}
          adjustment={adjustment}
          index={index}
          cashierPumpProducts={cashierPumpProducts}
          onChange={(updated) =>
            updateAdjustments((current) => current.map((item, i) => (i === index ? updated : item)))
          }
          onRemove={() => updateAdjustments((current) => current.filter((_, i) => i !== index))}
        />
      ))}

      {adjustments.length === 0 ? (
        <Text style={[styles.empty, { color: palette.textSecondary }]}>
          {t.messages.noAdjustments}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  empty: { textAlign: 'center', paddingVertical: 24 },
});
