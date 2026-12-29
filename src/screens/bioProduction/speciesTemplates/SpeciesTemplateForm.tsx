// Port of live-repo bioProduction/speciesTemplates/SpeciesTemplateForm.tsx: a species template's
// name, how it is tracked, what its animals are counted as, the weight unit its weights are
// entered in, its status (on edit), the products it yields and a description; then its stages
// (TemplateStage, with StageActivities) and its feeding table (FeedingBands). The form holds
// weights in the template's unit; the server keeps grams. A list row has no stages, so editing
// loads the full template first.

import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import {
  Controller,
  useFieldArray,
  useForm,
  useWatch,
  type Path,
  type Resolver,
} from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, Divider, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import { speciesTemplatesApi } from '../../../api/modules/bioProduction/speciesTemplates/services';
import type {
  BioSpeciesTemplate,
  BioSpeciesTemplatePayload,
  BioUnitType,
} from '../../../api/modules/bioProduction/types';
import { useAuth } from '../../../auth/AuthProvider';
import FormDialog from '../../../components/common/FormDialog';
import { EmptyState, ErrorState } from '../../../components/common/ScreenState';
import TextField from '../../../components/form/TextField';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import {
  productOptionLabel,
  useProductOptions,
} from '../../procurement/shared/useProcurementOptions';
import { bioKeys } from '../bioQueries';
import BioMultiSelect from '../shared/BioMultiSelect';
import BioSelect, { useStatusOptions, type BioOption } from '../shared/BioSelect';
import InfoHint from '../shared/InfoHint';
import { isUnavailableOffline } from '../shared/bioReferenceQueries';
import { useBioAccess } from '../shared/useBioAccess';
import { fromGrams, normalizeUnit, toGrams, type WeightUnit } from '../shared/weightUnit';
import FeedingBands from './FeedingBands';
import TemplateStage from './TemplateStage';
import { asText, emptyStage, isBlank, type TemplateFormValues } from './speciesTemplateFormValues';

const text = dictionary.bioProduction.speciesTemplates;
const common = dictionary.bioProduction.common;
const masters = dictionary.masters.common;

const TRACKING_MODES = [
  { value: 'batch', label: text.trackingModes.batch },
  { value: 'individual', label: text.trackingModes.individual },
];
const WEIGHT_UNITS = [
  { value: 'g', label: text.weightUnits.g },
  { value: 'kg', label: text.weightUnits.kg },
];

// ---------- Validation ----------

// An empty number box means "not set", not zero or NaN.
const optionalNumber = (message: string) =>
  yup
    .number()
    .transform((value, original) => (isBlank(original) ? null : value))
    .nullable()
    .min(0, message)
    .typeError(message);

const schema = yup.object({
  name: yup.string().trim().required(text.validation.nameRequired),
  description: yup.string().nullable(),
  tracking_mode: yup.string().oneOf(['batch', 'individual']).required(),
  count_label: yup.string().trim().max(30, text.validation.countLabelMax).nullable(),
  status: yup.string().oneOf(['active', 'inactive']).required(),
  stages: yup
    .array()
    .min(1, text.validation.atLeastOneStage)
    .of(
      yup.object({
        name: yup.string().trim().required(text.validation.stageNameRequired),
        purpose: yup.string().oneOf(['consumable', 'bearer']).required(),
        expected_duration_days: optionalNumber(text.validation.numberInvalid),
        entry_weight_g: optionalNumber(text.validation.numberInvalid),
        target_weight_g: optionalNumber(text.validation.numberInvalid),
        normal_mortality_pct: optionalNumber(text.validation.mortalityRange).max(
          100,
          text.validation.mortalityRange
        ),
        useful_life_days: optionalNumber(text.validation.numberInvalid),
        salvage_value_per_head: optionalNumber(text.validation.numberInvalid),
        activities: yup.array().of(
          yup.object({
            name: yup.string().trim().required(text.validation.activityNameRequired),
            frequency_days: yup
              .number()
              .transform((value, original) => (isBlank(original) ? undefined : value))
              .typeError(text.validation.activityEvery)
              .required(text.validation.activityEvery)
              .integer(text.validation.activityEvery)
              .min(1, text.validation.activityEvery),
            grace_days: optionalNumber(text.validation.numberInvalid).integer(
              text.validation.numberInvalid
            ),
          })
        ),
      })
    ),
});

