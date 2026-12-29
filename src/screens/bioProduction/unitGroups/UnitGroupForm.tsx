// Port of live-repo bioProduction/unitGroups/UnitGroupForm.tsx: a group's farm (fixed once
// saved), the group it sits inside (none for a top-level group; its own branch is not offered),
// name, short code, status (on edit) and description.

import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Controller, useForm, useWatch, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import type { BioStatus, BioUnitGroup } from '../../../api/modules/bioProduction/types';
import { unitGroupsApi } from '../../../api/modules/bioProduction/unitGroups/services';
import { useAuth } from '../../../auth/AuthProvider';
import FormDialog from '../../../components/common/FormDialog';
import TextField from '../../../components/form/TextField';
import { dictionary, format } from '../../../i18n';
import { bioKeys } from '../bioQueries';
import BioSelect, { useStatusOptions } from '../shared/BioSelect';
import InfoHint from '../shared/InfoHint';
import { useBioFarmOptions } from '../shared/bioReferenceQueries';
import { unitGroupOptions, useUnitGroups } from '../shared/useUnitGroups';

const text = dictionary.bioProduction.unitGroups;
const common = dictionary.bioProduction.common;
const masters = dictionary.masters.common;

const CODE_LENGTH = 20;

type GroupFormValues = {
  farm_id: number | '';
  parent_id: number | '';
  name: string;
  code: string;
  description: string;
  status: BioStatus;
};

// The server's field names, for its validation messages.
const SERVER_FIELDS: Record<string, keyof GroupFormValues> = {
  farm_id: 'farm_id',
  parent_id: 'parent_id',
  name: 'name',
  code: 'code',
  description: 'description',
  status: 'status',
};

const schema = yup.object({
  farm_id: yup
    .number()
    .typeError(text.validation.farmRequired)
    .required(text.validation.farmRequired),
  parent_id: yup
    .number()
    .nullable()
    .transform((value, original) => (original === '' || original == null ? null : value)),
  name: yup.string().trim().required(text.validation.nameRequired),
  code: yup.string().nullable().max(CODE_LENGTH, text.validation.codeMax),
  description: yup.string().nullable(),
  status: yup.string().oneOf(['active', 'inactive']).required(),
});

type Props = {
  /** The group to edit; none for a new group. */
  group?: BioUnitGroup | null;
  onClose: () => void;
  /** Told the server's message after a save. */
  onSaved: (message: string) => void;
};

export default function UnitGroupForm({ group = null, onClose, onSaved }: Props) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const statuses = useStatusOptions();
  const isEdit = !!group?.id;
  const [errorMessage, setErrorMessage] = useState('');

  const { control, handleSubmit, setValue, setError } = useForm<GroupFormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<GroupFormValues>,
    defaultValues: {
      farm_id: group?.farm_id ?? '',
      parent_id: group?.parent_id ?? '',
      name: group?.name ?? '',
      code: group?.code ?? '',
      description: group?.description ?? '',
      status: group?.status ?? 'active',
    },
  });
  const farmId = useWatch({ control, name: 'farm_id' });

  // ---- Choices: every farm, and the chosen farm's groups ----
  const farmsQuery = useBioFarmOptions();
  const groupsQuery = useUnitGroups(farmId || null);

  // ---- Save (add / update) ----
  const mutation = useMutation({
    mutationFn: (values: GroupFormValues) => {
      const payload = {
        farm_id: Number(values.farm_id),
        parent_id: values.parent_id ? Number(values.parent_id) : null,
        name: values.name,
        code: values.code,
        description: values.description,
        status: values.status,
      };

      return isEdit
        ? unitGroupsApi.update({ ...payload, id: group!.id })
        : unitGroupsApi.create(payload);
    },
    onSuccess: (data) => {
      // Web refreshes the group lists and pickers and the production units list. Mobile refreshes
      // every production unit query: the units saved on the device carry their group's path.
      void queryClient.invalidateQueries({ queryKey: bioKeys.unitGroups.all(organizationId) });
      void queryClient.invalidateQueries({
        queryKey: bioKeys.productionUnits.all(organizationId),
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
      title={isEdit ? format(text.editTitle, { name: group?.name ?? '' }) : text.newTitle}
      cancelLabel={common.cancel}
      submitLabel={common.submit}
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
              disabled={isEdit}
              label={text.labels.farm}
              loading={farmsQuery.isLoading}
              options={(farmsQuery.data ?? []).map((farm) => ({
                value: farm.id,
                label: farm.name,
              }))}
              value={field.value}
              onChange={(value) => {
                field.onChange(value === '' ? '' : Number(value));
                setValue('parent_id', '');
              }}
              error={fieldState.error?.message ?? !!fieldState.error}
            />
          )}
        />

        <View style={styles.hinted}>
          <View style={styles.flex}>
            <Controller
              control={control}
              name="parent_id"
              render={({ field }) => (
                <BioSelect
                  disabled={!farmId}
                  loading={groupsQuery.isLoading}
                  label={text.labels.parent}
                  options={unitGroupOptions(groupsQuery.data, group?.id)}
                  value={field.value}
                  onChange={(value) => field.onChange(value === '' ? '' : Number(value))}
                />
              )}
            />
          </View>
          <View style={styles.hint}>
            <InfoHint text={text.noParent} />
          </View>
        </View>

        <View>
          <TextField
            control={control}
            name="name"
            label={text.labels.name}
            placeholder={text.placeholders.name}
          />
          <View style={styles.hinted}>
            <View style={styles.flex}>
              <TextField
                control={control}
                name="code"
                label={text.labels.code}
                maxLength={CODE_LENGTH}
              />
            </View>
            <View style={styles.hint}>
              <InfoHint text={text.help.code} />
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

        <TextField
          control={control}
          name="description"
          label={text.labels.description}
          multiline
          numberOfLines={2}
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
});
