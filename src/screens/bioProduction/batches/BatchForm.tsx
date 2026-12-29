// Port of live-repo bioProduction/batches/BatchForm.tsx: stocks a new batch on the chosen farm,
// with its species and starting stage, the production unit, when it started, how many were
// stocked, their average weight (typed in the species' unit, sent in grams) and remarks. Units
// at their limit, or not set up for the species at the starting stage, are listed but cannot be
// chosen. Once saved, the new batch opens.
//
// Web clears the chosen unit in an effect once a new species or starting stage no longer suits
// it. Mobile shows the unit field empty while the unit does not suit, and asks for a unit again
// on save. The form renders in the root portal, outside the navigator, so the new batch opens
// through navigationRef.

import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React from 'react';
import { Controller, useForm, useWatch, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import * as yup from 'yup';
import { getFieldErrors } from '../../../api/client';
import { batchesApi } from '../../../api/modules/bioProduction/batches/services';
import { speciesTemplatesApi } from '../../../api/modules/bioProduction/speciesTemplates/services';
import type { BioFarm, BioProductionUnit } from '../../../api/modules/bioProduction/types';
import { useAuth } from '../../../auth/AuthProvider';
import TextField from '../../../components/form/TextField';
import { dictionary, format } from '../../../i18n';
import { navigationRef } from '../../../navigation/navigationRef';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { bioKeys } from '../bioQueries';
import BioSelect from '../shared/BioSelect';
import { useBioFarmUnits, useBioSpeciesTemplateOptions } from '../shared/bioReferenceQueries';
import { nowStamp } from '../shared/dateTime';
import { FormNumber } from '../shared/NumberField';
import { unitOccupancy } from '../shared/unitOccupancy';
import { unitSuits } from '../shared/unitSuitability';
import { toGrams, withUnit } from '../shared/weightUnit';
import ActionDialog, { FormDate, showFieldErrors } from './dialogs/ActionDialog';

const text = dictionary.bioProduction.batches;
const validation = text.validation;

const schema = yup.object({
  species_template_id: yup
    .number()
    .typeError(validation.templateRequired)
    .required(validation.templateRequired),
  species_template_stage_id: yup
    .number()
    .transform((value, original) => (original === '' ? null : value))
    .nullable(),
  production_unit_id: yup
    .number()
    .typeError(validation.unitRequired)
    .required(validation.unitRequired),
  start_date: yup.string().required(validation.dateRequired),
  initial_quantity: yup
    .number()
    .typeError(validation.quantityRequired)
    .integer(validation.quantityRequired)
    .min(1, validation.quantityRequired)
    .required(validation.quantityRequired),
  average_weight_g: yup
    .number()
    .transform((value, original) => (original === '' || original == null ? null : value))
    .nullable()
    .min(0, validation.numberInvalid)
    .typeError(validation.numberInvalid),
  remarks: yup.string().nullable(),
});

// Choices hold an id or '' (nothing chosen); numbers are typed as text.
type FormValues = {
  species_template_id: number | '';
  species_template_stage_id: number | '';
  production_unit_id: number | '';
  start_date: string;
  initial_quantity: string;
  average_weight_g: string;
  remarks: string;
};

type Props = {
  /** The farm chosen at the top of the page (web useBioFarm). */
  farm: BioFarm;
  onClose: () => void;
  /** The page's notice (web success snackbar). */
  onNotice: (message: string) => void;
};

const isEmpty = (value: unknown) => value == null || value === '';

const toChoice = (value: string | number): number | '' => (value === '' ? '' : Number(value));

export default function BatchForm({ farm, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const recordingStart = authOrganization?.organization.recording_start_date;

  const { control, handleSubmit, setValue, setError } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: {
      species_template_id: '',
      species_template_stage_id: '',
      production_unit_id: '',
      start_date: nowStamp(),
      initial_quantity: '',
      average_weight_g: '',
      remarks: '',
    },
  });
  const [templateId, stageId, chosenUnitId] = useWatch({
    control,
    name: ['species_template_id', 'species_template_stage_id', 'production_unit_id'],
  });

  // ---------- Choices: the active species, the chosen one's stages, the farm's units ----------

  const templatesQuery = useBioSpeciesTemplateOptions();
  const templates = templatesQuery.data ?? [];
  const chosenTemplate = templates.find((item) => item.id === Number(templateId));

  const { data: template } = useQuery({
    queryKey: bioKeys.speciesTemplates.detail(organizationId, templateId || undefined),
    queryFn: () => speciesTemplatesApi.get(Number(templateId)),
    enabled: organizationId != null && !!templateId,
  });

  const unitsQuery = useBioFarmUnits(farm.id);
  const units = unitsQuery.data ?? [];

  // The stage the batch starts in (the first, unless another is chosen): units must be set up
  // for it.
  const startStage = [...(template?.stages ?? [])]
    .sort((x, y) => (x.sequence ?? 0) - (y.sequence ?? 0))
    .find((stage) => (stageId !== '' ? stage.id === stageId : true));
  const suitsUnit = (unit: BioProductionUnit) => unitSuits(unit, template?.id, startStage?.name);

  // A chosen unit that no longer suits the species and stage counts as not chosen.
  const chosenUnit = units.find((unit) => unit.id === chosenUnitId);
  const unitValue = chosenUnit && !suitsUnit(chosenUnit) ? '' : chosenUnitId;

  const unitOptions = units.map((unit) => {
    const { held, max, full, names } = unitOccupancy(unit);
    const suits = suitsUnit(unit);

    return {
      value: unit.id,
      label: unit.name,
      disabled: full || !suits,
      hint: !suits
        ? format(text.labels.notSetUp, {
            species: template?.name ?? '',
            stage: startStage?.name ?? '',
          })
        : full
          ? format(text.labels.occupiedBy, { batches: names })
          : held > 0
            ? format(text.labels.partlyOccupied, { held: String(held), max: String(max) })
            : (unit.unit_group?.path ?? undefined),
    };
  });

  // ---------- Save ----------

  const { mutate, isPending, error, reset } = useMutation({
    mutationFn: batchesApi.create,
    onSuccess: (data) => {
      onClose();
      onNotice(data.message);
      void queryClient.invalidateQueries({ queryKey: bioKeys.batches.list(organizationId) });
      if (navigationRef.isReady()) {
        navigationRef.navigate('App', { screen: 'BioBatchDetail', params: { id: data.id } });
      }
    },
    // Web shows the error in a snackbar; mobile shows it in the form, which stays open, and puts
    // validation messages under their fields as well.
    onError: (failure) => showFieldErrors(setError)(getFieldErrors(failure)),
  });

  const submit = handleSubmit((data) => {
    if (unitValue === '') {
      setError('production_unit_id', { type: 'validate', message: validation.unitRequired });
      return;
    }

    mutate({
      farm_id: farm.id,
      species_template_id: Number(data.species_template_id),
      species_template_stage_id: isEmpty(data.species_template_stage_id)
        ? null
        : Number(data.species_template_stage_id),
      production_unit_id: Number(data.production_unit_id),
      start_date: data.start_date,
      initial_quantity: Number(data.initial_quantity),
      average_weight_g: isEmpty(data.average_weight_g)
        ? null
        : toGrams(Number(data.average_weight_g), chosenTemplate?.weight_unit),
      remarks: data.remarks,
    });
  });

  return (
    <ActionDialog
      title={text.newTitle}
      loading={isPending}
      error={error}
      onErrorDismiss={reset}
      onClose={onClose}
      onSubmit={submit}
    >
      {/* Web shows the farm under the title. */}
      <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
        {farm.name}
      </Text>

      <Controller
        name="species_template_id"
        control={control}
        render={({ field, fieldState }) => (
          <BioSelect
            required
            label={text.labels.species}
            loading={templatesQuery.isLoading}
            options={templates.map((item) => ({ value: item.id, label: item.name }))}
            value={field.value}
            // A new species starts from its first stage again.
            onChange={(value) => {
              field.onChange(toChoice(value));
              setValue('species_template_stage_id', '');
            }}
            error={fieldState.error?.message}
          />
        )}
      />

      <Controller
        name="species_template_stage_id"
        control={control}
        render={({ field }) => (
          <BioSelect
            label={text.labels.startStage}
            disabled={!template}
            options={(template?.stages ?? []).map((stage) => ({
              value: Number(stage.id),
              label: stage.name,
            }))}
            value={field.value}
            onChange={(value) => field.onChange(toChoice(value))}
          />
        )}
      />

      <Controller
        name="production_unit_id"
        control={control}
        render={({ field, fieldState }) => (
          <BioSelect
            required
            label={text.labels.unit}
            loading={unitsQuery.isLoading}
            options={unitOptions}
            value={unitValue}
            onChange={(value) => field.onChange(toChoice(value))}
            error={fieldState.error?.message}
          />
        )}
      />

      <FormDate
        control={control}
        name="start_date"
        label={text.labels.startDate}
        minDate={recordingStart}
      />

      <View style={styles.pair}>
        <View style={styles.flex}>
          <FormNumber
            control={control}
            name="initial_quantity"
            integer
            label={text.labels.initialQuantity}
          />
        </View>
        <View style={styles.flex}>
          <FormNumber
            control={control}
            name="average_weight_g"
            label={withUnit(text.labels.averageWeight, chosenTemplate?.weight_unit)}
          />
        </View>
      </View>

      <TextField control={control} name="remarks" label={text.labels.remarks} />
    </ActionDialog>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
});
