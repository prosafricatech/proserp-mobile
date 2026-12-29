// Port of the Cashiers tab of live-repo fuelStation/Stations/StationForm.tsx: the station's
// cashiers, each with a name, the cash and bank ledgers they account to (at least one) and a
// description, and Add Cashier.

import React from 'react';
import type { Control, UseFieldArrayReturn, UseFormSetValue } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import TextField from '../../../../components/form/TextField';
import { dictionary } from '../../../../i18n';
import type { PickerOption } from '../../../../components/form/OptionPicker';
import { newCashier, type StationFormValues } from './stationFormModel';
import { AddRowButton, ListError, RowCard, StationLedgersField } from './stationFormParts';

const t = dictionary.fuelStations.stations;
const tips = dictionary.tooltips;

type Props = {
  control: Control<StationFormValues>;
  setValue: UseFormSetValue<StationFormValues>;
  cashiers: UseFieldArrayReturn<StationFormValues, 'cashiers'>;
  /** The list's own error (at least one cashier). */
  error: unknown;
  /** The ledgers the station's cashiers already have. */
  knownLedgers: PickerOption[];
};

export default function StationCashiersTab({
  control,
  setValue,
  cashiers,
  error,
  knownLedgers,
}: Props) {
  const { fields, append, remove } = cashiers;

  return (
    <View style={styles.tab}>
      {fields.map((field, index) => (
        <RowCard
          key={field.id}
          removeLabel={tips.removeCashier}
          onRemove={fields.length > 1 ? () => remove(index) : undefined}
        >
          <TextField
            control={control}
            name={`cashiers.${index}.name`}
            label={t.labels.cashierName}
          />
          <StationLedgersField
            control={control}
            setValue={setValue}
            name={`cashiers.${index}.ledger_ids`}
            label={t.labels.ledgers}
            known={knownLedgers}
          />
          <TextField
            control={control}
            name={`cashiers.${index}.description`}
            label={t.labels.description}
            multiline
            numberOfLines={2}
          />
        </RowCard>
      ))}

      <ListError error={error} />
      <AddRowButton
        label={t.buttons.addCashier}
        onPress={() => append(newCashier(), { shouldFocus: false })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tab: { gap: 10 },
});
