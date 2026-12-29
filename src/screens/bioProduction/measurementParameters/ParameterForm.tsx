// Port of live-repo bioProduction/measurementParameters/ParameterForm.tsx: a parameter's name,
// its unit of measure (optional: pH has none), the decimals its readings keep, the kinds of unit
// it is measured on (none means every kind), its watch and critical limits, and its status (on
// edit). A limit left empty is sent as null.

import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Controller, useForm, type Control, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { HelperText, Text, TextInput } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import { measurementParametersApi } from '../../../api/modules/bioProduction/measurementParameters/services';
import type {
  BioMeasurementParameter,
  BioMeasurementParameterPayload,
  BioStatus,
  BioUnitType,
} from '../../../api/modules/bioProduction/types';
import { useAuth } from '../../../auth/AuthProvider';
import FormDialog from '../../../components/common/FormDialog';
import { formatCommaSeparatedValue } from '../../../components/form/AmountField';
import TextField from '../../../components/form/TextField';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { unitLabel, useAllMeasurementUnits } from '../../procurement/products/productsShared';
import { bioKeys } from '../bioQueries';
import BioMultiSelect from '../shared/BioMultiSelect';
import BioSelect, { useStatusOptions } from '../shared/BioSelect';
import InfoHint from '../shared/InfoHint';
import { FormNumber } from '../shared/NumberField';

const text = dictionary.bioProduction.measurementParameters;
const common = dictionary.bioProduction.common;
const masters = dictionary.masters.common;
const types = dictionary.bioProduction.productionUnits.types;

const UNIT_TYPES: BioUnitType[] = ['pond', 'cage', 'tank', 'house', 'pen'];
type LimitName = 'watch_min' | 'watch_max' | 'critical_min' | 'critical_max';

type ParameterFormValues = {
  name: string;
  /** Web keeps the unit beside the form (MeasurementSelector state); mobile keeps it in it. */
  measurement_unit_id: number | '';
  unit_types: BioUnitType[];
  decimals: string;
  watch_min: string;
  watch_max: string;
  critical_min: string;
  critical_max: string;
  status: BioStatus;
};

// The server's field names, for its validation messages.
const SERVER_FIELDS: Record<string, keyof ParameterFormValues> = {
  name: 'name',
  measurement_unit_id: 'measurement_unit_id',
  decimals: 'decimals',
  watch_min: 'watch_min',
  watch_max: 'watch_max',
  critical_min: 'critical_min',
  critical_max: 'critical_max',
  status: 'status',
};

const limit = yup
  .string()
  .nullable()
  .test('number', text.validation.numberInvalid, (value) => !value || !Number.isNaN(Number(value)));

const schema = yup.object({
  name: yup.string().trim().required(text.validation.nameRequired),
  unit_types: yup.array().of(yup.string()),
  decimals: yup
    .number()
    .typeError(text.validation.decimalsInvalid)
    .integer(text.validation.decimalsInvalid)
    .min(0, text.validation.decimalsInvalid)
    .max(6, text.validation.decimalsInvalid)
    .required(text.validation.decimalsInvalid),
  watch_min: limit,
  watch_max: limit,
  critical_min: limit,
  critical_max: limit,
  status: yup.string().oneOf(['active', 'inactive']).required(),
});

const asText = (value?: number | string | null) => (value == null ? '' : String(value));
const toLimit = (value?: string | null) => (value == null || value === '' ? null : Number(value));

type Props = {
  /** The parameter to edit; none for a new parameter. */
  parameter?: BioMeasurementParameter | null;
  onClose: () => void;
  /** Told the server's message after a save. */
  onSaved: (message: string) => void;
};

