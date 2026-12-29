// Port of live-repo projectManagement/projects/ProjectFormDialog.jsx: create or edit a project
// (name, category, client with quick add, reference, commencement and completion dates,
// inventory stores and description).
// Render it only while open: it closes through onClose and reports the saved message through
// onNotice. The Projects list's action tail opens it to create; the profile dashboard's Edit
// passes the project from useProjectProfile() as `project`.
import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { Controller, useForm, useWatch, type Path } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { IconButton } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import type { Stakeholder } from '../../../api/modules/masters/types';
import { projectsApi } from '../../../api/modules/projectManagement/projects/services';
import type { Project, ProjectPayload } from '../../../api/modules/projectManagement/types';
import { useAuth } from '../../../auth/AuthProvider';
import FormDialog from '../../../components/common/FormDialog';
import DateTimeInput from '../../../components/form/DateTimeInput';
import TextField from '../../../components/form/TextField';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary, format } from '../../../i18n';
import StakeholderQuickAdd from '../../masters/stakeholders/StakeholderQuickAdd';
import { useStakeholderOptionsQuery } from '../../masters/stakeholders/stakeholderQueries';
import OptionPicker, { type PickerOption } from '../../../components/form/OptionPicker';
import { storePickerOptions, storeTreeOptions } from '../../../components/form/storeTree';
import { useStoreOptions } from '../../procurement/shared/useProcurementOptions';
import ProjectCategoriesSelector from '../projectCategories/ProjectCategoriesSelector';
import { projectKeys } from '../projectQueries';

const t = dictionary.projectManagement.core.projectForm;
const common = dictionary.masters.common;
const tips = dictionary.tooltips;

const schema = yup.object({
  name: yup.string().typeError(t.errors.nameType).required(t.errors.nameRequired),
  // Web clears the category to '' (yup then shows its English "must be a number" message);
  // mobile clears it to null and shows the required message.
  project_category_id: yup.number().nullable().required(t.errors.categoryRequired),
});

// Web ProjectFormDialog defaultValues; web posts all of them.
type FormValues = {
  id?: number;
  name: string;
  project_category_id: number | null;
  client_id: number | null;
  store_ids: number[];
  commencement_date: string | null;
  completion_date: string | null;
  reference: string;
  description: string;
};

export type ProjectFormProps = {
  project?: Project | null;
  onClose: () => void;
  onNotice: (message: string) => void;
};

const NO_STAKEHOLDERS: Stakeholder[] = [];

// Web StakeholderSelector getOptionLabel: "name (phone)".
const stakeholderLabel = (stakeholder: Stakeholder) =>
  `${stakeholder.name}${stakeholder.phone ? ` (${stakeholder.phone})` : ''}`;

