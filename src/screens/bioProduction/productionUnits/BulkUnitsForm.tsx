// Port of live-repo bioProduction/productionUnits/BulkUnitsForm.tsx: makes a run of units at
// once from a name prefix and the numbers from one to another (3G1C, 1 to 10 gives 3G1C1 ...
// 3G1C10), all on one farm and group with the same type, capacity and batch limit. The preview
// and the submit button say how many units it makes.

import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Controller, useForm, useWatch, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import { productionUnitsApi } from '../../../api/modules/bioProduction/productionUnits/services';
import type { BioBulkUnitsPayload, BioUnitType } from '../../../api/modules/bioProduction/types';
import { useAuth } from '../../../auth/AuthProvider';
import FormDialog from '../../../components/common/FormDialog';
import TextField from '../../../components/form/TextField';
import { dictionary, format } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { unitLabel, useAllMeasurementUnits } from '../../procurement/products/productsShared';
import { bioKeys } from '../bioQueries';
import BioSelect from '../shared/BioSelect';
import { FormNumber } from '../shared/NumberField';
import { useBioFarmOptions } from '../shared/bioReferenceQueries';
import { unitGroupOptions, useUnitGroups } from '../shared/useUnitGroups';

const text = dictionary.bioProduction.productionUnits;
const bulk = text.bulk;
const common = dictionary.bioProduction.common;
const masters = dictionary.masters.common;

const UNIT_TYPES: BioUnitType[] = ['pond', 'cage', 'tank', 'house', 'pen'];

type BulkFormValues = {
  farm_id: number | '';
  unit_group_id: number | '';
  type: BioUnitType | '';
  prefix: string;
  /** Plain numbers as text (NumberField). */
  from: string;
  to: string;
  capacity: string;
  capacity_unit_id: number | '';
  max_batches: string;
};

// The server's field names, for its validation messages.
const SERVER_FIELDS: Record<string, keyof BulkFormValues> = {
  farm_id: 'farm_id',
  unit_group_id: 'unit_group_id',
  type: 'type',
  prefix: 'prefix',
  from: 'from',
  to: 'to',
  capacity: 'capacity',
  capacity_unit_id: 'capacity_unit_id',
  max_batches: 'max_batches',
};

const emptyToNull = (value: unknown, original: unknown) =>
  original === '' || original == null ? null : value;

const schema = yup.object({
  farm_id: yup
    .number()
    .typeError(text.validation.farmRequired)
    .required(text.validation.farmRequired),
  unit_group_id: yup.number().nullable().transform(emptyToNull),
  type: yup
    .string()
    .oneOf([...UNIT_TYPES], text.validation.typeRequired)
    .required(text.validation.typeRequired),
  prefix: yup.string().trim().required(bulk.validation.prefixRequired),
  from: yup
    .number()
    .typeError(bulk.validation.numberInvalid)
    .integer(bulk.validation.numberInvalid)
    .min(0, bulk.validation.numberInvalid)
    .required(bulk.validation.numberInvalid),
  to: yup
    .number()
    .typeError(bulk.validation.numberInvalid)
    .integer(bulk.validation.numberInvalid)
    .min(yup.ref('from'), bulk.validation.toBeforeFrom)
    .required(bulk.validation.numberInvalid),
  capacity: yup
    .number()
    .transform(emptyToNull)
    .nullable()
    .min(0, text.validation.capacityInvalid)
    .typeError(text.validation.capacityInvalid),
  capacity_unit_id: yup.number().nullable().transform(emptyToNull),
  max_batches: yup
    .number()
    .typeError(text.validation.maxBatchesInvalid)
    .integer(text.validation.maxBatchesInvalid)
    .min(1, text.validation.maxBatchesInvalid)
    .required(text.validation.maxBatchesInvalid),
});

type Props = {
  onClose: () => void;
  /** Told the server's message after a save. */
  onSaved: (message: string) => void;
};