export default function ParameterForm({ parameter = null, onClose, onSaved }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const statuses = useStatusOptions();
  const isEdit = !!parameter?.id;
  const [errorMessage, setErrorMessage] = useState('');

  // ---- Choices: the organization's measurement units ----
  const unitsQuery = useAllMeasurementUnits();

  const { control, handleSubmit, setError } = useForm<ParameterFormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<ParameterFormValues>,
    defaultValues: {
      name: parameter?.name ?? '',
      measurement_unit_id: parameter?.measurement_unit_id ?? '',
      unit_types: parameter?.unit_types ?? [],
      decimals: asText(parameter?.decimals ?? 2),
      watch_min: asText(parameter?.watch_min),
      watch_max: asText(parameter?.watch_max),
      critical_min: asText(parameter?.critical_min),
      critical_max: asText(parameter?.critical_max),
      status: parameter?.status ?? 'active',
    },
  });

  // ---- Save (add / update) ----
  const mutation = useMutation({
    mutationFn: (values: ParameterFormValues) => {
      const payload: BioMeasurementParameterPayload = {
        name: values.name,
        unit_types: values.unit_types ?? [],
        decimals: Number(values.decimals),
        status: values.status,
        measurement_unit_id: values.measurement_unit_id ? Number(values.measurement_unit_id) : null,
        watch_min: toLimit(values.watch_min),
        watch_max: toLimit(values.watch_max),
        critical_min: toLimit(values.critical_min),
        critical_max: toLimit(values.critical_max),
      };

      return isEdit
        ? measurementParametersApi.update({ ...payload, id: parameter!.id })
        : measurementParametersApi.create(payload);
    },
    onSuccess: (data) => {
      // Web refreshes the list and the parameter choices (saved on the device on mobile).
      void queryClient.invalidateQueries({
        queryKey: bioKeys.measurementParameters.all(organizationId),
      });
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

  return (
    <FormDialog
      title={isEdit ? format(text.editTitle, { name: parameter?.name ?? '' }) : text.newTitle}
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
          name="measurement_unit_id"
          render={({ field }) => (
            <BioSelect
              label={text.labels.unit}
              loading={unitsQuery.isLoading}
              options={(unitsQuery.data ?? []).map((unit) => ({
                value: Number(unit.id),
                label: unitLabel(unit),
              }))}
              value={field.value}
              onChange={(value) => field.onChange(value === '' ? '' : Number(value))}
              // A unit typed in before units were chosen from the list.
              helperText={
                !field.value && parameter?.unit_label
                  ? format(text.help.legacyUnit, { label: parameter.unit_label })
                  : undefined
              }
            />
          )}
        />

        <FormNumber control={control} name="decimals" label={text.labels.decimals} integer />

        <View style={styles.hinted}>
          <View style={styles.flex}>
            <Controller
              control={control}
              name="unit_types"
              render={({ field }) => (
                <BioMultiSelect
                  label={text.labels.types}
                  options={UNIT_TYPES.map((type) => ({ value: type, label: types[type] }))}
                  value={field.value ?? []}
                  onChange={(value) => field.onChange(value as BioUnitType[])}
                  helperText={(field.value ?? []).length ? undefined : text.allTypes}
                />
              )}
            />
          </View>
          <View style={styles.hint}>
            <InfoHint text={text.help.types} />
          </View>
        </View>

        <View>
          <View style={styles.headingRow}>
            <Text style={[styles.heading, { color: palette.textPrimary }]}>
              {text.labels.limits}
            </Text>
            <InfoHint text={text.help.limits} />
          </View>
          <View style={styles.pair}>
            <LimitField
              control={control}
              name="watch_min"
              label={`${text.labels.watch}: ${text.labels.min}`}
            />
            <LimitField
              control={control}
              name="watch_max"
              label={`${text.labels.watch}: ${text.labels.max}`}
            />
          </View>
          <View style={styles.pair}>
            <LimitField
              control={control}
              name="critical_min"
              label={`${text.labels.critical}: ${text.labels.min}`}
            />
            <LimitField
              control={control}
              name="critical_max"
              label={`${text.labels.critical}: ${text.labels.max}`}
            />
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
      </View>
    </FormDialog>
  );
}

// ---------- A limit: any number, below zero too (web CommaSeparatedField allows a minus) ----------

const SIGNED_DECIMAL = /^-?\d*\.?\d*$/;

/** The plain number with thousands separators, keeping a leading minus. */
const withSeparators = (value?: string | null) => {
  if (!value) return '';
  const negative = value.startsWith('-');
  return `${negative ? '-' : ''}${formatCommaSeparatedValue(negative ? value.slice(1) : value)}`;
};

function LimitField({
  control,
  name,
  label,
}: {
  control: Control<ParameterFormValues>;
  name: LimitName;
  label: string;
}) {
  const { palette } = useAppTheme();

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <View style={styles.flex}>
          <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
          <TextInput
            mode="outlined"
            outlineStyle={styles.outline}
            outlineColor={palette.divider}
            activeOutlineColor={palette.primary}
            textColor={palette.textPrimary}
            style={{ backgroundColor: palette.paper }}
            // "numeric" offers the minus sign on both platforms; "decimal-pad" has none on iOS.
            keyboardType="numeric"
            accessibilityLabel={label}
            value={withSeparators(field.value)}
            error={!!fieldState.error}
            onBlur={field.onBlur}
            onChangeText={(typed) => {
              const plain = typed.replace(/,/g, '');
              if (SIGNED_DECIMAL.test(plain)) field.onChange(plain);
            }}
          />
          <HelperText type="error" visible={!!fieldState.error}>
            {fieldState.error?.message ?? ''}
          </HelperText>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  fields: { gap: 12 },
  flex: { flex: 1 },
  hinted: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  // Lines the info button up with the field under its label.
  hint: { paddingTop: 22 },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  heading: { fontFamily: fonts.semiBold, fontSize: 14 },
  pair: { flexDirection: 'row', gap: 12 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
});