export default function ProjectForm({ project, onClose, onNotice }: ProjectFormProps) {
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const organizationId = organization?.id;
  const queryClient = useQueryClient();
  const isEditing = !!project?.id;
  const canCreateStakeholder = checkOrganizationPermission(PERMISSIONS.STAKEHOLDERS_CREATE);
  const [quickAddVisible, setQuickAddVisible] = useState(false);
  const [addedStakeholder, setAddedStakeholder] = useState<Stakeholder | null>(null);
  const [dialogNotice, setDialogNotice] = useState('');

  const { control, handleSubmit, setError, setValue } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    defaultValues: {
      id: project?.id,
      name: project ? project.name : '',
      project_category_id: project?.project_category_id ?? null,
      client_id: project?.client_id ?? null,
      // Web reads project.stores.map(...), which throws for a project without a stores list.
      store_ids: project?.stores?.map((store) => store.id) ?? [],
      commencement_date: project?.commencement_date ?? null,
      completion_date: project?.completion_date ?? null,
      reference: project?.reference ?? '',
      description: project?.description ?? '',
    },
  });
  const commencementDate = useWatch({ control, name: 'commencement_date' });

  // ---------- client options (web StakeholderSelectProvider, type 'all') ----------
  const stakeholdersQuery = useStakeholderOptionsQuery('all');
  const stakeholders = stakeholdersQuery.data ?? NO_STAKEHOLDERS;

  // Web StakeholderSelector lists a quick-added client (last) at once.
  const clientOptions = useMemo<PickerOption[]>(() => {
    const listed = stakeholders.filter(
      (stakeholder) => String(stakeholder.id) !== String(addedStakeholder?.id)
    );
    const all = addedStakeholder ? [...listed, addedStakeholder] : listed;
    return all.map((stakeholder) => ({
      value: String(stakeholder.id),
      label: stakeholderLabel(stakeholder),
    }));
  }, [stakeholders, addedStakeholder]);

  // The saved client keeps its name if the options do not hold it.
  const savedClientOptions = useMemo<PickerOption[]>(
    () =>
      project?.client?.id
        ? [{ value: String(project.client.id), label: project.client.name ?? '' }]
        : [],
    [project]
  );

  // ---------- store options (web StoreSelector multiple, allowSubStores) ----------
  const storesQuery = useStoreOptions();
  const storeOptions = useMemo(
    () => storePickerOptions(storeTreeOptions(storesQuery.data ?? [])),
    [storesQuery.data]
  );

  // The saved stores keep their names while the options load.
  const savedStoreOptions = useMemo<PickerOption[]>(
    () => (project?.stores ?? []).map((store) => ({ value: String(store.id), label: store.name })),
    [project]
  );

  // ---------- save (web addProject / updateProject) ----------
  const mutation = useMutation({
    mutationFn: (values: ProjectPayload) =>
      project?.id ? projectsApi.update({ ...values, id: project.id }) : projectsApi.create(values),
    onSuccess: (data) => {
      // Web invalidates ['projects'] and ['showProject']. After an edit it also calls
      // reFetchProjectAfterEdit, which the dashboard never passes, so web throws after a
      // successful save; mobile refreshes the list, the profile and its figures instead.
      void queryClient.invalidateQueries({ queryKey: projectKeys.projects.all(organizationId) });
      onNotice(data?.message || (isEditing ? common.saved : common.created));
      onClose();
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) =>
        setError(field as Path<FormValues>, { message })
      );
      setDialogNotice(getErrorMessage(error));
    },
  });

  const onSubmit = handleSubmit((values) => mutation.mutate(values));

  // ---------- client quick add (web StakeholderQuickAdd, create_receivable) ----------
  const onStakeholderAdded = (stakeholder: Stakeholder) => {
    setAddedStakeholder(stakeholder);
    setValue('client_id', Number(stakeholder.id), { shouldDirty: true, shouldValidate: true });
    setQuickAddVisible(false);
  };

  return (
    <FormDialog
      title={project ? format(t.titles.edit, { name: project.name }) : t.titles.new}
      cancelLabel={t.buttons.cancel}
      submitLabel={t.buttons.submit}
      submitting={mutation.isPending}
      errorMessage={dialogNotice}
      onErrorDismiss={() => setDialogNotice('')}
      onDismiss={onClose}
      onSubmit={() => void onSubmit()}
    >
      <TextField control={control} name="name" label={t.labels.projectName} />

      <Controller
        control={control}
        name="project_category_id"
        render={({ field, fieldState }) => (
          <ProjectCategoriesSelector
            label={t.labels.projectCategory}
            value={field.value}
            error={fieldState.error?.message}
            onChange={(category) => field.onChange(category ? category.id : null)}
          />
        )}
      />

      {/* Web shows the quick-add form in place of the client picker and the reference field. */}
      {quickAddVisible ? (
        <StakeholderQuickAdd
          createReceivable
          onCancel={() => setQuickAddVisible(false)}
          onAdded={onStakeholderAdded}
          onNotice={setDialogNotice}
        />
      ) : (
        <>
          <Controller
            control={control}
            name="client_id"
            render={({ field, fieldState }) => (
              <View style={styles.clientRow}>
                <View style={styles.flex}>
                  <OptionPicker
                    label={t.labels.client}
                    options={clientOptions}
                    knownOptions={savedClientOptions}
                    value={field.value != null ? [String(field.value)] : []}
                    clearable
                    loading={stakeholdersQuery.isPending}
                    error={fieldState.error?.message}
                    onChange={(values) => field.onChange(values.length ? Number(values[0]) : null)}
                  />
                </View>
                {canCreateStakeholder ? (
                  <IconButton
                    icon="plus"
                    mode="outlined"
                    accessibilityLabel={tips.addClient}
                    onPress={() => setQuickAddVisible(true)}
                    style={styles.sideButton}
                  />
                ) : null}
              </View>
            )}
          />

          <TextField control={control} name="reference" label={t.labels.reference} />
        </>
      )}

      {/* Web DateTimePicker: no clear button, the value is sent as an ISO string. */}
      <Controller
        control={control}
        name="commencement_date"
        render={({ field, fieldState }) => (
          <DateTimeInput
            label={t.labels.commencementDate}
            value={field.value}
            minDate={organization?.recording_start_date}
            error={fieldState.error?.message}
            onChange={field.onChange}
          />
        )}
      />

      <Controller
        control={control}
        name="completion_date"
        render={({ field, fieldState }) => (
          <DateTimeInput
            label={t.labels.completionDate}
            value={field.value}
            minDate={commencementDate}
            error={fieldState.error?.message}
            onChange={field.onChange}
          />
        )}
      />

      <Controller
        control={control}
        name="store_ids"
        render={({ field, fieldState }) => (
          <OptionPicker
            multiple
            label={t.labels.inventoryStores}
            options={storeOptions}
            knownOptions={savedStoreOptions}
            loading={storesQuery.isPending}
            value={(field.value ?? []).map(String)}
            error={fieldState.error?.message}
            onChange={(values) => field.onChange(values.map(Number))}
          />
        )}
      />

      <TextField
        control={control}
        name="description"
        label={t.labels.description}
        multiline
        numberOfLines={2}
      />
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  clientRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  // Lines the add button up with the picker (its label sits above it).
  sideButton: { marginTop: 30 },
});
