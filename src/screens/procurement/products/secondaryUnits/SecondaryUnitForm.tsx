import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage } from '../../../../api/client';
import { productsApi } from '../../../../api/modules/procurement/products/services';
import type { Product } from '../../../../api/modules/procurement/products/types';
import FormDialog from '../../../../components/common/FormDialog';
import { SelectInput } from '../../../../components/form/SelectField';
import TextField from '../../../../components/form/TextField';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { procurementOptionsKey, useProductOptions } from '../../shared/useProcurementOptions';
import {
  productKeys,
  unitLabel,
  useAllMeasurementUnits,
  useOrganizationId,
} from '../productsShared';

const t = dictionary.procurement.products.list.secondaryForm;
const v = t.errors.validation;
const tips = dictionary.tooltips;

const schema = yup.object({
  secondary_units: yup.array().of(
    yup.object().shape({
      measurement_unit_id: yup
        .string()
        .required(v.measurementUnit.required)
        .typeError(v.measurementUnit.typeError),
      conversion_factor: yup
        .number()
        .required(v.conversionFactor.required)
        .typeError(v.conversionFactor.typeError),
    })
  ),
});

type FormValues = {
  secondary_units: { measurement_unit_id: string; conversion_factor: string }[];
};

const emptyRow = { measurement_unit_id: '', conversion_factor: '' };

type Props = {
  product: Product;
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo productsListItem/secondaryUnits/SecondaryUnitForm.jsx: add one or more
// secondary units (each with its conversion factor) to a product.
export default function SecondaryUnitForm({ product, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const organizationId = useOrganizationId();
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');
  const unitsQuery = useAllMeasurementUnits();
  const productOptionsQuery = useProductOptions();

  const { control, handleSubmit, setValue, setError, clearErrors, getValues } = useForm<FormValues>(
    {
      resolver: yupResolver(schema) as never,
      defaultValues: { secondary_units: [emptyRow] },
    }
  );
  const { fields, append, remove } = useFieldArray({ control, name: 'secondary_units' });

  // Web: every unit except the primary one and those the product already has.
  const unitOptions = useMemo(() => {
    const existing = (productOptionsQuery.data ?? []).find(
      (option) => option.id === product.id
    )?.secondary_units;
    return (unitsQuery.data ?? [])
      .filter(
        (unit) =>
          Number(unit.id) !== product.measurement_unit_id &&
          !(existing ?? []).some((secondaryUnit) => secondaryUnit.id === Number(unit.id))
      )
      .map((unit) => ({ value: String(unit.id), label: unitLabel(unit) }));
  }, [unitsQuery.data, productOptionsQuery.data, product.id, product.measurement_unit_id]);

  // ---- Save ----
  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      productsApi.addSecondaryUnits({
        id: product.id,
        secondary_units: values.secondary_units.map((row) => ({
          measurement_unit_id: Number(row.measurement_unit_id),
          conversion_factor: Number(row.conversion_factor),
        })),
      }),
    onSuccess: () => {
      onClose();
      onNotice(t.messages.createSuccess);
      void queryClient.invalidateQueries({
        queryKey: productKeys.secondaryUnits(organizationId, product.id),
      });
      void queryClient.invalidateQueries({
        queryKey: procurementOptionsKey(organizationId, 'products'),
      });
    },
    onError: (error) =>
      setErrorMessage(
        getErrorMessage(
          error,
          dictionary.procurement.forms.products.secondaryUnits.messages.addFailed
        )
      ),
  });

  return (
    <FormDialog
      title={t.title}
      cancelLabel={t.buttons.cancel}
      submitLabel={t.buttons.submit}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={() => void handleSubmit((values) => mutation.mutate(values))()}
    >
      {fields.map((field, index) => (
        <View key={field.id} style={[styles.row, { borderColor: palette.divider }]}>
          <View style={styles.flex}>
            <Controller
              control={control}
              name={`secondary_units.${index}.measurement_unit_id`}
              render={({ field: { value }, fieldState: { error } }) => (
                <SelectInput
                  label={t.labels.secondaryMeasurementUnit}
                  options={unitOptions}
                  value={value}
                  error={error?.message}
                  onChange={(option) => {
                    const name = `secondary_units.${index}.measurement_unit_id` as const;
                    const taken = getValues('secondary_units').some(
                      (row, rowIndex) =>
                        rowIndex !== index && row.measurement_unit_id === option.value
                    );
                    if (taken) {
                      // WEB-QUIRK kept: the duplicate warning is shown but does not block
                      // the submit (the resolver clears manual errors on submit, as on web).
                      setValue(name, option.value, { shouldDirty: true });
                      setError(name, {
                        type: 'manual',
                        message:
                          dictionary.procurement.forms.products.secondaryUnits.errors.validation
                            .unitExists,
                      });
                    } else {
                      clearErrors(name);
                      setValue(name, option.value, { shouldDirty: true, shouldValidate: true });
                    }
                  }}
                />
              )}
            />
            <TextField
              control={control}
              name={`secondary_units.${index}.conversion_factor`}
              label={t.labels.conversionFactor}
              keyboardType="decimal-pad"
            />
          </View>
          {fields.length > 1 ? (
            <IconButton
              icon="close-box"
              iconColor={palette.error}
              style={styles.remove}
              accessibilityLabel={tips.removeGroup}
              onPress={() => remove(index)}
            />
          ) : null}
        </View>
      ))}
      <View style={styles.addRow}>
        <Button
          mode="outlined"
          icon="plus"
          accessibilityLabel={tips.addGroup}
          onPress={() => append(emptyRow)}
        >
          {t.buttons.add}
        </Button>
      </View>
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', borderBottomWidth: 1, marginBottom: 8 },
  flex: { flex: 1 },
  remove: { marginTop: 25 },
  addRow: { flexDirection: 'row', justifyContent: 'flex-end' },
});
