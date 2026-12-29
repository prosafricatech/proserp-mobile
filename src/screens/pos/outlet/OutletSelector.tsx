import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { UserOutlet } from '../../../api/modules/pos/counter/types';
import { dictionary } from '../../../i18n';
import { useUserOutlets } from '../shared/useUserOutlets';
import OptionPicker, { type PickerOption } from '../../../components/form/OptionPicker';

const t = dictionary.posExtra.masters.outletSelector;

type Selection = UserOutlet | UserOutlet[] | null;

type Props = {
  onChange: (value: UserOutlet | UserOutlet[] | null) => void;
  multiple?: boolean;
  label?: string;
  defaultValue?: UserOutlet | UserOutlet[] | null;
  error?: string;
};

// Web getId(): the ids of a selection, used to tell whether it changed.
const selectionKey = (value: Selection) =>
  Array.isArray(value)
    ? value.map((outlet) => outlet.id).join(',')
    : value
      ? String(value.id)
      : undefined;

// Web select(): the selector hands out only these fields of each user outlet.
const toSelectorOutlet = (outlet: UserOutlet): UserOutlet => ({
  id: outlet.id,
  name: outlet.name,
  address: outlet.address,
  status: outlet.status,
  cost_center: outlet.cost_center,
  counters: outlet.counters,
  stores: outlet.stores,
});

// Port of live-repo pos/outlet/OutletSelector.tsx: the signed-in user's outlets plus an
// "All Outlets" option (id "all"). Without a default value it selects the user's only outlet,
// else "All Outlets", and reports that choice through onChange like web.
export function OutletSelector({
  onChange,
  multiple = false,
  label = t.label,
  defaultValue = null,
  error,
}: Props) {
  const outletsQuery = useUserOutlets();
  const data = outletsQuery.data;

  const rawOutlets = useMemo(() => (data ?? []).map(toSelectorOutlet), [data]);

  const allOutlet = useMemo(
    () =>
      ({
        id: 'all',
        name: t.allOutlets,
        address: '',
        status: 'active',
        cost_center: null,
        counters: [],
        stores: [],
      }) as unknown as UserOutlet,
    []
  );

  const outlets = useMemo(() => [allOutlet, ...rawOutlets], [allOutlet, rawOutlets]);

  // Web initialisation effect: the default value, else the only outlet, else "All Outlets".
  const initialValue = useMemo<Selection>(() => {
    if (defaultValue !== null) return defaultValue;
    if (rawOutlets.length === 1) return multiple ? [rawOutlets[0]] : rawOutlets[0];
    return multiple ? [allOutlet] : allOutlet;
  }, [defaultValue, multiple, rawOutlets, allOutlet]);

  // A pick stands until web's effect would run again: a new default value, mode or outlet list.
  const defaultKey = selectionKey(defaultValue);
  const [picked, setPicked] = useState<{
    value: Selection;
    defaultKey: string | undefined;
    multiple: boolean;
    data: unknown;
  } | null>(null);
  const pickIsCurrent =
    picked !== null &&
    picked.defaultKey === defaultKey &&
    picked.multiple === multiple &&
    picked.data === data;
  const selection = pickIsCurrent ? picked.value : initialValue;

  // Web calls onChange whenever its effect replaces the selection, the first load included.
  const reportedKey = useRef<string | undefined>(undefined);
  useEffect(() => {
    const key = selectionKey(selection);
    if (key === reportedKey.current) return;
    reportedKey.current = key;
    onChange(selection);
  }, [selection, onChange]);

  const pick = (next: Selection) => {
    setPicked({ value: next, defaultKey, multiple, data });
    reportedKey.current = selectionKey(next);
    onChange(next);
  };

  const selected = Array.isArray(selection) ? selection : selection ? [selection] : [];
  // Web normalizedValue: a list when multiple, a single outlet (or nothing) otherwise.
  const value = multiple
    ? (Array.isArray(selection) ? selection : []).map((outlet) => String(outlet.id))
    : selection && !Array.isArray(selection)
      ? [String(selection.id)]
      : [];

  const options: PickerOption[] = outlets.map((outlet) => ({
    value: String(outlet.id),
    label: outlet.name,
  }));
  const knownOptions: PickerOption[] = selected.map((outlet) => ({
    value: String(outlet.id),
    label: outlet.name,
  }));

  const findOutlet = (id: string) =>
    selected.find((outlet) => String(outlet.id) === id) ??
    outlets.find((outlet) => String(outlet.id) === id);

  return (
    <OptionPicker
      label={label}
      options={options}
      knownOptions={knownOptions}
      value={value}
      multiple={multiple}
      clearable={!multiple}
      loading={outletsQuery.isPending}
      error={error}
      onChange={(values) => {
        if (multiple) {
          pick(values.map(findOutlet).filter((outlet): outlet is UserOutlet => !!outlet));
        } else {
          pick(values.length ? (findOutlet(values[0]) ?? null) : null);
        }
      }}
    />
  );
}
