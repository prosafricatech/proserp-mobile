// Port of live-repo bioProduction/productionUnits/ProductionUnitForm.tsx: a unit's farm, group
// (the farm's active groups), name, status (on edit), type, capacity and its unit, how many
// batches it may hold at once, and what it is suitable for: species, each with some of its
// stages (none chosen means every stage). Rows without a species are left out when saving.

import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Controller, useForm, useWatch, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton, ProgressBar, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import { productionUnitsApi } from '../../../api/modules/bioProduction/productionUnits/services';
import type {
  BioProductionUnit,
  BioProductionUnitPayload,
  BioStatus,
  BioUnitType,
} from '../../../api/modules/bioProduction/types';
import { useAuth } from '../../../auth/AuthProvider';
import FormDialog from '../../../components/common/FormDialog';
import TextField from '../../../components/form/TextField';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { unitLabel, useAllMeasurementUnits } from '../../procurement/products/productsShared';
import { bioKeys } from '../bioQueries';
import BioMultiSelect from '../shared/BioMultiSelect';
import BioSelect, { useStatusOptions, type BioOption } from '../shared/BioSelect';
import InfoHint from '../shared/InfoHint';
import { FormNumber } from '../shared/NumberField';
import { useBioFarmOptions, useBioSpeciesTemplateOptions } from '../shared/bioReferenceQueries';
import { unitGroupOptions, useUnitGroups } from '../shared/useUnitGroups';

const text = dictionary.bioProduction.productionUnits;
const common = dictionary.bioProduction.common;
const masters = dictionary.masters.common;

const UNIT_TYPES: BioUnitType[] = ['pond', 'cage', 'tank', 'house', 'pen'];

type UnitFormValues = {
  farm_id: number | '';
  unit_group_id: number | '';
  name: string;
  type: BioUnitType | '';
  /** The plain number as text (NumberField). */
  capacity: string;
  capacity_unit_id: number | '';
  max_batches: string;
  status: BioStatus;
};

/** A species the unit suits, with the stages it suits (none: every stage). */
type SuitabilityRow = { species_template_id: number | ''; stages: string[] };

// The server's field names, for its validation messages.
const SERVER_FIELDS: Record<string, keyof UnitFormValues> = {
  farm_id: 'farm_id',
  unit_group_id: 'unit_group_id',
  name: 'name',
  type: 'type',
  capacity: 'capacity',
  capacity_unit_id: 'capacity_unit_id',
  max_batches: 'max_batches',
  status: 'status',
};

const emptyToNull = (value: unknown, original: unknown) =>
  original === '' || original == null ? null : value;

const schema = yup.object({
  farm_id: yup
    .number()
    .typeError(text.validation.farmRequired)
    .required(text.validation.farmRequired),
  unit_group_id: yup.number().nullable().transform(emptyToNull),
  name: yup.string().trim().required(text.validation.nameRequired),
  type: yup
    .string()
    .oneOf([...UNIT_TYPES], text.validation.typeRequired)
    .required(text.validation.typeRequired),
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
  status: yup.string().oneOf(['active', 'inactive']).required(),
});

type Props = {
  /** The unit to edit; none for a new unit. */
  unit?: BioProductionUnit | null;
  onClose: () => void;
  /** Told the server's message after a save. */
  onSaved: (message: string) => void;
};

