import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import React, { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Pressable, StyleSheet, View } from 'react-native';
import { Checkbox, HelperText, IconButton, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import type { CreatedLedger } from '../../../api/modules/accounts/ledgers/services';
import {
  allowanceTypesApi,
  RESERVED_ALLOWANCE_CODES,
  type AllowanceType,
  type AllowanceTypePayload,
  type ApplyToEmployees,
} from '../../../api/modules/humanResources/allowanceTypes/services';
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
  allowanceType?: AllowanceType | null;
  onDismiss: () => void;
  onSaved: (message: string) => void;
};

const t = dictionary.hr.allowanceTypes.form;
const EXPENSE_GROUPS = ['Expenses'];

const schema = yup.object({
  name: yup.string().required(t.validation.nameRequired).max(255, t.validation.nameMax),
  code: yup.string().max(50, t.validation.codeMax).default(''),
  is_taxable: yup.boolean().required(),
  default_value: yup
    .number()
    .typeError(t.validation.defaultValueNumber)
    .required(t.validation.defaultValueRequired)
    .min(0, t.validation.defaultValueMin),
  // Optional: an unmapped allowance posts to the department's salary expense ledger.
  expense_ledger_id: yup.number().nullable().default(null),
  description: yup.string().max(500, t.validation.descriptionMax).default(''),
  apply_to_employees: yup
    .mixed<ApplyToEmployees>()
    .oneOf(['none', 'all', 'active_contracts'])
    .default('none'),
});
type FormValues = yup.InferType<typeof schema>;

type BulkConfirm = { payload: AllowanceTypePayload; wouldUpdate: number; wouldCreate: number };

const APPLY_OPTIONS = [
  { value: 'none', label: t.options.none },
  { value: 'all', label: t.options.allEmployees },
  { value: 'active_contracts', label: t.options.activeContracts },
];

export default function AllowanceTypeForm({ allowanceType, onDismiss, onSaved }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, organizationHasSubscribed, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');
  const [bulkConfirm, setBulkConfirm] = useState<BulkConfirm | null>(null);
  const [quickAddLedgerOpen, setQuickAddLedgerOpen] = useState(false);
  const [addedExpenseLedger, setAddedExpenseLedger] = useState<CreatedLedger | null>(null);
  const hasAccounts = organizationHasSubscribed(MODULES.ACCOUNTS_AND_FINANCE);
  const canQuickAddLedger = checkOrganizationPermission(PERMISSIONS.ACCOUNTS_MASTERS_CREATE);
  const isEditing = !!allowanceType?.id;

  // Edit opens with a fresh copy of the record, like web EditAllowanceType.
  const detailQuery = useQuery({
    queryKey: ['humanResources', organizationId, 'allowanceTypes', allowanceType?.id],
    queryFn: () => allowanceTypesApi.show(allowanceType!.id),
    enabled: isEditing,
  });
  const record = detailQuery.data ?? allowanceType;
  const ledgerOptions = useLedgerOptions(EXPENSE_GROUPS, hasAccounts);

  // Payroll matches these by code, so only the ledger and description stay editable
  // (the backend enforces the same lock).
  const isReservedType = isEditing && RESERVED_ALLOWANCE_CODES.includes(record?.code || '');

  const { control, handleSubmit, setError, setValue } = useForm({
    resolver: yupResolver(schema),
    values: {
      name: record?.name ?? '',
      code: record?.code ?? '',
      is_taxable: record?.is_taxable || false,
      default_value: String(record?.default_value ?? 0),
      expense_ledger_id: record?.expense_ledger_id ?? null,
      description: record?.description ?? '',
      apply_to_employees: 'none',
    } as unknown as FormValues,
  });
  const applyScope = useWatch({ control, name: 'apply_to_employees' });

  // ---- Save (add / update), with the bulk-application confirmation round trip ----
  const mutation = useMutation({
    mutationFn: (payload: AllowanceTypePayload) =>
      isEditing
        ? allowanceTypesApi.update({ ...payload, id: allowanceType!.id })
        : allowanceTypesApi.create(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', organizationId, 'allowanceTypes'],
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
        {hasAccounts ? (
          <Controller
            control={control}
            name="expense_ledger_id"
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <View style={styles.row}>
                <View style={styles.flex}>
                  <SelectInput
                    label={t.labels.expenseLedger}
                    options={withAddedLedger(
                      [{ value: '', label: t.options.none }, ...ledgerOptions],
                      addedExpenseLedger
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
            )}
          />
        ) : null}
        <AmountField
          control={control}
          name="default_value"
          label={t.labels.defaultValue}
          disabled={isReservedType}
        />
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
        <Controller
          control={control}
          name="is_taxable"
          render={({ field: { value, onChange } }) => (
            <Pressable
              style={styles.checkRow}
              disabled={isReservedType}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: !!value, disabled: isReservedType }}
              onPress={() => onChange(!value)}
            >
              <Checkbox status={value ? 'checked' : 'unchecked'} disabled={isReservedType} />
              <Text style={{ color: palette.textPrimary }}>{t.labels.isTaxable}</Text>
            </Pressable>
          )}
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
          ledgerType="debit"
          heading={t.titles.quickAddLedger}
          onClose={() => setQuickAddLedgerOpen(false)}
          onNotice={setErrorMessage}
          onAdded={(ledger) => {
            setAddedExpenseLedger(ledger);
            setValue('expense_ledger_id', ledger.id, { shouldValidate: true, shouldDirty: true });
          }}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  alert: { borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  flex: { flex: 1 },
  // Lines the quick add button up with the input (the field label sits above it).
  sideButton: { marginTop: 25 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 48 },
});