// The server's field names that match a box on the form, for its validation messages.
const TOP_FIELDS = ['name', 'description', 'tracking_mode', 'count_label', 'weight_unit', 'status'];
const NESTED_FIELD =
  /^stages\.\d+\.(name|purpose|expected_duration_days|entry_weight_g|target_weight_g|normal_mortality_pct|useful_life_days|salvage_value_per_head|activities\.\d+\.(name|frequency_days|grace_days))$/;

// ---------- The saved template as form values, and the form values as the request ----------

const toFormValues = (template: BioSpeciesTemplate | null): TemplateFormValues => {
  const unit = template?.weight_unit;
  const weight = (grams?: number | string | null) =>
    isBlank(grams) ? '' : String(fromGrams(Number(grams), unit));
  const plain = (value?: number | string | null) => (isBlank(value) ? '' : String(Number(value)));

  return {
    name: template?.name ?? '',
    description: template?.description ?? '',
    tracking_mode: template?.tracking_mode ?? 'batch',
    // Web starts a new template at the English 'fish'; mobile uses the dictionary word.
    count_label: template?.count_label ?? common.defaultAnimals,
    weight_unit: normalizeUnit(unit),
    status: template?.status ?? 'active',
    products: (template?.products ?? []).map((product) => product.id),
    feeding_bands: (template?.feeding_bands ?? []).map((band) => ({
      from_weight_g: String(fromGrams(Number(band.from_weight_g), unit)),
      to_weight_g: String(fromGrams(Number(band.to_weight_g), unit)),
      rate_start_pct: String(Number(band.rate_start_pct)),
      rate_end_pct: plain(band.rate_end_pct),
      feed_products: (band.feeds ?? []).map((feed) => ({
        product_id: feed.product_id,
        share_pct: feed.share_pct,
      })),
    })),
    stages: template?.stages?.length
      ? template.stages.map((stage) => ({
          name: stage.name,
          purpose: stage.purpose,
          expected_duration_days: asText(stage.expected_duration_days),
          entry_weight_g: weight(stage.entry_weight_g),
          target_weight_g: weight(stage.target_weight_g),
          normal_mortality_pct: plain(stage.normal_mortality_pct),
          useful_life_days: asText(stage.useful_life_days),
          salvage_value_per_head: plain(stage.salvage_value_per_head),
          activities: (stage.activities ?? []).map((activity) => ({
            name: activity.name,
            frequency_days: asText(activity.frequency_days),
            grace_days: asText(activity.grace_days ?? 0),
            unit_types: (activity.unit_types ?? []) as BioUnitType[],
          })),
        }))
      : [emptyStage()],
  };
};

const numberOrNull = (value: unknown) => (isBlank(value) ? null : Number(value));
const gramsOrNull = (value: unknown, unit: WeightUnit) =>
  isBlank(value) ? null : toGrams(Number(value), unit);

/** Weights in grams; bands missing a weight or the start rate are left out; products as ids. */
const toPayload = (values: TemplateFormValues): BioSpeciesTemplatePayload => ({
  name: values.name,
  description: values.description,
  tracking_mode: values.tracking_mode,
  count_label: values.count_label,
  weight_unit: values.weight_unit,
  status: values.status,
  stages: values.stages.map((stage) => ({
    name: stage.name,
    purpose: stage.purpose,
    expected_duration_days: numberOrNull(stage.expected_duration_days),
    entry_weight_g: gramsOrNull(stage.entry_weight_g, values.weight_unit),
    target_weight_g: gramsOrNull(stage.target_weight_g, values.weight_unit),
    normal_mortality_pct: numberOrNull(stage.normal_mortality_pct),
    useful_life_days: numberOrNull(stage.useful_life_days),
    salvage_value_per_head: numberOrNull(stage.salvage_value_per_head),
    activities: (stage.activities ?? []).map((activity) => ({
      name: activity.name,
      frequency_days: Number(activity.frequency_days),
      grace_days: numberOrNull(activity.grace_days),
      unit_types: activity.unit_types,
    })),
  })),
  feeding_bands: (values.feeding_bands ?? [])
    .filter(
      (band) =>
        !isBlank(band.from_weight_g) && !isBlank(band.to_weight_g) && !isBlank(band.rate_start_pct)
    )
    .map((band) => ({
      from_weight_g: toGrams(Number(band.from_weight_g), values.weight_unit),
      to_weight_g: toGrams(Number(band.to_weight_g), values.weight_unit),
      rate_start_pct: Number(band.rate_start_pct),
      rate_end_pct: numberOrNull(band.rate_end_pct),
      feed_products: (band.feed_products ?? []).map((feed) => ({
        product_id: feed.product_id,
        share_pct: numberOrNull(feed.share_pct),
      })),
    })),
  product_ids: values.products ?? [],
});

