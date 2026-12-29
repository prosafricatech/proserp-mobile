// Port of the Shifts tab of live-repo fuelStation/Stations/StationForm.tsx: the station's shift
// teams, each with a name, a start and an end time and a description, and Add Shift.

import React from 'react';
import type { Control, UseFieldArrayReturn, UseFormSetValue } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import TextField from '../../../../components/form/TextField';
import { dictionary } from '../../../../i18n';
import ShiftTimeField from './ShiftTimeField';
import { newShift, type StationFormValues } from './stationFormModel';
import { AddRowButton, ListError, RowCard } from './stationFormParts';

const t = dictionary.fuelStations.stations;
const tips = dictionary.tooltips;

type Props = {
  control: Control<StationFormValues>;
  setValue: UseFormSetValue<StationFormValues>;
  shifts: UseFieldArrayReturn<StationFormValues, 'shifts'>;
  /** The list's own error (at least one shift). */
  error: unknown;
};

export default function StationShiftsTab({ control, setValue, shifts, error }: Props) {
  const { fields, append, remove } = shifts;

  return (
    <View style={styles.tab}>
      {fields.map((field, index) => (
        <RowCard
          key={field.id}
          removeLabel={tips.removeShift}
          onRemove={fields.length > 1 ? () => remove(index) : undefined}
        >
          <TextField control={control} name={`shifts.${index}.name`} label={t.labels.shiftName} />
          <View style={styles.times}>
            <View style={styles.time}>
              <ShiftTimeField
                control={control}
                setValue={setValue}
                name={`shifts.${index}.start_time`}
                label={t.labels.startTime}
              />
            </View>
            <View style={styles.time}>
              <ShiftTimeField
                control={control}
                setValue={setValue}
                name={`shifts.${index}.end_time`}
                label={t.labels.endTime}
              />
            </View>
          </View>
          <TextField
            control={control}
            name={`shifts.${index}.description`}
            label={t.labels.description}
            multiline
            numberOfLines={2}
          />
        </RowCard>
      ))}

      <ListError error={error} />
      <AddRowButton
        label={t.buttons.addShift}
        onPress={() => append(newShift(), { shouldFocus: false })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tab: { gap: 10 },
  times: { flexDirection: 'row', gap: 10 },
  time: { flex: 1 },
});
