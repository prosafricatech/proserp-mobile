import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { Controller, useFieldArray, useForm, useWatch, type Path } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, Chip, IconButton, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import {
  extractLedgers,
  ledgersApi,
  type LedgerOption,
} from '../../../api/modules/accounts/ledgers/services';
import { costCentersApi } from '../../../api/modules/masters/costCenters/services';
import { outletsApi } from '../../../api/modules/pos/outlets/services';
import type {
  Outlet,
  OutletCounter,
  OutletPayload,
  OutletProductCategory,
  OutletStore,
  OutletUser,
} from '../../../api/modules/pos/outlets/types';
import { useAuth } from '../../../auth/AuthProvider';
import FormDialog from '../../../components/common/FormDialog';
import TextField from '../../../components/form/TextField';
import { MODULES } from '../../../constants/modules';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { useProductCategoryOptions } from '../../procurement/productCategories/productCategoriesShared';
import { useStoreOptions } from '../../procurement/shared/useProcurementOptions';
import OptionPicker, { type PickerOption } from '../../../components/form/OptionPicker';
import OutletProjectSelector from './OutletProjectSelector';
import { invalidateOutlets } from './outletQueries';
import { storePickerOptions, storeTreeOptions } from '../../../components/form/storeTree';

const t = dictionary.pos.forms.outlet;
const x = dictionary.posExtra.masters;
const common = dictionary.masters.common;
const v = t.validation;

// Web getOutletTypes(): stored values with their labels.
export const OUTLET_TYPES = [
  { value: 'work center', label: t.types.workCenter },
  { value: 'shop', label: t.types.shop },
  { value: 'fuel Station', label: t.types.fuelStation },
  { value: 'manufacturing', label: t.types.manufacturing },
];

export const outletTypeLabel = (type?: string) =>
  OUTLET_TYPES.find((option) => option.value.toLowerCase() === type?.toLowerCase())?.label ??
  type ??
  '';

const named = yup.object({ id: yup.number().required(), name: yup.string().required() });

const schema = yup.object({
  name: yup.string().required(v.nameRequired),
  address: yup.string().optional(),
  type: yup.string().required(v.typeRequired),
  project_id: yup.number().nullable().optional(),
  // Users are only required when no project manages them.
  users: yup
    .array()
    .of(named)
    .when('project_id', {
      is: (value: number | null | undefined) => !value,
      then: (field) => field.min(1, v.userRequired).required(v.userRequired),
      otherwise: (field) => field.notRequired(),
    }),
  stores: yup.array().of(named).min(1, v.storeRequired).required(v.storeRequired),
  product_categories: yup.array().of(named).optional(),
  counters: yup
    .array()
    .of(
      yup.object({
        name: yup.string().required(v.counterNameRequired),
        ledger_ids: yup.array().of(yup.number().required()).min(1, v.ledgerRequired).required(),
      })
    )
    .min(1, v.counterRequired)
    .required(),
});

type FormValues = {
  id?: number | string;
  name: string;
  address: string;
  type: string;
  users: OutletUser[];
  stores: OutletStore[];
  counters: OutletCounter[];
  project_id: number | null;
  product_categories: OutletProductCategory[];
};

type Props = {
  outlet?: Outlet;
  onClose: () => void;
  onNotice: (message: string) => void;
};

type Named = { id: number | string; name: string };

// A form value's array-level error (useFieldArray keeps it under root).
const arrayError = (error: unknown) => {
  const value = error as { message?: string; root?: { message?: string } } | undefined;
  return value?.message ?? value?.root?.message;
};

const toOptions = (items: Named[]): PickerOption[] =>
  items.map((item) => ({ value: String(item.id), label: item.name }));

// Picked ids back to records: a saved record keeps its object, a new pick becomes { id, name }.
function pickRecords<T extends Named>(ids: string[], current: T[], available: Named[]): T[] {
  const result: T[] = [];
  ids.forEach((id) => {
    const kept = current.find((item) => String(item.id) === id);
    const found = kept ?? available.find((item) => String(item.id) === id);
    if (found) result.push(kept ?? ({ id: found.id, name: found.name } as T));
  });
  return result;
}