// ---------- The form ----------

type Props = {
  /** The template to edit (a list row); none for a new template. */
  template?: BioSpeciesTemplate | null;
  onClose: () => void;
  /** Told the server's message after a save. */
  onSaved: (message: string) => void;
};

export default function SpeciesTemplateForm({ template: row = null, onClose, onSaved }: Props) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const editId = row?.id;

  // ---- The full template: stages, feeding table and products ----
  const query = useQuery({
    queryKey: bioKeys.speciesTemplates.detail(organizationId, editId ?? null),
    queryFn: () => speciesTemplatesApi.get(Number(editId)),
    enabled: organizationId != null && !!editId,
    // Web: gcTime 0, and the form waits for a fresh copy each time it opens.
    gcTime: 0,
    staleTime: 0,
    // Mobile: coming back online must not reload the template under the user's changes.
    refetchOnReconnect: false,
  });

  if (editId && (query.isFetching || !query.data)) {
    const offline = isUnavailableOffline(query);
    const failed = query.isError && !query.isFetching;

    return (
      <FormDialog
        title={format(text.editTitle, { name: row?.name ?? '' })}
        cancelLabel={common.cancel}
        submitLabel={common.submit}
        loading={!offline && !failed}
        submitDisabled
        onDismiss={onClose}
        onSubmit={() => undefined}
      >
        {offline ? (
          <EmptyState message={dictionary.offline.notAvailableOffline} />
        ) : (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        )}
      </FormDialog>
    );
  }

  return <TemplateFormBody template={query.data ?? null} onClose={onClose} onSaved={onSaved} />;
}

