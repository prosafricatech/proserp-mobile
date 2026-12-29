// Port of live-repo projectManagement/projects/profile/subcontracts/SubcontractForm.jsx: create or
// edit a subcontract (subcontractor with quick add, assigned store, currency and exchange rate,
// reference, commencement and completion dates, remarks).
// Render it only while open. It gets the project as a prop: its fields render in a Portal, outside
// the project profile provider.
import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { Controller, useForm, useWatch, type Path, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../../api/client';
import type { Currency, Stakeholder } from '../../../../../api/modules/masters/types';
import { subcontractsApi } from '../../../../../api/modules/projectManagement/subcontracts/services';
import type { Project, Subcontract } from '../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../../components/common/FullScreenDialog';
import DateTimeInput from '../../../../../components/form/DateTimeInput';
import NumberInput from '../../../../../components/form/NumberInput';
import TextField from '../../../../../components/form/TextField';
import { PERMISSIONS } from '../../../../../constants/permissions';
import { dictionary, format } from '../../../../../i18n';
import StakeholderQuickAdd from '../../../../masters/stakeholders/StakeholderQuickAdd';
import { useStakeholderOptionsQuery } from '../../../../masters/stakeholders/stakeholderQueries';
import OptionPicker, { type PickerOption } from '../../../../../components/form/OptionPicker';
import { storePickerOptions, storeTreeOptions } from '../../../../../components/form/storeTree';
import { useCurrencies } from '../../../../masters/currencies/currencyQueries';
import { useStoreOptions } from '../../../../procurement/shared/useProcurementOptions';
import { projectKeys } from '../../../projectQueries';

const t = dictionary.projectManagement.subcontracts.form;
const shared = dictionary.projectManagement.core.shared;
const common = dictionary.masters.common;
const tips = dictionary.tooltips;

// Web validationSchema: only the subcontractor is required.
const schema = yup.object({
  subcontractor_id: yup
    .number()
    .nullable()
    .required(t.errors.subcontractorRequired)
    .typeError(t.errors.subcontractorRequired),
});

// Web SubcontractForm defaultValues; web posts all of them.
type FormValues = {
  id?: number;
  project_id: number;
  subcontractor_id: number | null;
  store_id: number | null;
  commencement_date: string | null;
  completion_date: string | null;
  currency_id: number | null;
  exchange_rate: number | null;
  reference?: string | null;
  remarks?: string | null;
};

// Fields a backend validation error can be shown under.
const FORM_FIELDS = new Set<string>([
  'subcontractor_id',
  'store_id',
  'commencement_date',
  'completion_date',
  'currency_id',
  'exchange_rate',
  'reference',
  'remarks',
]);

const NO_STAKEHOLDERS: Stakeholder[] = [];

// Web StakeholderSelector getOptionLabel: "name (phone)".
const stakeholderLabel = (stakeholder: Pick<Stakeholder, 'name' | 'phone'>) =>
  `${stakeholder.name}${stakeholder.phone ? ` (${stakeholder.phone})` : ''}`;

// Web CurrencySelector getOptionLabel.
const currencyLabel = (currency: Pick<Currency, 'name_plural' | 'symbol'>) =>
  `${currency.name_plural} (${currency.symbol})`;

// Web selectors show a saved value only when their options hold it.
const pickerValue = (options: PickerOption[], id: number | null | undefined) =>
  id != null && options.some((option) => option.value === String(id)) ? [String(id)] : [];

type Props = {
  project: Project;
  // The subcontract's details (GET /project-subcontract/{id}) when editing.
  subcontract?: Subcontract | null;
  onClose: () => void;
  onNotice: (message: string) => void;
};

export default function SubcontractForm({ project, subcontract = null, onClose, onNotice }: Props) {
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const organizationId = organization?.id;
  const queryClient = useQueryClient();
  const isEditing = !!subcontract?.id;
  const canCreateStakeholder = checkOrganizationPermission(PERMISSIONS.STAKEHOLDERS_CREATE);
  const [quickAddVisible, setQuickAddVisible] = useState(false);
  const [addedStakeholder, setAddedStakeholder] = useState<Stakeholder | null>(null);
  const [dialogNotice, setDialogNotice] = useState('');

  const { control, handleSubmit, setValue, setError, clearErrors } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: {
      id: subcontract?.id,
      project_id: project.id,
      subcontractor_id: subcontract?.subcontractor_id ?? null,
      store_id: subcontract?.store_id ?? null,
      commencement_date: subcontract?.commencement_date ?? null,
      completion_date: subcontract?.completion_date ?? null,
      currency_id: subcontract ? (subcontract.currency_id ?? null) : 1,
      exchange_rate: subcontract ? (subcontract.exchange_rate ?? null) : 1,
      reference: subcontract?.reference,
      remarks: subcontract?.remarks,
    },
  });
  const [currencyId, commencementDate] = useWatch({
    control,
    name: ['currency_id', 'commencement_date'],
  });

  // ---------- subcontractor options (web StakeholderSelectProvider, type 'all') ----------
  const stakeholdersQuery = useStakeholderOptionsQuery('all');
  const stakeholders = stakeholdersQuery.data ?? NO_STAKEHOLDERS;

  // Web StakeholderSelector lists a quick-added subcontractor (last) at once.
  const subcontractorOptions = useMemo<PickerOption[]>(() => {
    const listed = stakeholders.filter(
      (stakeholder) => String(stakeholder.id) !== String(addedStakeholder?.id)
    );
    const all = addedStakeholder ? [...listed, addedStakeholder] : listed;
    return all.map((stakeholder) => ({
      value: String(stakeholder.id),
      label: stakeholderLabel(stakeholder),
    }));
  }, [stakeholders, addedStakeholder]);

  // The saved subcontractor keeps its name if the options do not hold it.
  const savedSubcontractorOptions = useMemo<PickerOption[]>(
    () =>
      subcontract?.subcontractor?.id
        ? [
            {
              value: String(subcontract.subcontractor.id),
              label: subcontract.subcontractor.name ?? '',
            },
          ]
        : [],
    [subcontract]
  );

  // ---------- store options (web StoreSelector, allowSubStores, proposedOptions) ----------
  // Web offers the project's stores and their sub-stores; only a project without a stores list
  // falls back to every store.
  const proposedStores = project.stores;
  const storesQuery = useStoreOptions(!proposedStores);
  const storeOptions = useMemo(
    () => storePickerOptions(storeTreeOptions(proposedStores ?? storesQuery.data ?? [])),
    [proposedStores, storesQuery.data]
  );

  // ---------- currency options (web CurrencySelectProvider) ----------
  const currencies = useCurrencies();
  const currencyOptions = useMemo<PickerOption[]>(
    () =>
      currencies.map((currency) => ({
        value: String(currency.id),
        label: currencyLabel(currency),
      })),
    [currencies]
  );

  // ---------- save (web addSubcontract / updateSubcontract) ----------
  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      subcontract?.id
        ? subcontractsApi.update({ ...values, id: subcontract.id })
        : subcontractsApi.create(values),
    onSuccess: (data) => {
      // Web invalidates ['subcontracts']: this project's list. Mobile also refreshes the update
      // form's subcontract picker and an edited subcontract's details.
      void queryClient.invalidateQueries({
        queryKey: projectKeys.subcontracts.list(organizationId, project.id),
      });
      void queryClient.invalidateQueries({
        queryKey: projectKeys.subcontracts.options(organizationId, project.id),
      });
      if (subcontract?.id) {
        void queryClient.invalidateQueries({
          queryKey: projectKeys.subcontracts.detail(organizationId, subcontract.id),
        });
      }
      onNotice(data?.message || (isEditing ? common.saved : common.created));
      onClose();
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) => {
        if (FORM_FIELDS.has(field)) {
          setError(field as Path<FormValues>, { type: 'server', message });
        }
      });
      setDialogNotice(getErrorMessage(error));
    },
  });

  const onSubmit = handleSubmit((values) => mutation.mutate(values));

  // ---------- subcontractor quick add (web StakeholderQuickAdd, create_payable) ----------
  const onStakeholderAdded = (stakeholder: Stakeholder) => {
    setAddedStakeholder(stakeholder);
    setValue('subcontractor_id', Number(stakeholder.id), {
      shouldDirty: true,
      shouldValidate: true,
    });
    setQuickAddVisible(false);
  };

  // Web CurrencySelector onChange: the currency's exchange rate (1 when it has none) replaces
  // the typed one.
  const changeCurrency = (values: string[]) => {
    const currency = currencies.find((option) => String(option.id) === values[0]) ?? null;
    setValue('currency_id', currency ? Number(currency.id) : null, {
      shouldDirty: true,
      shouldValidate: true,
    });
    clearErrors('exchange_rate');
    setValue('exchange_rate', currency?.exchangeRate ? currency.exchangeRate : 1);
  };

  // Web hides its own title while the quick add shows "Add Sub Contractor".
  const title = quickAddVisible
    ? t.titles.addSubContractor
    : subcontract
      ? format(t.titles.edit, { no: subcontract.subcontractNo ?? '' })
      : t.titles.new;

  return (
    <FullScreenDialog
      title={title}
      closeLabel={shared.cancel}
      onDismiss={onClose}
      dismissable={!mutation.isPending}
      notice={dialogNotice}
      onNoticeDismiss={() => setDialogNotice('')}
      footer={
        <>
          <Button onPress={onClose} disabled={mutation.isPending}>
            {shared.cancel}
          </Button>
          {/* Web hides Submit while the quick add is open. */}
          {!quickAddVisible ? (
            <Button
              mode="contained"
              loading={mutation.isPending}
              disabled={mutation.isPending}
              onPress={() => void onSubmit()}
            >
              {shared.submit}
            </Button>
          ) : null}
        </>
      }
    >
      {/* Web shows only the quick-add form while it is open. */}
      {quickAddVisible ? (
        <StakeholderQuickAdd
          createPayable
          title={t.titles.addSubContractor}
          onCancel={() => setQuickAddVisible(false)}
          onAdded={onStakeholderAdded}
          onNotice={setDialogNotice}
        />
      ) : (
        <>
          <Controller
            control={control}
            name="subcontractor_id"
            render={({ field, fieldState }) => (
              <View style={styles.pickerRow}>
                <View style={styles.flex}>
                  <OptionPicker
                    label={t.labels.subContractorName}
                    options={subcontractorOptions}
                    knownOptions={savedSubcontractorOptions}
                    value={field.value != null ? [String(field.value)] : []}
                    clearable
                    loading={stakeholdersQuery.isPending}
                    error={fieldState.error?.message}
                    onChange={(values) =>
                      setValue('subcontractor_id', values.length ? Number(values[0]) : null, {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                  />
                </View>
                {canCreateStakeholder ? (
                  <IconButton
                    icon="plus"
                    mode="outlined"
                    accessibilityLabel={tips.addSubContractor}
                    onPress={() => setQuickAddVisible(true)}
                    style={styles.sideButton}
                  />
                ) : null}
              </View>
            )}
          />

          <Controller
            control={control}
            name="store_id"
            render={({ field, fieldState }) => (
              <OptionPicker
                label={t.labels.storeAssigned}
                options={storeOptions}
                value={pickerValue(storeOptions, field.value)}
                clearable
                loading={!proposedStores && storesQuery.isPending}
                error={fieldState.error?.message}
                onChange={(values) =>
                  setValue('store_id', values.length ? Number(values[0]) : null, {
                    shouldDirty: true,
                  })
                }
              />
            )}
          />

          <Controller
            control={control}
            name="currency_id"
            render={({ field, fieldState }) => (
              <OptionPicker
                label={tips.currency}
                options={currencyOptions}
                value={pickerValue(currencyOptions, field.value)}
                clearable
                error={fieldState.error?.message}
                onChange={changeCurrency}
              />
            )}
          />

          {Number(currencyId) > 1 ? (
            <Controller
              control={control}
              name="exchange_rate"
              render={({ field, fieldState }) => (
                <NumberInput
                  label={shared.exchangeRate}
                  value={field.value}
                  error={fieldState.error?.message}
                  onChange={(value) =>
                    setValue('exchange_rate', value, { shouldValidate: true, shouldDirty: true })
                  }
                />
              )}
            />
          ) : null}

          <TextField control={control} name="reference" label={shared.reference} />

          {/* Web DateTimePicker: no clear button, the value is sent as an ISO string. */}
          <Controller
            control={control}
            name="commencement_date"
            render={({ field, fieldState }) => (
              <DateTimeInput
                label={shared.commencementDate}
                value={field.value}
                minDate={organization?.recording_start_date}
                error={fieldState.error?.message}
                onChange={(value) =>
                  setValue('commencement_date', value, { shouldValidate: true, shouldDirty: true })
                }
              />
            )}
          />

          <Controller
            control={control}
            name="completion_date"
            render={({ field, fieldState }) => (
              <DateTimeInput
                label={shared.completionDate}
                value={field.value}
                minDate={commencementDate}
                error={fieldState.error?.message}
                onChange={(value) =>
                  setValue('completion_date', value, { shouldValidate: true, shouldDirty: true })
                }
              />
            )}
          />

          <TextField
            control={control}
            name="remarks"
            label={t.labels.remarks}
            multiline
            numberOfLines={2}
          />
        </>
      )}
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pickerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  // Lines the add button up with the picker (its label sits above it).
  sideButton: { marginTop: 30 },
});