export default function BulkUnitsForm({ onClose, onSaved }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');

  const { control, handleSubmit, setValue, setError } = useForm<BulkFormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<BulkFormValues>,
    defaultValues: {
      farm_id: '',
      unit_group_id: '',
      type: '',
      prefix: '',
      from: '1',
      to: '10',
      capacity: '',
      capacity_unit_id: '',
      max_batches: '1',
    },
  });
  const [farmId, prefix, from, to] = useWatch({
    control,
    name: ['farm_id', 'prefix', 'from', 'to'],
  });

  // ---- Choices: farms, the farm's active groups, measurement units ----
  const farmsQuery = useBioFarmOptions();
  const groupsQuery = useUnitGroups(farmId || null, 'active');
  const unitsQuery = useAllMeasurementUnits();

  const count =
    from !== '' && to !== '' && Number(to) >= Number(from) ? Number(to) - Number(from) + 1 : 0;

  // ---- Save ----
  const mutation = useMutation({
    mutationFn: (values: BulkFormValues) => {
      const payload: BioBulkUnitsPayload = {
        farm_id: Number(values.farm_id),
        unit_group_id: values.unit_group_id ? Number(values.unit_group_id) : null,
        type: values.type as BioUnitType,
        prefix: values.prefix,
        from: Number(values.from),
        to: Number(values.to),
        capacity:
          values.capacity == null || values.capacity === '' ? null : Number(values.capacity),
        capacity_unit_id: values.capacity_unit_id ? Number(values.capacity_unit_id) : null,
        max_batches: Number(values.max_batches),
      };

      return productionUnitsApi.createMany(payload);
    },
    onSuccess: (data) => {
      // Web refreshes the units and groups lists; mobile refreshes every production unit query,
      // so the units saved on the device follow too.
      void queryClient.invalidateQueries({
        queryKey: bioKeys.productionUnits.all(organizationId),
      });
      void queryClient.invalidateQueries({ queryKey: bioKeys.unitGroups.list(organizationId) });
      onSaved(data?.message || masters.created);
      onClose();
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) => {
        const name = SERVER_FIELDS[field];
        if (name) setError(name, { message });
      });
      setErrorMessage(getErrorMessage(error, masters.failed));
    },
  });

  return (
    <FormDialog
      title={bulk.title}
      cancelLabel={common.cancel}
      submitLabel={format(bulk.submit, { count })}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={() => void handleSubmit((values) => mutation.mutate(values))()}
    >
      <View style={styles.fields}>
        <Controller
          control={control}
          name="farm_id"
          render={({ field, fieldState }) => (
            <BioSelect
              required
              label={text.labels.farm}
              loading={farmsQuery.isLoading}
              options={(farmsQuery.data ?? []).map((farm) => ({
                value: farm.id,
                label: farm.name,
              }))}
              value={field.value}
              onChange={(value) => {
                field.onChange(value === '' ? '' : Number(value));
                setValue('unit_group_id', '');
              }}
              error={fieldState.error?.message ?? !!fieldState.error}
            />
          )}
        />

        <Controller
          control={control}
          name="unit_group_id"
          render={({ field }) => (
            <BioSelect
              disabled={!farmId}
              loading={groupsQuery.isLoading}
              label={text.labels.group}
              options={unitGroupOptions(groupsQuery.data)}
              value={field.value}
              onChange={(value) => field.onChange(value === '' ? '' : Number(value))}
            />
          )}
        />

        <TextField
          control={control}
          name="prefix"
          label={bulk.labels.prefix}
          placeholder={bulk.placeholders.prefix}
        />

        <View style={styles.pair}>
          <View style={styles.flex}>
            <FormNumber control={control} name="from" label={bulk.labels.from} integer />
          </View>
          <View style={styles.flex}>
            <FormNumber control={control} name="to" label={bulk.labels.to} integer />
          </View>
        </View>

        <Controller
          control={control}
          name="type"
          render={({ field, fieldState }) => (
            <BioSelect
              required
              label={text.labels.type}
              options={UNIT_TYPES.map((type) => ({ value: type, label: text.types[type] }))}
              value={field.value}
              onChange={field.onChange}
              error={fieldState.error?.message ?? !!fieldState.error}
            />
          )}
        />

        {count > 0 && prefix.trim() !== '' ? (
          <View style={[styles.preview, { borderColor: palette.info }]}>
            <Text style={{ color: palette.textPrimary }}>
              {format(bulk.preview, {
                first: `${prefix.trim()}${from}`,
                last: `${prefix.trim()}${to}`,
                count,
              })}
            </Text>
          </View>
        ) : null}

        <View style={styles.pair}>
          <View style={styles.flex}>
            <FormNumber control={control} name="capacity" label={text.labels.capacity} />
          </View>
          <View style={styles.flex}>
            <Controller
              control={control}
              name="capacity_unit_id"
              render={({ field }) => (
                <BioSelect
                  label={text.labels.capacityUnit}
                  loading={unitsQuery.isLoading}
                  options={(unitsQuery.data ?? []).map((measurement) => ({
                    value: Number(measurement.id),
                    label: unitLabel(measurement),
                  }))}
                  value={field.value}
                  onChange={(value) => field.onChange(value === '' ? '' : Number(value))}
                />
              )}
            />
          </View>
        </View>

        <FormNumber control={control} name="max_batches" label={text.labels.maxBatches} integer />
      </View>
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  fields: { gap: 12 },
  flex: { flex: 1 },
  pair: { flexDirection: 'row', gap: 12 },
  preview: { borderWidth: 1, borderRadius: 10, padding: 12 },
});