function TemplateFormBody({
  template,
  onClose,
  onSaved,
}: {
  template: BioSpeciesTemplate | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const { finance } = useBioAccess();
  const queryClient = useQueryClient();
  const statuses = useStatusOptions();
  const isEdit = !!template?.id;
  const [errorMessage, setErrorMessage] = useState('');
  // Worked out once: the form reads its defaults only when it opens.
  const [defaultValues] = useState(() => toFormValues(template));

  const {
    control,
    handleSubmit,
    setValue,
    getValues,
    setError,
    formState: { errors },
  } = useForm<TemplateFormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<TemplateFormValues>,
    defaultValues,
  });
  const { fields, append, remove, move } = useFieldArray({ control, name: 'stages' });
  const weightUnit = useWatch({ control, name: 'weight_unit' });
  const countLabel = useWatch({ control, name: 'count_label' });

  // ---- Choices: Inventory products (the products the species yields) ----
  const productsQuery = useProductOptions();
  const products = productsQuery.data ?? [];
  const savedProducts = new Map(
    (template?.products ?? []).map((product) => [product.id, product.item_name])
  );
  const savedFeedNames = new Map<number, string>();
  (template?.feeding_bands ?? []).forEach((band) =>
    (band.feeds ?? []).forEach((feed) => {
      if (feed.product) savedFeedNames.set(feed.product_id, feed.product.name);
    })
  );

  /** Inventory products, keeping a chosen product the filter leaves out (as web shows it). */
  const productOptions = (chosen: number[]): BioOption[] => {
    const options: BioOption[] = products
      .filter((product) => product.type === 'Inventory')
      .map((product) => ({ value: product.id, label: productOptionLabel(product) }));
    chosen.forEach((id) => {
      if (options.some((option) => option.value === id)) return;
      const product = products.find((item) => item.id === id);
      options.push({
        value: id,
        label: product ? productOptionLabel(product) : (savedProducts.get(id) ?? String(id)),
      });
    });
    return options;
  };

  // Changing the unit keeps the weights the same, only written in the new unit.
  const changeWeightUnit = (next: WeightUnit) => {
    if (next === weightUnit) return;
    const convert = (value: string) => String(fromGrams(toGrams(Number(value), weightUnit), next));

    (getValues('stages') ?? []).forEach((stage, index) => {
      (['entry_weight_g', 'target_weight_g'] as const).forEach((field) => {
        const value = stage[field];
        if (!isBlank(value) && !Number.isNaN(Number(value))) {
          setValue(`stages.${index}.${field}`, convert(value));
        }
      });
    });
    (getValues('feeding_bands') ?? []).forEach((band, index) => {
      (['from_weight_g', 'to_weight_g'] as const).forEach((field) => {
        const value = band[field];
        if (!isBlank(value) && !Number.isNaN(Number(value))) {
          setValue(`feeding_bands.${index}.${field}`, convert(value));
        }
      });
    });
    setValue('weight_unit', next);
  };

  // ---- Save (add / update) ----
  const mutation = useMutation({
    mutationFn: (values: TemplateFormValues) =>
      isEdit
        ? speciesTemplatesApi.update({ ...toPayload(values), id: template!.id })
        : speciesTemplatesApi.create(toPayload(values)),
    onSuccess: (data) => {
      // Web refreshes the list; mobile refreshes every species template query, so the pickers
      // and the template details other screens read follow too.
      void queryClient.invalidateQueries({
        queryKey: bioKeys.speciesTemplates.all(organizationId),
      });
      onSaved(data?.message || (isEdit ? masters.saved : masters.created));
      onClose();
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) => {
        if (TOP_FIELDS.includes(field) || NESTED_FIELD.test(field)) {
          setError(field as Path<TemplateFormValues>, { message });
        }
      });
      setErrorMessage(getErrorMessage(error, masters.failed));
    },
  });

  const stagesError = errors.stages?.message ?? errors.stages?.root?.message;

  return (
    <FormDialog
      title={isEdit ? format(text.editTitle, { name: template?.name ?? '' }) : text.newTitle}
      cancelLabel={common.cancel}
      submitLabel={common.submit}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={() => void handleSubmit((values) => mutation.mutate(values))()}
    >
      <View style={styles.fields}>
        <TextField control={control} name="name" label={text.labels.name} />

        <Controller
          control={control}
          name="tracking_mode"
          render={({ field }) => (
            <BioSelect
              required
              label={text.labels.trackingMode}
              options={TRACKING_MODES}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />

        <View style={styles.hinted}>
          <View style={styles.flex}>
            <TextField control={control} name="count_label" label={text.labels.countLabel} />
          </View>
          <View style={styles.hint}>
            <InfoHint text={text.help.countLabel} />
          </View>
        </View>

        <View style={styles.hinted}>
          <View style={styles.flex}>
            <BioSelect
              required
              label={text.labels.weightUnit}
              options={WEIGHT_UNITS}
              value={weightUnit}
              onChange={(value) => changeWeightUnit(value as WeightUnit)}
            />
          </View>
          <View style={styles.hint}>
            <InfoHint text={text.help.weightUnit} />
          </View>
        </View>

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

        <View style={styles.hinted}>
          <View style={styles.flex}>
            <Controller
              control={control}
              name="products"
              render={({ field }) => (
                <BioMultiSelect
                  label={text.labels.products}
                  loading={productsQuery.isLoading}
                  options={productOptions(field.value ?? [])}
                  value={field.value ?? []}
                  onChange={(ids) => field.onChange(ids.map(Number))}
                />
              )}
            />
          </View>
          <View style={styles.hint}>
            <InfoHint text={text.help.products} />
          </View>
        </View>

        <TextField
          control={control}
          name="description"
          label={text.labels.description}
          multiline
          numberOfLines={2}
        />

        {/* ---- Stages ---- */}
        <View style={styles.section}>
          <View style={styles.headingRow}>
            <Text style={[styles.heading, { color: palette.textPrimary }]}>
              {text.labels.stages}
            </Text>
            <InfoHint text={text.help.stages} />
          </View>
          {stagesError ? (
            <Text variant="bodyMedium" style={{ color: palette.error }}>
              {stagesError}
            </Text>
          ) : null}

          {fields.map((field, index) => (
            <TemplateStage
              key={field.id}
              control={control}
              index={index}
              count={fields.length}
              weightUnit={weightUnit}
              finance={finance}
              onMove={move}
              onRemove={remove}
            />
          ))}

          <Button icon="plus" compact style={styles.add} onPress={() => append(emptyStage())}>
            {text.buttons.addStage}
          </Button>
        </View>

        <Divider style={styles.divider} />

        {/* ---- Feeding table ---- */}
        <FeedingBands
          control={control}
          weightUnit={weightUnit}
          countLabel={countLabel}
          savedFeedNames={savedFeedNames}
        />
      </View>
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  fields: { gap: 12 },
  flex: { flex: 1 },
  hinted: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  // Lines the info button up with the field under its label.
  hint: { paddingTop: 22 },
  section: { gap: 8 },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  heading: { fontFamily: fonts.semiBold, fontSize: 16 },
  add: { alignSelf: 'flex-start' },
  divider: { marginVertical: 4 },
});
