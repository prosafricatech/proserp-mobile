import dayjs from 'dayjs';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  Button,
  Dialog,
  HelperText,
  IconButton,
  Portal,
  Text,
  TextInput,
} from 'react-native-paper';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';

type Props = {
  label: string;
  // Stored as the first day of the month, YYYY-MM-DD (web startOf('month')).
  value: string | null;
  onChange: (value: string | null) => void;
  monthNames: string[];
  minMonth?: string | null;
  helperText?: string;
  clearLabel?: string;
  cancelLabel: string;
};

// Mobile stand-in for MUI <DatePicker views={['year', 'month']}>: step through years and
// pick a month; months before minMonth are disabled.
export default function MonthInput({
  label,
  value,
  onChange,
  monthNames,
  minMonth,
  helperText,
  clearLabel,
  cancelLabel,
}: Props) {
  const { palette } = useAppTheme();
  const [open, setOpen] = useState(false);
  const current = value ? dayjs(value) : null;
  const min = minMonth ? dayjs(minMonth).startOf('month') : null;
  const [year, setYear] = useState((current ?? dayjs()).year());

  const display = current
    ? `${monthNames[current.month()] ?? current.month() + 1} ${current.year()}`
    : '';

  return (
    <View>
      {label ? <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text> : null}
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          style={styles.field}
          onPress={() => {
            setYear((current ?? dayjs()).year());
            setOpen(true);
          }}
        >
          <View pointerEvents="none">
            <TextInput
              mode="outlined"
              value={display}
              editable={false}
              right={<TextInput.Icon icon="calendar-month-outline" />}
              outlineStyle={styles.outline}
            />
          </View>
        </Pressable>
        {clearLabel && value ? (
          <IconButton icon="close" accessibilityLabel={clearLabel} onPress={() => onChange(null)} />
        ) : null}
      </View>
      {helperText ? <HelperText type="info">{helperText}</HelperText> : null}

      <Portal>
        <Dialog visible={open} onDismiss={() => setOpen(false)}>
          <Dialog.Content>
            <View style={styles.yearRow}>
              <IconButton
                icon="chevron-left"
                disabled={!!min && year - 1 < min.year()}
                onPress={() => setYear((y) => y - 1)}
              />
              <Text style={[styles.year, { color: palette.textPrimary }]}>{year}</Text>
              <IconButton icon="chevron-right" onPress={() => setYear((y) => y + 1)} />
            </View>
            <View style={styles.grid}>
              {monthNames.map((name, index) => {
                const month = dayjs().year(year).month(index).startOf('month');
                const disabled = !!min && month.isBefore(min);
                const selected = !!current && current.year() === year && current.month() === index;
                return (
                  <Button
                    key={name}
                    compact
                    mode={selected ? 'contained' : 'text'}
                    disabled={disabled}
                    style={styles.month}
                    onPress={() => {
                      onChange(month.format('YYYY-MM-DD'));
                      setOpen(false);
                    }}
                  >
                    {name.slice(0, 3)}
                  </Button>
                );
              })}
            </View>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setOpen(false)}>{cancelLabel}</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center' },
  field: { flex: 1 },
  outline: { borderRadius: 10 },
  yearRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  year: { fontFamily: fonts.semiBold, fontSize: 18, minWidth: 64, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  month: { width: '31%' },
});
