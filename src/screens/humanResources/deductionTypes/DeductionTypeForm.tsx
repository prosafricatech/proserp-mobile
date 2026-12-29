import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import React, { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { HelperText, IconButton, Switch, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import type { CreatedLedger } from '../../../api/modules/accounts/ledgers/services';
import type { ApplyToEmployees } from '../../../api/modules/humanResources/allowanceTypes/services';
import {
  deductionTypesApi,
  RESERVED_DEDUCTION_CODES,
  type DeductionCategory,
  type DeductionComputationMethod,
  type DeductionType,
  type DeductionTypePayload,
} from '../../../api/modules/humanResources/deductionTypes/services';
import { useAuth } from '../../../auth/AuthProvider';
import FormDialog from '../../../components/common/FormDialog';
import AmountField from '../../../components/form/AmountField';
import { SelectInput } from '../../../components/form/SelectField';
import TextField from '../../../components/form/TextField';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import QuickAddLedger, { withAddedLedger } from '../../accounts/ledgers/forms/QuickAddLedger';
import { useLedgerOptions } from '../../accounts/ledgers/forms/useLedgerOptions';
import HrBulkConfirmDialog from '../HrBulkConfirmDialog';

type Props = {
  deductionType?: DeductionType | null;
  onDismiss: () => void;
  onSaved: (message: string) => void;
};

const t = dictionary.hr.deductionTypes.form;

// Web LedgerSelect allowedGroups per code. WEB-QUIRK kept: ABSENT_DEDUCTION is labelled
// "Expense Ledger (credited back)" but web offers Liabilities ledgers for it.
const RECEIVABLE_GROUPS = ['Current Assets'];
const ABSENCE_GROUPS = ['Liabilities'];
const PAYABLE_GROUPS = ['Liabilities', 'Current Assets'];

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

const buildSchema = (ledgerRequired: boolean) =>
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
    default_value: yup
      .number()
      .typeError(t.validation.defaultValueNumber)
      .required(t.validation.defaultValueRequired)
      .min(0, t.validation.defaultValueMin),
    payable_ledger_id: ledgerRequired
      ? yup
          .number()
          .typeError(t.validation.fieldRequired)
          .required(t.validation.fieldRequired)
          .positive(t.validation.fieldRequired)
      : yup.number().nullable().default(null),
    is_pre_tax: yup.boolean().required(),
    description: yup.string().max(500, t.validation.descriptionMax).default(''),
    apply_to_employees: yup
      .mixed<ApplyToEmployees>()
      .oneOf(['none', 'all', 'active_contracts'])
      .default('none'),
  });
type FormValues = yup.InferType<ReturnType<typeof buildSchema>>;

type BulkConfirm = { payload: DeductionTypePayload; wouldUpdate: number; wouldCreate: number };

