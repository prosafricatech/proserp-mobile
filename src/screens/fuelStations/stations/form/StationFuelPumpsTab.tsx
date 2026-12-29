// Port of the Fuel Pumps tab of live-repo fuelStation/Stations/StationForm.tsx: the station's
// pumps, each with the fuel it sells (web ProductSelect: every product, labelled "Name (Type)"),
// a name and the tank it draws from (web StoreSelector with sub-stores), and Add Fuel Pump.
// Both pickers can be cleared, like web's Autocomplete.

import React, { useMemo } from 'react';
import {
  Controller,
  type Control,
  type UseFieldArrayReturn,
  type UseFormSetValue,
} from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import TextField from '../../../../components/form/TextField';
import { dictionary } from '../../../../i18n';
import OptionPicker, { type PickerOption } from '../../../../components/form/OptionPicker';
import { storePickerOptions, storeTreeOptions } from '../../../../components/form/storeTree';
import {
  productOptionLabel,
  useProductOptions,
  useStoreOptions,
} from '../../../procurement/shared/useProcurementOptions';
import { newFuelPump, type StationFormValues } from './stationFormModel';
import { AddRowButton, ListError, RowCard } from './stationFormParts';

const t = dictionary.fuelStations.stations;
const tips = dictionary.tooltips;

type Props = {
  control: Control<StationFormValues>;
  setValue: UseFormSetValue<StationFormValues>;
  fuelPumps: UseFieldArrayReturn<StationFormValues, 'fuel_pumps'>;
  /** The list's own error (at least one pump). */
  error: unknown;
  /** The fuels and tanks the station's pumps already use. */
  knownProducts: PickerOption[];
  knownTanks: PickerOption[];
};

/** A picked id as the picker's value: nothing while it is web's ''. */
const pickedValue = (value: unknown) =>
  value === '' || value === null || value === undefined ? [] : [String(value)];

export default function StationFuelPumpsTab({
  control,
  setValue,
  fuelPumps,
  error,
  knownProducts,
  knownTanks,
}: Props) {
  const { fields, append, remove } = fuelPumps;

  // ---------- Options (web ProductsSelectProvider, StoreSelector allowSubStores) ----------
  const productsQuery = useProductOptions();
  const productOptions = useMemo<PickerOption[]>(
    () =>
      (productsQuery.data ?? []).map((product) => ({
        value: String(product.id),
        label: productOptionLabel(product),
      })),
    [productsQuery.data]
  );

  const storesQuery = useStoreOptions();
  const tankOptions = useMemo(
    () => storePickerOptions(storeTreeOptions(storesQuery.data ?? [])),
    [storesQuery.data]
  );

  return (
    <View style={styles.tab}>
      {fields.map((field, index) => (
        <RowCard
          key={field.id}
          removeLabel={tips.removeFuelPump}
          onRemove={fields.length > 1 ? () => remove(index) : undefined}
        >
          <Controller
            control={control}
            name={`fuel_pumps.${index}.product_id`}
            render={({ field: product, fieldState }) => (
              <OptionPicker
                label={t.labels.fuel}
                options={productOptions}
                knownOptions={knownProducts}
                loading={productsQuery.isLoading}
                clearable
                value={pickedValue(product.value)}
                error={fieldState.error?.message}
                onChange={(values) =>
                  setValue(
                    `fuel_pumps.${index}.product_id`,
                    values.length ? Number(values[0]) : '',
                    { shouldValidate: true, shouldDirty: true }
                  )
                }
              />
            )}
          />
          <TextField
            control={control}
            name={`fuel_pumps.${index}.name`}
            label={t.labels.pumpName}
          />
          <Controller
            control={control}
            name={`fuel_pumps.${index}.tank_id`}
            render={({ field: tank, fieldState }) => (
              <OptionPicker
                label={t.labels.tank}
                options={tankOptions}
                knownOptions={knownTanks}
                loading={storesQuery.isLoading}
                clearable
                value={pickedValue(tank.value)}
                error={fieldState.error?.message}
                onChange={(values) =>
                  setValue(`fuel_pumps.${index}.tank_id`, values.length ? Number(values[0]) : '', {
                    shouldValidate: true,
                    shouldDirty: true,
                  })
                }
              />
            )}
          />
        </RowCard>
      ))}

      <ListError error={error} />
      <AddRowButton
        label={t.buttons.addFuelPump}
        onPress={() => append(newFuelPump(), { shouldFocus: false })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tab: { gap: 10 },
});
