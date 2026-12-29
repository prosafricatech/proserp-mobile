// Pieces live-repo fuelStation/Stations/StationForm.tsx repeats in its three tabs: a row card
// with web's red "remove" box, the outlined "Add …" button under the rows, a list's own error,
// and its LedgerSelect for cash and bank ledgers with `multiple` (the collection accounts and a
// cashier's ledgers).

import React, { useMemo } from 'react';
import { Controller, type Control, type UseFormSetValue } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton, Text } from 'react-native-paper';
import {
  ledgerSelectOption,
  useLedgerSelectOptions,
} from '../../../../components/form/LedgerSelect';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import OptionPicker, { type PickerOption } from '../../../../components/form/OptionPicker';
import type { StationFormValues } from './stationFormModel';

// ---------- Errors ----------

/** A list's own error (yup `min`); react-hook-form keeps a field array's under `root`. */
export const arrayError = (error: unknown) => {
  const value = error as { message?: string; root?: { message?: string } } | undefined;
  return value?.message ?? value?.root?.message;
};

export function ListError({ error }: { error: unknown }) {
  const { palette } = useAppTheme();
  const message = arrayError(error);
  if (!message) return null;
  return <Text style={[styles.listError, { color: palette.error }]}>{message}</Text>;
}

// ---------- Rows ----------

/** Saved records as picker labels, for choices the option list has not loaded (yet). */
export const knownOptions = (items: ({ id: number; name: string } | null | undefined)[]) => {
  const seen = new Set<number>();
  const options: PickerOption[] = [];
  items.forEach((item) => {
    if (item && !seen.has(item.id)) {
      seen.add(item.id);
      options.push({ value: String(item.id), label: item.name });
    }
  });
  return options;
};

type RowCardProps = {
  children: React.ReactNode;
  /** Web shows the remove box only while the list has more than one row. */
  onRemove?: () => void;
  removeLabel: string;
};

export function RowCard({ children, onRemove, removeLabel }: RowCardProps) {
  const { palette } = useAppTheme();
  return (
    <View style={[styles.row, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <View style={styles.rowBody}>{children}</View>
      {onRemove ? (
        <IconButton
          icon="close-box"
          iconColor={palette.error}
          accessibilityLabel={removeLabel}
          onPress={onRemove}
          style={styles.remove}
        />
      ) : null}
    </View>
  );
}

export function AddRowButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <View style={styles.addRow}>
      <Button mode="outlined" compact icon="plus" onPress={onPress}>
        {label}
      </Button>
    </View>
  );
}

// ---------- Cash and bank ledgers (web LedgerSelect, multiple) ----------

const CASH_AND_BANK_GROUPS = ['Cash and cash equivalents', 'Banks'];

type LedgersFieldProps = {
  control: Control<StationFormValues>;
  setValue: UseFormSetValue<StationFormValues>;
  name: 'collection_ledger_ids' | `cashiers.${number}.ledger_ids`;
  label: string;
  /** The ledgers the station already has, shown while the chart of accounts loads. */
  known: PickerOption[];
};

export function StationLedgersField({ control, setValue, name, label, known }: LedgersFieldProps) {
  const { ledgers, isLoading } = useLedgerSelectOptions({ allowedGroups: CASH_AND_BANK_GROUPS });
  const options = useMemo(() => ledgers.map((ledger) => ledgerSelectOption(ledger)), [ledgers]);

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <OptionPicker
          multiple
          label={label}
          options={options}
          knownOptions={known}
          loading={isLoading}
          value={((field.value as number[] | undefined) ?? []).map(String)}
          error={arrayError(fieldState.error)}
          // Web validates the pick at once (setValue with shouldValidate).
          onChange={(values) =>
            setValue(name, values.map(Number), { shouldValidate: true, shouldDirty: true })
          }
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  listError: { fontSize: 12, marginBottom: 6 },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
  rowBody: { flex: 1 },
  remove: { margin: 0, width: 44, height: 44 },
  addRow: { flexDirection: 'row', justifyContent: 'flex-end' },
});