export default function DeductionTypeForm({ deductionType, onDismiss, onSaved }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, organizationHasSubscribed, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');
  const [bulkConfirm, setBulkConfirm] = useState<BulkConfirm | null>(null);
  const [quickAddLedgerOpen, setQuickAddLedgerOpen] = useState(false);
  const [addedPayableLedger, setAddedPayableLedger] = useState<CreatedLedger | null>(null);
  const hasAccounts = organizationHasSubscribed(MODULES.ACCOUNTS_AND_FINANCE);
  const canQuickAddLedger = checkOrganizationPermission(PERMISSIONS.ACCOUNTS_MASTERS_CREATE);
  const isEditing = !!deductionType?.id;

  // Edit opens with a fresh copy of the record, like web EditDeductionType.
  const detailQuery = useQuery({
    queryKey: ['humanResources', organizationId, 'deductionTypes', deductionType?.id],
    queryFn: () => deductionTypesApi.show(deductionType!.id),
    enabled: isEditing,
  });
  const record = detailQuery.data ?? deductionType;

  // An unmapped ABSENT_DEDUCTION still posts (back to salary expense), so it is the one
  // type whose ledger is never required.
  const schema = useMemo(
    () => buildSchema(hasAccounts && record?.code !== 'ABSENT_DEDUCTION'),
    [hasAccounts, record?.code]
  );

  const { control, handleSubmit, setError, setValue } = useForm({
    resolver: yupResolver(schema),
    values: {
      name: record?.name ?? '',
      code: record?.code ?? '',
      category: record?.category || 'statutory',
      computation_method: record?.computation_method || 'fixed',
      default_value: String(record?.default_value ?? 0),
      payable_ledger_id: record?.payable_ledger_id ?? null,
      is_pre_tax: record?.is_pre_tax || false,
      description: record?.description ?? '',
      apply_to_employees: 'none',
    } as unknown as FormValues,
  });
  const applyScope = useWatch({ control, name: 'apply_to_employees' });
  const watchedCode = useWatch({ control, name: 'code' });

  // STAFF_LOAN posts to a receivable and ABSENT_DEDUCTION credits salary expense back,
  // so each gets its own label and ledger groups.
  const isStaffLoanRepayment = watchedCode === 'STAFF_LOAN';
  const isAbsenceDeduction = watchedCode === 'ABSENT_DEDUCTION';
  const isReservedType = isEditing && RESERVED_DEDUCTION_CODES.includes(watchedCode || '');
  const ledgerGroups = isStaffLoanRepayment
    ? RECEIVABLE_GROUPS
    : isAbsenceDeduction
      ? ABSENCE_GROUPS
      : PAYABLE_GROUPS;
  const ledgerOptions = useLedgerOptions(ledgerGroups, hasAccounts);
  const ledgerLabel = isStaffLoanRepayment
    ? t.labels.receivableLedger
    : isAbsenceDeduction
      ? t.labels.expenseLedger
      : t.labels.payableLedger;

  // ---- Save (add / update), with the bulk-application confirmation round trip ----
  const mutation = useMutation({
    mutationFn: (payload: DeductionTypePayload) =>
      isEditing
        ? deductionTypesApi.update({ ...payload, id: deductionType!.id })
        : deductionTypesApi.create(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', organizationId, 'deductionTypes'],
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
        {isReservedType ? (
          <View
            style={[styles.alert, { backgroundColor: palette.paper, borderColor: palette.info }]}
          >
            <Text style={{ color: palette.textPrimary }}>{t.helpers.reservedAlert}</Text>
          </View>
        ) : null}
        <TextField control={control} name="name" label={t.labels.name} disabled={isReservedType} />
        <TextField control={control} name="code" label={t.labels.code} disabled={isReservedType} />
        <Controller
          control={control}
          name="category"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <View pointerEvents={isReservedType ? 'none' : 'auto'}>
              <SelectInput
                label={t.labels.category}
                options={CATEGORY_OPTIONS}
                value={value}
                error={error?.message}
                onChange={(option) => onChange(option.value)}
              />
            </View>
          )}
        />
        <Controller
          control={control}
          name="computation_method"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <View pointerEvents={isReservedType ? 'none' : 'auto'}>
              <SelectInput
                label={t.labels.computationMethod}
                options={METHOD_OPTIONS}
                value={value}
                error={error?.message}
                onChange={(option) => onChange(option.value)}
              />
            </View>
          )}
        />
        <AmountField
          control={control}
          name="default_value"
          label={t.labels.defaultValue}
          disabled={isReservedType}
        />
        <Controller
          control={control}
          name="is_pre_tax"
          render={({ field: { value, onChange } }) => (
            <View style={styles.switchRow}>
              <Switch
                value={!!value}
                disabled={isReservedType}
                onValueChange={onChange}
                accessibilityLabel={t.labels.isPreTax}
              />
              <Text style={{ color: palette.textPrimary }}>{t.labels.isPreTax}</Text>
            </View>
          )}
        />
        {hasAccounts ? (
          <Controller
            control={control}
            name="payable_ledger_id"
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <View>
                <View style={styles.row}>
                  <View style={styles.flex}>
                    <SelectInput
                      label={ledgerLabel}
                      options={withAddedLedger(
                        [{ value: '', label: t.options.none }, ...ledgerOptions],
                        addedPayableLedger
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
                      onPress={() => setQuickAddLedgerOpen(true)}
                    />
                  ) : null}
                </View>
                {isStaffLoanRepayment ? (
                  <HelperText type="info">{t.helpers.staffLoan}</HelperText>
                ) : null}
                {isAbsenceDeduction ? (
                  <HelperText type="info">{t.helpers.absence}</HelperText>
                ) : null}
              </View>
            )}
          />
        ) : null}
        {/* Reserved types are computed per period, so there is nothing flat to apply. */}
        {!isReservedType ? (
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
        ) : null}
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

      {quickAddLedgerOpen ? (
        <QuickAddLedger
          ledgerType="credit"
          heading={t.titles.quickAddLedger}
          onClose={() => setQuickAddLedgerOpen(false)}
          onNotice={setErrorMessage}
          onAdded={(ledger) => {
            setAddedPayableLedger(ledger);
            setValue('payable_ledger_id', ledger.id, { shouldValidate: true, shouldDirty: true });
          }}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  alert: { borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 8 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  flex: { flex: 1 },
  // Lines the quick add button up with the input (the field label sits above it).
  sideButton: { marginTop: 25 },
});
