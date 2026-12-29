import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { Controller, useForm, useWatch, type Resolver } from 'react-hook-form';
import * as yup from 'yup';
import { getFieldErrors } from '../../../api/client';
import { costCentersApi } from '../../../api/modules/masters/costCenters/services';
import { storesApi } from '../../../api/modules/procurement/stores/services';
import type { Store, StoreFormData } from '../../../api/modules/procurement/stores/types';
import { useAuth } from '../../../auth/AuthProvider';
import {
  indentedStoreOptions,
  storeTreeIds,
  storeTreeOptions,
} from '../../../components/form/storeTree';
import TextField from '../../../components/form/TextField';
import { dictionary } from '../../../i18n';
import { useStoreOptions } from '../shared/useProcurementOptions';
import ClearableSelect from './shared/ClearableSelect';
import OptionsMultiSelect from './shared/OptionsMultiSelect';
import StoreFormDialog from './shared/StoreFormDialog';
import { storesKey } from './shared/storeKeys';

const t = dictionary.procurement.stores.form;
const subStoreT = dictionary.procurement.forms.stores.form;
const extra = dictionary.procurementExtra.stores.form;

type FormValues = {
  name: string;
  alias: string;
  description: string;
  user_ids: number[];
  parent_id: number | null;
};

// Web validates the name always and the parent store only when the form edits sub-stores
// (parentOptions given); the other fields pass through untouched.
const schema = yup.object({
  name: yup.string().required(t.errors.validation.storeName.required),
  alias: yup.string().default(''),
  description: yup.string().default(''),
  user_ids: yup.array(yup.number().required()).default([]),
  parent_id: yup
    .number()
    .nullable()
    .default(null)
    .when('$subStore', {
      is: true,
      then: (field) =>
        field
          .required(subStoreT.errors.validation.parentStore.required)
          .positive(subStoreT.errors.validation.parentStore.required),
    }),
});

type Props = {
  store?: Store | null;
  // Web parentOptions: the profile's store tree (main store + every sub-store). When given
  // the form creates or edits a sub-store and asks for its parent.
  parentOptions?: Store[] | null;
  onClose: () => void;
  onSaved: (message: string) => void;
};

// Port of live-repo procurement/stores/StoreForm.tsx: create or edit a store (main store
// from the Stores list, sub-store from the store profile).
export default function StoreForm({ store = null, parentOptions = null, onClose, onSaved }: Props) {
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const subStore = Array.isArray(parentOptions);
  const [errorMessage, setErrorMessage] = useState('');

  // ---------- options ----------
  const usersQuery = useQuery({
    queryKey: ['organizations', organizationId, 'users'],
    queryFn: () => costCentersApi.organizationUsers(organizationId!),
    enabled: !!organizationId,
  });
  const userOptions = useMemo(
    () => (usersQuery.data ?? []).map((user) => ({ value: String(user.id), label: user.name })),
    [usersQuery.data]
  );

  const storeOptionsQuery = useStoreOptions(subStore);
  const parentSelectOptions = useMemo(() => {
    if (!parentOptions) return [];
    // Web StoreSelector (allowSubStores + includeStores): every store of the given trees,
    // indented by depth.
    const includeIds = storeTreeIds(parentOptions);
    return indentedStoreOptions(
      storeTreeOptions(storeOptionsQuery.data ?? []).filter((option) => includeIds.has(option.id)),
      '    '
    );
  }, [parentOptions, storeOptionsQuery.data]);

  // ---------- form ----------
  const initialParent =
    store?.parent_id && parentOptions
      ? (parentOptions.find((option) => option.id === store.parent_id) ?? null)
      : null;
  const [parentValue, setParentValue] = useState(initialParent ? String(initialParent.id) : '');

  const { control, handleSubmit, setValue, setError, formState } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    context: { subStore },
    defaultValues: {
      name: store?.id ? store.name : '',
      alias: store?.id ? (store.alias ?? '') : '',
      description: store?.id ? (store.description ?? '') : '',
      user_ids: store?.users ? store.users.map((user) => user.id) : [],
      parent_id: store?.parent_id && subStore ? store.parent_id : null,
    },
  });
  const userIds = useWatch({ control, name: 'user_ids' });

  // ---------- mutation ----------
  const saveStore = useMutation({
    mutationFn: (values: StoreFormData) =>
      store?.id ? storesApi.update({ ...values, id: store.id }) : storesApi.create(values),
    onSuccess: () => {
      onSaved(store?.id ? t.messages.updateSuccess : t.messages.createSuccess);
      onClose();
      void queryClient.invalidateQueries({ queryKey: storesKey(organizationId) });
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) => {
        if (field in schema.fields) setError(field as keyof FormValues, { message });
      });
      setErrorMessage(
        store?.id ? t.errors.messages.updateResponse : t.errors.messages.createResponse
      );
    },
  });

  const onSubmit = handleSubmit((values) => saveStore.mutate(values));

  const title = !store
    ? parentOptions
      ? subStoreT.titleSubStore
      : t.title
    : t.pageTitle.replace('{storeName}', store.name);

  return (
    <StoreFormDialog
      title={title}
      cancelLabel={t.buttons.cancel}
      submitLabel={t.buttons.submit}
      submitting={saveStore.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={onSubmit}
    >
      <TextField control={control} name="name" label={t.labels.storeName} />
      <TextField control={control} name="alias" label={t.labels.storeAlias} />

      {subStore ? (
        <ClearableSelect
          label={extra.parentStore}
          options={parentSelectOptions}
          value={parentValue}
          error={formState.errors.parent_id?.message}
          onChange={(option) => {
            setParentValue(option?.value ?? '');
            if (store && option && Number(option.value) === store.id) {
              setValue('parent_id', 0);
              setError('parent_id', { message: subStoreT.errors.cannotBeOwnParent });
            } else {
              setValue('parent_id', option ? Number(option.value) : 0, {
                shouldValidate: true,
                shouldDirty: true,
              });
            }
          }}
        />
      ) : null}

      <Controller
        control={control}
        name="user_ids"
        render={({ fieldState }) => (
          <OptionsMultiSelect
            label={t.labels.storeUsers}
            options={userOptions}
            values={userIds.map(String)}
            error={fieldState.error?.message}
            onChange={(values) =>
              setValue('user_ids', values.map(Number), { shouldDirty: true, shouldValidate: true })
            }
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
    </StoreFormDialog>
  );
}