// Port of live-repo pos/outlet/OutletFormDialog.tsx (new and edit outlet).
export default function OutletFormDialog({ outlet, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser, organizationHasSubscribed } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');
  const hasProjectManagement = organizationHasSubscribed(MODULES.PROJECT_MANAGEMENT);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    defaultValues: {
      id: outlet?.id,
      name: outlet ? outlet.name : '',
      address: outlet?.address || '',
      // WEB-QUIRK: an edited outlet's type is lower-cased (e.g. "fuel Station" → "fuel station")
      // and saved that way unless another type is picked.
      type: outlet?.type?.toLowerCase() || 'shop',
      counters: outlet?.id
        ? outlet.counters.map((counter) => ({
            ...counter,
            ledger_ids: counter.ledgers?.map((ledger) => ledger.id) ?? [],
          }))
        : [{ name: '', ledger_ids: [] }],
      users: outlet?.users || [],
      stores: outlet?.stores || [],
      product_categories: outlet?.product_categories || [],
      project_id: outlet?.project?.id ?? null,
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'counters' });
  const projectId = useWatch({ control, name: 'project_id' });

  // ---- Options (web LedgerSelect, StoreSelector, ProductCategoriesSelector, UsersSelector) ----
  const ledgersQuery = useQuery({
    queryKey: ['accounts', organizationId, 'ledgerOptions'],
    queryFn: () => ledgersApi.options(),
  });
  const ledgerOptions = useMemo<PickerOption[]>(
    () =>
      extractLedgers(ledgersQuery.data, {}).map((ledger) => {
        const { currency } = ledger as LedgerOption & {
          currency?: { code?: string; name?: string } | null;
        };
        return {
          value: String(ledger.id),
          // Web shows "Name (CUR)" when a ledger has a currency, and its code beside it.
          label: currency?.code ? `${ledger.name} (${currency.code})` : ledger.name,
          description: ledger.code ? `#${ledger.code}` : undefined,
          keywords: currency ? `${currency.code ?? ''} ${currency.name ?? ''}` : undefined,
        };
      }),
    [ledgersQuery.data]
  );

  const storesQuery = useStoreOptions();
  const stores = useMemo(() => storeTreeOptions(storesQuery.data ?? []), [storesQuery.data]);
  const storeOptions = useMemo(() => storePickerOptions(stores), [stores]);

  const categoriesQuery = useProductCategoryOptions();
  const categoryOptions = useMemo(
    () => toOptions(categoriesQuery.data ?? []),
    [categoriesQuery.data]
  );

  const usersQuery = useQuery({
    queryKey: ['organizations', organizationId, 'users'],
    queryFn: () => costCentersApi.organizationUsers(organizationId!),
    enabled: !!organizationId,
  });
  const users = useMemo(() => {
    const unique = new Map<string, OutletUser>();
    (usersQuery.data ?? []).forEach((user) => {
      if (!unique.has(String(user.id))) {
        unique.set(String(user.id), { id: Number(user.id), name: user.name });
      }
    });
    return [...unique.values()];
  }, [usersQuery.data]);
  const userOptions = useMemo(() => toOptions(users), [users]);

  // ---- Save (web addOutlet / updateOutlet) ----
  const mutation = useMutation({
    mutationFn: (payload: OutletPayload) =>
      outlet?.id ? outletsApi.update({ ...payload, id: outlet.id }) : outletsApi.create(payload),
    onSuccess: (data) => {
      invalidateOutlets(queryClient, organizationId, authUser?.user?.id);
      onNotice(data?.message || (outlet?.id ? common.saved : common.created));
      onClose();
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) =>
        setError((field === 'user_ids' ? 'users' : field) as Path<FormValues>, { message })
      );
      setErrorMessage(getErrorMessage(error, common.failed));
    },
  });

  const onSubmit = handleSubmit((values) =>
    mutation.mutate({
      ...values,
      user_ids: values.users.map((user) => user.id),
      ...(outlet?.id ? { id: outlet.id } : {}),
    })
  );

  return (
    <FormDialog
      title={!outlet ? t.title.new : format(t.title.edit, { name: outlet.name })}
      cancelLabel={t.buttons.cancel}
      submitLabel={t.buttons.submit}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={() => void onSubmit()}
    >
      <TextField control={control} name="name" label={t.labels.name} />

      <Controller
        control={control}
        name="type"
        render={({ field, fieldState }) => {
          const current = OUTLET_TYPES.find(
            (option) => option.value.toLowerCase() === String(field.value ?? '').toLowerCase()
          );
          return (
            <OptionPicker
              label={t.labels.type}
              options={OUTLET_TYPES}
              value={current ? [current.value] : []}
              error={fieldState.error?.message}
              onChange={(values) => field.onChange(values[0])}
            />
          );
        }}
      />

      <TextField control={control} name="address" label={t.labels.address} />

      {hasProjectManagement ? (
        <Controller
          control={control}
          name="project_id"
          render={({ field, fieldState }) => (
            <OutletProjectSelector
              label={t.labels.project}
              defaultValue={outlet?.project ?? null}
              error={fieldState.error?.message}
              onChange={(project) => field.onChange(project?.id ?? null)}
            />
          )}
        />
      ) : null}

      {/* ---- Counters ---- */}
      <Text style={[styles.section, { color: palette.textPrimary }]}>{t.labels.counters}</Text>
      {fields.map((item, index) => (
        <View
          key={item.id}
          style={[styles.counter, { borderColor: palette.divider, backgroundColor: palette.paper }]}
        >
          <View style={styles.counterBody}>
            <TextField
              control={control}
              name={`counters.${index}.name`}
              label={t.labels.counterName}
            />
            <Controller
              control={control}
              name={`counters.${index}.ledger_ids`}
              render={({ field, fieldState }) => (
                <OptionPicker
                  multiple
                  label={t.labels.ledgerAccounts}
                  options={ledgerOptions}
                  knownOptions={toOptions(item.ledgers ?? [])}
                  loading={ledgersQuery.isPending}
                  value={(field.value ?? []).map(String)}
                  error={fieldState.error?.message}
                  onChange={(values) => field.onChange(values.map(Number))}
                />
              )}
            />
          </View>
          {fields.length > 1 ? (
            <IconButton
              icon="close-box"
              iconColor={palette.error}
              accessibilityLabel={x.outletForm.removeCounter}
              onPress={() => remove(index)}
            />
          ) : null}
        </View>
      ))}
      {arrayError(errors.counters) ? (
        <Text style={[styles.error, { color: palette.error }]}>{arrayError(errors.counters)}</Text>
      ) : null}
      <View style={styles.addRow}>
        <Button
          mode="outlined"
          compact
          icon="plus"
          onPress={() => append({ name: '', ledger_ids: [] }, { shouldFocus: false })}
        >
          {t.buttons.add}
        </Button>
      </View>

      {/* ---- Stores (sub-stores allowed) ---- */}
      <Controller
        control={control}
        name="stores"
        render={({ field, fieldState }) => (
          <OptionPicker
            multiple
            label={x.common.store}
            options={storeOptions}
            knownOptions={toOptions(field.value ?? [])}
            loading={storesQuery.isPending}
            value={(field.value ?? []).map((store) => String(store.id))}
            error={arrayError(fieldState.error)}
            onChange={(values) => field.onChange(pickRecords(values, field.value ?? [], stores))}
          />
        )}
      />

      {/* ---- Product categories the outlet may sell ---- */}
      <Text style={[styles.hint, { color: palette.textSecondary }]}>
        {t.messages.restrictCategories}
      </Text>
      <Controller
        control={control}
        name="product_categories"
        render={({ field, fieldState }) => (
          <OptionPicker
            multiple
            label={x.common.productCategory}
            options={categoryOptions}
            knownOptions={toOptions(field.value ?? [])}
            loading={categoriesQuery.isPending}
            value={(field.value ?? []).map((category) => String(category.id))}
            error={arrayError(fieldState.error)}
            onChange={(values) =>
              field.onChange(pickRecords(values, field.value ?? [], categoriesQuery.data ?? []))
            }
          />
        )}
      />

      {/* ---- Users (managed by the project's cost center when a project is linked) ---- */}
      {projectId ? (
        <View>
          <Text style={[styles.hint, { color: palette.textSecondary }]}>
            {t.messages.usersManagedByProject}
          </Text>
          <View style={styles.chips}>
            {(outlet?.users ?? []).map((user) => (
              <Chip key={user.id} compact>
                {user.name}
              </Chip>
            ))}
          </View>
        </View>
      ) : (
        <Controller
          control={control}
          name="users"
          render={({ field, fieldState }) => (
            <OptionPicker
              multiple
              label={x.common.users}
              options={userOptions}
              knownOptions={toOptions(field.value ?? [])}
              loading={usersQuery.isPending}
              value={(field.value ?? []).map((user) => String(user.id))}
              error={arrayError(fieldState.error)}
              onChange={(values) => field.onChange(pickRecords(values, field.value ?? [], users))}
            />
          )}
        />
      )}
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  section: { fontFamily: fonts.semiBold, fontSize: 15, marginTop: 8, marginBottom: 6 },
  counter: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
  },
  counterBody: { flex: 1 },
  addRow: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 12 },
  error: { fontSize: 12, marginBottom: 6 },
  hint: { fontSize: 13, marginBottom: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
});