export default function ProductionUnitForm({ unit = null, onClose, onSaved }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const statuses = useStatusOptions();
  const isEdit = !!unit?.id;
  const [errorMessage, setErrorMessage] = useState('');

  // What the unit is set up for, kept beside the form as on web.
  const [suitability, setSuitability] = useState<SuitabilityRow[]>(() =>
    (unit?.suitability ?? []).map((entry) => ({
      species_template_id: entry.species_template_id,
      stages: entry.stages,
    }))
  );
  const updateRow = (index: number, patch: Partial<SuitabilityRow>) =>
    setSuitability((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const { control, handleSubmit, setValue, setError } = useForm<UnitFormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<UnitFormValues>,
    defaultValues: {
      farm_id: unit?.farm_id ?? '',
      unit_group_id: unit?.unit_group?.id ?? unit?.unit_group_id ?? '',
      name: unit?.name ?? '',
      type: unit?.type ?? '',
      capacity: unit?.capacity != null && unit.capacity !== '' ? String(Number(unit.capacity)) : '',
      capacity_unit_id: unit?.capacity_unit?.id ?? unit?.capacity_unit_id ?? '',
      max_batches: String(unit?.max_batches ?? 1),
      status: unit?.status ?? 'active',
    },
  });
  const farmId = useWatch({ control, name: 'farm_id' });

  // ---- Choices: farms, the farm's active groups, measurement units, active species ----
  const farmsQuery = useBioFarmOptions();
  const groupsQuery = useUnitGroups(farmId || null, 'active');
  const unitsQuery = useAllMeasurementUnits();
  const templatesQuery = useBioSpeciesTemplateOptions();
  const templates = templatesQuery.data ?? [];

  const groupChoices = unitGroupOptions(groupsQuery.data);
  // Mobile: the unit's saved group stays readable when it is no longer active.
  if (
    unit?.unit_group &&
    unit.farm_id === farmId &&
    !groupChoices.some((option) => option.value === unit.unit_group?.id)
  ) {
    groupChoices.push({
      value: unit.unit_group.id,
      label: unit.unit_group.path ?? unit.unit_group.name,
    });
  }

  // ---- Save (add / update) ----
  const mutation = useMutation({
    mutationFn: (values: UnitFormValues) => {
      const payload: BioProductionUnitPayload = {
        farm_id: Number(values.farm_id),
        unit_group_id: values.unit_group_id ? Number(values.unit_group_id) : null,
        name: values.name,
        type: values.type as BioUnitType,
        capacity:
          values.capacity == null || values.capacity === '' ? null : Number(values.capacity),
        capacity_unit_id: values.capacity_unit_id ? Number(values.capacity_unit_id) : null,
        max_batches: Number(values.max_batches),
        status: values.status,
        suitability: suitability
          .filter((row) => row.species_template_id !== '')
          .map((row) => ({
            species_template_id: Number(row.species_template_id),
            stages: row.stages,
          })),
      };

      return isEdit
        ? productionUnitsApi.update({ ...payload, id: unit!.id })
        : productionUnitsApi.create(payload);
    },
    onSuccess: (data) => {
      // Web refreshes the units, farms and groups lists (their unit counts); mobile refreshes
      // every production unit query, so the units saved on the device follow too.
      void queryClient.invalidateQueries({
        queryKey: bioKeys.productionUnits.all(organizationId),
      });
      void queryClient.invalidateQueries({ queryKey: bioKeys.farms.list(organizationId) });
      void queryClient.invalidateQueries({ queryKey: bioKeys.unitGroups.list(organizationId) });
      onSaved(data?.message || (isEdit ? masters.saved : masters.created));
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

  // The species names the unit was saved with, for one no longer among the active species.
  const savedSpecies = new Map(
    (unit?.suitability ?? []).map((entry) => [entry.species_template_id, entry.species])
  );

  return (
    <FormDialog
      title={isEdit ? format(text.editTitle, { name: unit?.name ?? '' }) : text.newTitle}
      cancelLabel={common.cancel}
      submitLabel={common.submit}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={() => void handleSubmit((values) => mutation.mutate(values))()}
    >
      <ProgressBar indeterminate visible={farmsQuery.isLoading} color={palette.primary} />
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
              options={groupChoices}
              value={field.value}
              onChange={(value) => field.onChange(value === '' ? '' : Number(value))}
            />
          )}
        />

        <TextField
          control={control}
          name="name"
          label={text.labels.name}
          placeholder={text.placeholders.name}
        />

        {isEdit ? (
          <Controller
            control={control}
            name="status"
            render={({ field }) => (
              <BioSelect
                required
                label={text.labels.status}
                options={statuses}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
        ) : null}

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

        <View style={styles.hinted}>
          <View style={styles.flex}>
            <FormNumber
              control={control}
              name="max_batches"
              label={text.labels.maxBatches}
              integer
            />
          </View>
          <View style={styles.hint}>
            <InfoHint text={text.help.maxBatches} />
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.headingRow}>
            <Text style={[styles.heading, { color: palette.textPrimary }]}>
              {text.labels.suitability}
            </Text>
            <InfoHint text={text.help.suitability} />
          </View>

          {suitability.map((row, index) => {
            const template = templates.find((item) => item.id === row.species_template_id);
            const taken = suitability
              .filter((_, i) => i !== index)
              .map((other) => other.species_template_id);

            const speciesOptions: BioOption[] = templates
              .filter((item) => !taken.includes(item.id))
              .map((item) => ({ value: item.id, label: item.name }));
            if (row.species_template_id !== '' && !template) {
              speciesOptions.push({
                value: row.species_template_id,
                label: savedSpecies.get(row.species_template_id) ?? String(row.species_template_id),
              });
            }

            const stageNames = [...(template?.stages ?? [])]
              .sort((x, y) => (x.sequence ?? 0) - (y.sequence ?? 0))
              .map((stage) => stage.name);
            // Stages saved before a rename stay chosen until dropped.
            const stageOptions = [
              ...stageNames,
              ...row.stages.filter((name) => !stageNames.includes(name)),
            ].map((name) => ({ value: name, label: name }));

            return (
              <View key={index} style={[styles.suitRow, { borderColor: palette.divider }]}>
                <View style={styles.suitHeader}>
                  <View style={styles.flex}>
                    <BioSelect
                      label={text.labels.species}
                      options={speciesOptions}
                      value={row.species_template_id}
                      onChange={(value) =>
                        updateRow(index, {
                          species_template_id: value === '' ? '' : Number(value),
                          stages: [],
                        })
                      }
                    />
                  </View>
                  <IconButton
                    icon="delete-outline"
                    iconColor={palette.error}
                    style={styles.remove}
                    accessibilityLabel={text.buttons.removeSpecies}
                    onPress={() => setSuitability((rows) => rows.filter((_, i) => i !== index))}
                  />
                </View>
                <BioMultiSelect
                  label={text.labels.suitableStages}
                  disabled={!template}
                  options={stageOptions}
                  value={row.stages}
                  onChange={(value) => updateRow(index, { stages: value.map(String) })}
                  helperText={row.stages.length ? undefined : text.labels.allStages}
                />
              </View>
            );
          })}

          <Button
            icon="plus"
            compact
            style={styles.add}
            onPress={() =>
              setSuitability((rows) => [...rows, { species_template_id: '', stages: [] }])
            }
          >
            {text.buttons.addSpecies}
          </Button>
        </View>
      </View>
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  fields: { gap: 12 },
  flex: { flex: 1 },
  pair: { flexDirection: 'row', gap: 12 },
  hinted: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  // Lines the info button up with the field under its label.
  hint: { paddingTop: 22 },
  section: { gap: 8 },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  heading: { fontFamily: fonts.semiBold, fontSize: 14 },
  suitRow: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 8 },
  suitHeader: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  remove: { margin: 0, width: 44, height: 44, marginBottom: 6 },
  add: { alignSelf: 'flex-start' },
});
