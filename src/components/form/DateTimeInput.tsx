import dayjs from 'dayjs';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { HelperText, IconButton, Text, TextInput } from 'react-native-paper';
import { DatePickerModal, TimePickerModal } from 'react-native-paper-dates';
import { readableDate } from '../../screens/dashboard/format';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';

type Props = {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
  minDate?: string | null;
  maxDate?: string | null;
  clearLabel?: string; // omit to hide the clear button (required fields)
  withTime?: boolean; // false = a date only, like MUI <DatePicker>
  error?: string;
  disabled?: boolean; // read-only: no picker and no clear button
};

// Mobile stand-in for MUI's <DateTimePicker>/<DatePicker>: pick a day, then (optionally) a
// time. The value is an ISO string, like web's value.toISOString().
export default function DateTimeInput({
  label,
  value,
  onChange,
  minDate,
  maxDate,
  clearLabel,
  withTime = true,
  error,
  disabled,
}: Props) {
  const { palette } = useAppTheme();
  const [step, setStep] = useState<'closed' | 'date' | 'time'>('closed');
  const [pickedDay, setPickedDay] = useState<Date | null>(null);
  const current = value ? dayjs(value) : null;

  return (
    <View>
      {label ? <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text> : null}
      <View style={styles.row}>
        <Pressable
          onPress={() => setStep('date')}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ disabled: !!disabled }}
          style={styles.field}
        >
          <View pointerEvents="none">
            <TextInput
              mode="outlined"
              value={current ? readableDate(value!, withTime) : ''}
              placeholder={withTime ? 'DD MMM YYYY HH:mm' : 'DD MMM YYYY'}
              error={!!error}
              editable={false}
              disabled={disabled}
              outlineStyle={styles.outline}
              outlineColor={palette.divider}
              style={{ backgroundColor: palette.paper }}
              left={
                <TextInput.Icon icon="calendar-clock" color={palette.textSecondary} size={20} />
              }
            />
          </View>
        </Pressable>
        {value && clearLabel && !disabled ? (
          <IconButton icon="close" accessibilityLabel={clearLabel} onPress={() => onChange(null)} />
        ) : null}
      </View>
      {error ? (
        <HelperText type="error" visible>
          {error}
        </HelperText>
      ) : null}

      <DatePickerModal
        locale="en"
        mode="single"
        visible={step === 'date'}
        date={current?.toDate()}
        validRange={{
          startDate: minDate ? dayjs(minDate).startOf('day').toDate() : undefined,
          endDate: maxDate ? dayjs(maxDate).endOf('day').toDate() : undefined,
        }}
        onDismiss={() => setStep('closed')}
        onConfirm={({ date }) => {
          if (!date) return setStep('closed');
          if (!withTime) {
            setStep('closed');
            return onChange(dayjs(date).startOf('day').toISOString());
          }
          setPickedDay(date);
          setStep('time');
        }}
      />
      <TimePickerModal
        locale="en"
        use24HourClock
        visible={step === 'time'}
        hours={current?.hour() ?? 0}
        minutes={current?.minute() ?? 0}
        onDismiss={() => setStep('closed')}
        onConfirm={({ hours, minutes }) => {
          setStep('closed');
          if (pickedDay) {
            onChange(dayjs(pickedDay).hour(hours).minute(minutes).second(0).toISOString());
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center' },
  field: { flex: 1 },
  outline: { borderRadius: 10 },
});
