// Port of the MUI TimePicker live-repo fuelStation/Stations/StationForm.tsx uses for a shift's
// start and end (24-hour clock, stored as "HH:mm"): the time as text, picked with a clock. A
// saved shift may hold "HH:mm:ss"; it shows as HH:mm and is sent back as it is unless it is
// picked again, like web.

import React, { useState } from 'react';
import { Controller, type Control, type UseFormSetValue } from 'react-hook-form';
import { Pressable, StyleSheet, View } from 'react-native';
import { HelperText, Text, TextInput } from 'react-native-paper';
import { TimePickerModal } from 'react-native-paper-dates';
import '../../../../components/form/DateField'; // registers the date picker's translations
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import type { StationFormValues } from './stationFormModel';

const pad = (value: number) => String(value).padStart(2, '0');

/** Hours and minutes of "HH:mm(:ss)", or null when the text is not a time. */
const parseTime = (value: unknown) => {
  const [hours, minutes] = String(value ?? '')
    .split(':')
    .map(Number);
  return Number.isFinite(hours) && Number.isFinite(minutes) ? { hours, minutes } : null;
};

type Props = {
  control: Control<StationFormValues>;
  setValue: UseFormSetValue<StationFormValues>;
  name: `shifts.${number}.start_time` | `shifts.${number}.end_time`;
  label: string;
};

export default function ShiftTimeField({ control, setValue, name, label }: Props) {
  const { palette } = useAppTheme();
  const [open, setOpen] = useState(false);

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const time = parseTime(field.value);
        return (
          <View>
            <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
            <Pressable
              onPress={() => setOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={label}
            >
              {/* pointerEvents="none" lets the Pressable receive the tap instead of the input. */}
              <View pointerEvents="none">
                <TextInput
                  mode="outlined"
                  value={time ? `${pad(time.hours)}:${pad(time.minutes)}` : ''}
                  placeholder="HH:mm"
                  editable={false}
                  error={!!fieldState.error}
                  outlineStyle={styles.outline}
                  outlineColor={palette.divider}
                  style={{ backgroundColor: palette.paper }}
                  left={
                    <TextInput.Icon icon="clock-outline" color={palette.textSecondary} size={20} />
                  }
                />
              </View>
            </Pressable>
            <HelperText type="error" visible={!!fieldState.error}>
              {fieldState.error?.message}
            </HelperText>
            <TimePickerModal
              locale="en"
              use24HourClock
              visible={open}
              hours={time?.hours ?? 0}
              minutes={time?.minutes ?? 0}
              onDismiss={() => setOpen(false)}
              onConfirm={({ hours, minutes }) => {
                setOpen(false);
                // Web validates the pick at once (setValue with shouldValidate).
                setValue(name, `${pad(hours)}:${pad(minutes)}`, {
                  shouldValidate: true,
                  shouldDirty: true,
                });
              }}
            />
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
});
