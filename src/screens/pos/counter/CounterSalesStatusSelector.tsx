import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Chip, Text } from 'react-native-paper';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';

const t = dictionary.posExtra.counter;

// The values web sends as `status`; only the labels are translated.
const STATUS_OPTIONS = [
  { value: 'All', label: t.statuses.all },
  { value: 'Pending', label: t.statuses.pending },
  { value: 'Ordered', label: t.statuses.ordered },
  { value: 'Partially Fulfilled', label: t.statuses.partiallyFulfilled },
  { value: 'Complete', label: t.statuses.complete },
  { value: 'Fulfilled', label: t.statuses.fulfilled },
];

const STATUS_LABELS: Record<string, string> = {
  ...Object.fromEntries(STATUS_OPTIONS.map((option) => [option.value, option.label])),
  'Over Fulfilled': t.statuses.overFulfilled,
};

// A sale status as the user reads it; unknown backend values are shown as they come.
export const saleStatusLabel = (status: string) => STATUS_LABELS[status] ?? status;

type Props = {
  value: string;
  onChange: (status: string) => void;
};

// Port of live-repo pos/counter/CounterSalesStatusSelector.tsx: the status select becomes a
// row of chips.
export default function CounterSalesStatusSelector({ value, onChange }: Props) {
  const { palette } = useAppTheme();

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{t.list.status}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
      >
        {STATUS_OPTIONS.map((option) => {
          const selected = value === option.value;
          return (
            <Chip
              key={option.value}
              selected={selected}
              showSelectedCheck={false}
              mode={selected ? 'flat' : 'outlined'}
              onPress={() => onChange(option.value)}
            >
              {option.label}
            </Chip>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 8 },
  chips: { flexDirection: 'row', gap: 8 },
});
