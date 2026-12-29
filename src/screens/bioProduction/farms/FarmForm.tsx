// Port of live-repo bioProduction/farms/FarmForm.tsx: a farm's name, status (on edit), address,
// users, the product categories it may use for inputs and outputs, and its cost center. A new
// farm either gets a new cost center (made by the server with the farm's name) or adopts one of
// the user's cost centers; once created the cost center is fixed and only shown.
//
// Web's single CostCenterSelector (the user's cost centers grouped by type) becomes a searchable
// BioSelect in the same order, with each cost center's type under its name.

import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Controller, useForm, useWatch, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { RadioButton, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import { farmsApi } from '../../../api/modules/bioProduction/farms/services';
import type { BioFarm, BioFarmPayload, BioStatus } from '../../../api/modules/bioProduction/types';
import type { OrganizationUser } from '../../../api/modules/masters/types';
import { useAuth } from '../../../auth/AuthProvider';
import FormDialog from '../../../components/common/FormDialog';
import type { CostCenterOption } from '../../../components/form/CostCenterMultiSelect';
import TextField from '../../../components/form/TextField';
import UsersSelector from '../../../components/form/UsersSelector';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { useProductCategoryOptions } from '../../procurement/productCategories/productCategoriesShared';
import { bioKeys } from '../bioQueries';
import BioMultiSelect from '../shared/BioMultiSelect';
import BioSelect, { useStatusOptions, type BioOption } from '../shared/BioSelect';
import InfoHint from '../shared/InfoHint';

const text = dictionary.bioProduction.farms;
const common = dictionary.bioProduction.common;
const masters = dictionary.masters.common;
const costCenterTypes = dictionary.dashboard.costCenterTypes;

type CostCenterMode = 'create' | 'adopt';

type FarmFormValues = {
  name: string;
  address: string;
  status: BioStatus;
  cost_center_mode: CostCenterMode;
  cost_center_id: number | null;
  users: OrganizationUser[];
  input_category_ids: number[];
  output_category_ids: number[];
};

// The server's field names, for its validation messages.
const SERVER_FIELDS: Record<string, keyof FarmFormValues> = {
  name: 'name',
  address: 'address',
  status: 'status',
  cost_center_id: 'cost_center_id',
};

// Web CostCenterSelector's order: cost centers made by hand first, Projects (usually the most
// numerous) last.
const TYPE_RANK: Record<string, number> = {
  '': 0,
  'Work Center': 1,
  'Sales Outlet': 2,
  'Fuel Station': 3,
  Project: 4,
};
const TYPE_LABEL: Record<string, string> = {
  'Work Center': costCenterTypes.workCenter,
  'Sales Outlet': costCenterTypes.salesOutlet,
  'Fuel Station': costCenterTypes.fuelStation,
  Project: costCenterTypes.project,
};
const typeRank = (type?: string | null) => TYPE_RANK[String(type)] ?? Object.keys(TYPE_RANK).length;

const costCenterChoices = (costCenters: CostCenterOption[]): BioOption[] =>
  [...costCenters]
    .sort((a, b) => typeRank(a.type) - typeRank(b.type))
    .map((costCenter) => ({
      value: Number(costCenter.id),
      label: costCenter.name,
      hint: costCenter.type
        ? (TYPE_LABEL[costCenter.type] ?? costCenter.type)
        : costCenterTypes.unspecified,
    }));

const buildSchema = (isEdit: boolean) =>
  yup.object({
    name: yup.string().trim().required(text.validation.nameRequired),
    address: yup.string().nullable(),
    status: yup.string().oneOf(['active', 'inactive']).required(),
    cost_center_mode: yup.string().oneOf(['create', 'adopt']).required(),
    cost_center_id: yup
      .number()
      .nullable()
      .when('cost_center_mode', {
        is: (mode: string) => mode === 'adopt' && !isEdit,
        then: (schema) =>
          schema
            .required(text.validation.costCenterRequired)
            .typeError(text.validation.costCenterRequired),
      }),
  });

type Props = {
  /** The farm to edit; none for a new farm. */
  farm?: BioFarm | null;
  onClose: () => void;
  /** Told the server's message after a save. */
  onSaved: (message: string) => void;
};

export default function FarmForm({ farm = null, onClose, onSaved }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const statuses = useStatusOptions();
  const isEdit = !!farm?.id;
  const [errorMessage, setErrorMessage] = useState('');

  // ---- Choices ----
  const categoriesQuery = useProductCategoryOptions();
  const userCostCenters: CostCenterOption[] = authOrganization?.costCenters ?? [];

  const { control, handleSubmit, setValue, setError } = useForm<FarmFormValues>({
    resolver: yupResolver(buildSchema(isEdit)) as unknown as Resolver<FarmFormValues>,
    defaultValues: {
      name: farm?.name ?? '',
      address: farm?.address ?? '',
      status: farm?.status ?? 'active',
      cost_center_mode: 'create',
      cost_center_id: null,
      users: (farm?.users ?? []).map((user) => ({ id: user.id, name: user.name })),
      input_category_ids: (farm?.input_categories ?? []).map((category) => category.id),
      output_category_ids: (farm?.output_categories ?? []).map((category) => category.id),
    },
  });
  const mode = useWatch({ control, name: 'cost_center_mode' });

  // The categories as choices; a chosen one the list no longer has is still shown.
  const categoryOptions = (chosen: { id: number; name: string }[] = []): BioOption[] => {
    const listed = (categoriesQuery.data ?? []).map((category) => ({
      value: category.id,
      label: category.name,
    }));
    const missing = chosen
      .filter((category) => !listed.some((option) => option.value === category.id))
      .map((category) => ({ value: category.id, label: category.name }));
    return [...listed, ...missing];
  };

  // ---- Save (add / update) ----
  const mutation = useMutation({
    mutationFn: (values: FarmFormValues) => {
      const payload: BioFarmPayload = {
        name: values.name,
        address: values.address,
        status: values.status,
        user_ids: (values.users ?? []).map((user) => Number(user.id)),
        input_category_ids: (values.input_category_ids ?? []).map(Number),
        output_category_ids: (values.output_category_ids ?? []).map(Number),
      };
      // The cost center is chosen once, when the farm is created; the server refuses to change
      // it later.
      if (!isEdit && values.cost_center_mode === 'adopt') {
        payload.cost_center_id = values.cost_center_id;
      }

      return isEdit ? farmsApi.update({ ...payload, id: farm!.id }) : farmsApi.create(payload);
    },
    onSuccess: (data) => {
      // Web refreshes the farm lists, the farm pickers and the farm itself; mobile refreshes every
      // farm query, so the lists saved on the device (active farms, input categories) follow.
      void queryClient.invalidateQueries({ queryKey: bioKeys.farms.all(organizationId) });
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

  const hinted = (field: React.ReactNode, hint: string) => (
    <View style={styles.hinted}>
      <View style={styles.flex}>{field}</View>
      <View style={styles.hint}>
        <InfoHint text={hint} />
      </View>
    </View>
  );

  return (
    <FormDialog
      title={isEdit ? format(text.editTitle, { name: farm?.name ?? '' }) : text.newTitle}
      cancelLabel={common.cancel}
      submitLabel={common.submit}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={() => void handleSubmit((values) => mutation.mutate(values))()}
    >
      <View style={styles.fields}>
        <View>
          <TextField control={control} name="name" label={text.labels.name} />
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

        <TextField control={control} name="address" label={text.labels.address} />

        {hinted(
          <Controller
            control={control}
            name="users"
            render={({ field }) => (
              <UsersSelector
                multiple
                label={text.labels.users}
                value={field.value ?? []}
                onChange={(users) =>
                  field.onChange(users.map((user) => ({ id: user.id, name: user.name })))
                }
              />
            )}
          />,
          text.help.users
        )}

        {(['input', 'output'] as const).map((usage) => (
          <View key={usage}>
            {hinted(
              <Controller
                control={control}
                name={`${usage}_category_ids`}
                render={({ field }) => (
                  <BioMultiSelect
                    label={text.labels[`${usage}Categories`]}
                    loading={categoriesQuery.isFetching}
                    options={categoryOptions(farm?.[`${usage}_categories`] ?? [])}
                    value={field.value ?? []}
                    onChange={(ids) => field.onChange(ids.map(Number))}
                  />
                )}
              />,
              text.help[`${usage}Categories`]
            )}
          </View>
        ))}

        {isEdit ? (
          <View>
            <View style={styles.headingRow}>
              <Text style={[styles.label, { color: palette.textSecondary }]}>
                {text.labels.costCenter}
              </Text>
              <InfoHint text={text.costCenterMode.fixedHelp} />
            </View>
            <Text style={{ color: palette.textPrimary }}>{farm?.cost_center?.name}</Text>
          </View>
        ) : (
          <View>
            <View style={styles.headingRow}>
              <Text style={[styles.label, { color: palette.textSecondary }]}>
                {text.costCenterMode.heading}
              </Text>
              <InfoHint
                text={
                  mode === 'adopt' ? text.costCenterMode.adoptHelp : text.costCenterMode.createHelp
                }
              />
            </View>
            <RadioButton.Group
              value={mode}
              onValueChange={(value) => {
                setValue('cost_center_mode', value as CostCenterMode);
                if (value === 'create') setValue('cost_center_id', null);
              }}
            >
              <RadioButton.Item
                mode="android"
                position="leading"
                value="create"
                label={text.costCenterMode.create}
                labelStyle={[styles.radioLabel, { color: palette.textPrimary }]}
                style={styles.radio}
              />
              <RadioButton.Item
                mode="android"
                position="leading"
                value="adopt"
                label={text.costCenterMode.adopt}
                labelStyle={[styles.radioLabel, { color: palette.textPrimary }]}
                style={styles.radio}
              />
            </RadioButton.Group>
            {mode === 'adopt' ? (
              <Controller
                control={control}
                name="cost_center_id"
                render={({ field, fieldState }) => (
                  <BioSelect
                    required
                    label={text.costCenterMode.select}
                    options={costCenterChoices(userCostCenters)}
                    value={field.value}
                    onChange={(value) => field.onChange(value === '' ? null : Number(value))}
                    error={fieldState.error?.message ?? !!fieldState.error}
                  />
                )}
              />
            ) : null}
          </View>
        )}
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
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  label: { fontFamily: fonts.semiBold, fontSize: 13 },
  radio: { paddingHorizontal: 0, paddingVertical: 4 },
  radioLabel: { textAlign: 'left' },
});
