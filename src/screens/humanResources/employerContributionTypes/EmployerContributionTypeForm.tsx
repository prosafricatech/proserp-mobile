import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import React, { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { HelperText, IconButton } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import type { CreatedLedger } from '../../../api/modules/accounts/ledgers/services';
import type { ApplyToEmployees } from '../../../api/modules/humanResources/allowanceTypes/services';
import type {
  DeductionCategory,
  DeductionComputationMethod,
} from '../../../api/modules/humanResources/deductionTypes/services';
import {
  employerContributionTypesApi,
  type EmployerContributionType,
  type EmployerContributionTypePayload,
} from '../../../api/modules/humanResources/employerContributionTypes/services';
import { useAuth } from '../../../auth/AuthProvider';
import FormDialog from '../../../components/common/FormDialog';
import AmountField from '../../../components/form/AmountField';
import { SelectInput, type SelectOption } from '../../../components/form/SelectField';
import TextField from '../../../components/form/TextField';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import QuickAddLedger, { withAddedLedger } from '../../accounts/ledgers/forms/QuickAddLedger';
import { useLedgerOptions } from '../../accounts/ledgers/forms/useLedgerOptions';
import HrBulkConfirmDialog from '../HrBulkConfirmDialog';

type Props = {
  contributionType?: EmployerContributionType | null;
  onDismiss: () => void;
  onSaved: (message: string) => void;
};

const t = dictionary.hr.employerContributionTypes.form;
const EXPENSE_GROUPS = ['Expenses'];
const PAYABLE_GROUPS = ['Liabilities'];

const CATEGORY_OPTIONS = [
  { value: 'statutory', label: t.options.statutory },
  { value: 'voluntary', label: t.options.voluntary },
];
const METHOD_OPTIONS = [
  { value: 'fixed', label: t.options.fixed },
  { value: 'percentage_of_basic', label: t.options.percentageOfBasic },
  { value: 'percentage_of_gross', label: t.options.percentageOfGross },
];
const APPLY_OPTIONS = [
  { value: 'none', label: t.options.none },
  { value: 'all', label: t.options.allEmployees },
  { value: 'active_contracts', label: t.options.activeContracts },
];

type LedgerField = 'expense_ledger_id' | 'payable_ledger_id';

const requiredLedger = () =>
  yup
    .number()
    .typeError(t.validation.fieldRequired)
    .required(t.validation.fieldRequired)
    .positive(t.validation.fieldRequired);

// WEB-QUIRK kept: web's schema has no rule for default_value (unlike deduction types).
const buildSchema = (hasAccounts: boolean) =>
  yup.object({
    name: yup.string().required(t.validation.nameRequired).max(255, t.validation.nameMax),
    code: yup.string().max(50, t.validation.codeMax).default(''),
    category: yup
      .mixed<DeductionCategory>()
      .oneOf(['statutory', 'voluntary'])
      .required(t.validation.categoryRequired),
    computation_method: yup
      .mixed<DeductionComputationMethod>()
      .oneOf(['fixed', 'percentage_of_basic', 'percentage_of_gross'])
      .required(t.validation.methodRequired),
    default_value: yup.string().default(''),
    payable_ledger_id: hasAccounts ? requiredLedger() : yup.number().nullable().default(null),
    expense_ledger_id: hasAccounts ? requiredLedger() : yup.number().nullable().default(null),
    description: yup.string().max(500, t.validation.descriptionMax).default(''),
    apply_to_employees: yup
      .mixed<ApplyToEmployees>()
      .oneOf(['none', 'all', 'active_contracts'])
      .default('none'),
  });
type FormValues = yup.InferType<ReturnType<typeof buildSchema>>;

type BulkConfirm = {
  payload: EmployerContributionTypePayload;
  wouldUpdate: number;
  wouldCreate: number;
};

export default function EmployerContributionTypeForm({
  contributionType,
  onDismiss,
  onSaved,
}: Props) {
  const { authOrganization, organizationHasSubscribed, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');
  const [bulkConfirm, setBulkConfirm] = useState<BulkConfirm | null>(null);
  // Web keeps one quick add dialog for both ledgers; the field says which one it fills.
  const [quickAddLedgerField, setQuickAddLedgerField] = useState<LedgerField | null>(null);
  const [addedLedgers, setAddedLedgers] = useState<Partial<Record<LedgerField, CreatedLedger>>>({});
  const hasAccounts = organizationHasSubscribed(MODULES.ACCOUNTS_AND_FINANCE);
  const canQuickAddLedger = checkOrganizationPermission(PERMISSIONS.ACCOUNTS_MASTERS_CREATE);
  const isEditing = !!contributionType?.id;

  // Edit opens with a fresh copy of the record, like web EditEmployerContributionType.
  const detailQuery = useQuery({
    queryKey: ['humanResources', organizationId, 'employerContributionTypes', contributionType?.id],
    queryFn: () => employerContributionTypesApi.show(contributionType!.id),
    enabled: isEditing,
  });
  const record = detailQuery.data ?? contributionType;
  const expenseLedgerOptions = useLedgerOptions(EXPENSE_GROUPS, hasAccounts);
  const payableLedgerOptions = useLedgerOptions(PAYABLE_GROUPS, hasAccounts);
  const schema = useMemo(() => buildSchema(hasAccounts), [hasAccounts]);

  const { control, handleSubmit, setError, setValue } = useForm({
    resolver: yupResolver(schema),
    values: {
      name: record?.name ?? '',
      code: record?.code ?? '',
      category: record?.category || 'statutory',
      computation_method: record?.computation_method || 'fixed',
      default_value: String(record?.default_value ?? 0),
      payable_ledger_id: record?.payable_ledger_id ?? null,
      expense_ledger_id: record?.expense_ledger_id ?? null,
      description: record?.description ?? '',
      apply_to_employees: 'none',
    } as unknown as FormValues,
  });
  const applyScope = useWatch({ control, name: 'apply_to_employees' });

  // ---- Save (add / update), with the bulk-application confirmation round trip ----
  const mutation = useMutation({
    mutationFn: (payload: EmployerContributionTypePayload) =>
      isEditing
        ? employerContributionTypesApi.update({ ...payload, id: contributionType!.id })
        : employerContributionTypesApi.create(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', organizationId, 'employerContributionTypes'],
      });
      onSaved(isEditing ? t.messages.updateSuccess : t.messages.addSuccess);
      onDismiss();
    },
    onError: (error, payload) => {
      const counts = isAxiosError(error)
        ? (error.response?.data as { would_update?: number; would_create?: number })
        : undefined;
      if (counts?.would_update !== undefined || counts?.would_create !== undefined) {
        setBulkConfirm({
          payload,
          wouldUpdate: counts.would_update || 0,
          wouldCreate: counts.would_create || 0,
        });
        return;
      }
      Object.entries(getFieldErrors(error)).forEach(([field, message]) =>
        setError(field as keyof FormValues, { message })
      );
      setErrorMessage(getErrorMessage(error));
    },
  });

  const confirmBulk = () => {
    if (bulkConfirm) mutation.mutate({ ...bulkConfirm.payload, force_update: true });
    setBulkConfirm(null);
  };

  const renderLedger = (name: LedgerField, label: string, options: SelectOption[]) => (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, onChange }, fieldState: { error } }) => (
        <View style={styles.row}>
          <View style={styles.flex}>
            <SelectInput
              label={label}
              options={withAddedLedger(
                [{ value: '', label: t.options.none }, ...options],
                addedLedgers[name] ?? null
              )}
              value={value ? String(value) : ''}
              error={error?.message}
              onChange={(option) => onChange(option.value ? Number(option.value) : null)}
            />
          </View>
          {canQuickAddLedger ? (
            <IconButton
              icon="plus"
              mode="outlined"
              style={styles.sideButton}
              accessibilityLabel={dictionary.tooltips.quickAddLedger}
              onPress={() => setQuickAddLedgerField(name)}
            />
          ) : null}
        </View>
      )}
    />
  );

  return (
    <>
      <FormDialog
        title={isEditing ? t.titles.edit : t.titles.add}
        cancelLabel={t.buttons.cancel}
        submitLabel={t.buttons.submit}
        submitting={mutation.isPending}
        loading={isEditing && detailQuery.isFetching}
        errorMessage={errorMessage}
        onErrorDismiss={() => setErrorMessage('')}
        onDismiss={onDismiss}
        onSubmit={() => void handleSubmit((values) => mutation.mutate(values))()}
      >
        <TextField control={control} name="name" label={t.labels.name} />
        <TextField control={control} name="code" label={t.labels.code} />
        <Controller
          control={control}
          name="category"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <SelectInput
              label={t.labels.category}
              options={CATEGORY_OPTIONS}
              value={value}
              error={error?.message}
              onChange={(option) => onChange(option.value)}
            />
          )}
        />
        <Controller
          control={control}
          name="computation_method"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <SelectInput
              label={t.labels.computationMethod}
              options={METHOD_OPTIONS}
              value={value}
              error={error?.message}
              onChange={(option) => onChange(option.value)}
            />
          )}
        />
        <AmountField control={control} name="default_value" label={t.labels.defaultValue} />
        {hasAccounts ? (
          <>
            {renderLedger('expense_ledger_id', t.labels.expenseLedger, expenseLedgerOptions)}
            {renderLedger('payable_ledger_id', t.labels.payableLedger, payableLedgerOptions)}
          </>
        ) : null}
        <Controller
          control={control}
          name="apply_to_employees"
          render={({ field: { value, onChange } }) => (
            <View>
              <SelectInput
                label={t.labels.applyToEmployees}
                options={APPLY_OPTIONS}
                value={value || 'none'}
                onChange={(option) => onChange(option.value)}
              />
              <HelperText type="info">
                {applyScope !== 'none' ? t.helpers.applyAll : t.helpers.applyNone}
              </HelperText>
            </View>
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

      <HrBulkConfirmDialog
        visible={!!bulkConfirm}
        title={t.titles.confirmBulk}
        intro={t.bulk.intro}
        lines={[
          {
            label: t.bulk.willUpdate,
            value: t.bulk.employeesCount.replace('{count}', String(bulkConfirm?.wouldUpdate)),
            note: bulkConfirm?.wouldUpdate ? t.bulk.updateNote : undefined,
          },
          {
            label: t.bulk.willCreate,
            value: t.bulk.newEmployeesCount.replace('{count}', String(bulkConfirm?.wouldCreate)),
            note: bulkConfirm?.wouldCreate ? t.bulk.createNote : undefined,
          },
        ]}
        warning={t.bulk.warning}
        cancelLabel={t.buttons.cancel}
        continueLabel={t.buttons.continue}
        onCancel={() => setBulkConfirm(null)}
        onConfirm={confirmBulk}
      />

      {quickAddLedgerField ? (
        <QuickAddLedger
          // Web: debit for the expense ledger, credit for the payable ledger.
          ledgerType={quickAddLedgerField === 'payable_ledger_id' ? 'credit' : 'debit'}
          heading={t.titles.quickAddLedger}
          onClose={() => setQuickAddLedgerField(null)}
          onNotice={setErrorMessage}
          onAdded={(ledger) => {
            setAddedLedgers((current) => ({ ...current, [quickAddLedgerField]: ledger }));
            setValue(quickAddLedgerField, ledger.id, { shouldValidate: true, shouldDirty: true });
          }}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  flex: { flex: 1 },
  // Lines the quick add button up with the input (the field label sits above it).
  sideButton: { marginTop: 25 },
});
