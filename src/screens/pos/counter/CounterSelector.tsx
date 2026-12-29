import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, ProgressBar } from 'react-native-paper';
import type { Counter, UserOutlet } from '../../../api/modules/pos/counter/types';
import { SelectInput, type SelectOption } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { useUserOutlets } from '../shared/useUserOutlets';
import { useCounter } from './CounterProvider';

const t = dictionary.posExtra.counter.selector;

// Web ALL_OUTLET: a pseudo outlet whose single pseudo counter ('all') lists the sales of every
// counter the user can see. New sales, edits, dispatches and receipts are hidden on it.
const ALL_COUNTER: Counter = { id: 'all', name: t.allCounters, description: null, ledgers: [] };
const ALL_OUTLET = {
  id: 'all',
  name: t.allOutlets,
  address: null,
  status: '',
  counters: [ALL_COUNTER],
  stores: [],
} as unknown as UserOutlet;

const NO_OUTLETS: UserOutlet[] = [];

// Port of live-repo pos/counter/CounterSelector.tsx: the outlet and counter pickers.
export default function CounterSelector() {
  const { palette } = useAppTheme();
  const { activeCounter, setActiveCounter, outlet, setOutlet } = useCounter();
  const outletsQuery = useUserOutlets();
  const rawOutlets = outletsQuery.data ?? NO_OUTLETS;

  const outlets = useMemo(() => [ALL_OUTLET, ...rawOutlets], [rawOutlets]);
  const counters = useMemo(() => outlet?.counters ?? [], [outlet]);

  // Web: once the user's outlets arrive, select the only outlet and its first counter, or
  // "All Outlets" when there are several. This syncs the shared counter context with
  // server data, so it stays an effect like web's.
  useEffect(() => {
    if (rawOutlets.length === 1) {
      const singleOutlet = rawOutlets[0];
      setOutlet(singleOutlet);
      if (singleOutlet.counters.length > 0) setActiveCounter(singleOutlet.counters[0]);
    } else if (rawOutlets.length > 1) {
      setOutlet(ALL_OUTLET);
      setActiveCounter(ALL_COUNTER);
    }
  }, [rawOutlets, setOutlet, setActiveCounter]);

  const outletOptions: SelectOption[] = outlets.map((option) => ({
    value: String(option.id),
    label: option.name,
  }));
  const counterOptions: SelectOption[] = counters.map((option) => ({
    value: String(option.id),
    label: option.name,
  }));

  const selectOutlet = (option: SelectOption) => {
    const nextOutlet = outlets.find((candidate) => String(candidate.id) === option.value) ?? null;
    setOutlet(nextOutlet);
    setActiveCounter(nextOutlet?.counters.length ? nextOutlet.counters[0] : null);
  };

  const selectCounter = (option: SelectOption) =>
    setActiveCounter(counters.find((candidate) => String(candidate.id) === option.value) ?? null);

  if (outletsQuery.isFetching) {
    return <ProgressBar indeterminate color={palette.primary} style={styles.progress} />;
  }

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <View style={styles.field}>
          <SelectInput
            label={t.outlet}
            icon="storefront-outline"
            options={outletOptions}
            value={outlet ? String(outlet.id) : ''}
            onChange={selectOutlet}
          />
        </View>
        {/* Web disables the counter picker while the outlet has no counters. */}
        <View
          style={[styles.field, !counters.length && styles.disabled]}
          pointerEvents={counters.length ? 'auto' : 'none'}
        >
          <SelectInput
            label={t.counter}
            icon="cash-register"
            options={counterOptions}
            value={activeCounter ? String(activeCounter.id) : ''}
            onChange={selectCounter}
          />
        </View>
      </View>
      <Divider />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 16, paddingTop: 8 },
  row: { flexDirection: 'row', gap: 12 },
  field: { flex: 1 },
  disabled: { opacity: 0.5 },
  progress: { marginHorizontal: 16, marginVertical: 12 },
});
