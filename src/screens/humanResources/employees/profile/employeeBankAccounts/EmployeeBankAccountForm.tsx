import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ActivityIndicator, Checkbox } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../../api/client';
import {
  employeeBankAccountsApi,
  type EmployeeBankAccount,
  type EmployeeBankAccountPayload,
} from '../../../../../api/modules/humanResources/employeeBankAccounts/services';
import { banksApi } from '../../../../../api/modules/masters/banks/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import FormDialog from '../../../../../components/common/FormDialog';
import SelectField from '../../../../../components/form/SelectField';
import TextField from '../../../../../components/form/TextField';
import { dictionary } from '../../../../../i18n';

const t = dictionary.hr.employeeBankAccounts;
const v = t.form.validation;
const common = dictionary.hr.profileSectionsCommon;

const schema = yup.object({
  id: yup.number().optional(),
  employee_id: yup.number().optional(),
  bank_id: yup.number().typeError(v.bankRequired).required(v.bankRequired),
  branch: yup.string().max(100, v.branchMax),
  bank_code: yup.string().max(50, v.bankCodeMax),
  account_number: yup.string().required(v.accountNumberRequired).max(50, v.accountNumberMax),
  account_name: yup.string().required(v.accountNameRequired).max(200, v.accountNameMax),
  is_primary: yup.boolean().required(),
});

type FormValues = yup.InferType<typeof schema>;

type Props = {
  account?: EmployeeBankAccount | null;
  // Pre-fills employee_id when opened from the Employee Profile (add only on web).
  employeeId?: number;
  onDismiss: () => void;
  onSaved: (message: string) => void;
};

// Port of live-repo employees/profile/employeeBankAccounts/EmployeeBankAccountForm.tsx.
export default function EmployeeBankAccountForm({
  account,
  employeeId,
  onDismiss,
  onSaved,
}: Props) {
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');
  const isEditing = !!account?.id;

  // ---- Banks query (web: first 200 banks, cached for 10 minutes) ----
  const banksQuery = useQuery({
    queryKey: ['humanResources', authOrganization?.organization.id, 'banksForEmployeeAccounts'],
    queryFn: () => banksApi.list({ page: 1, limit: 200 }),
    staleTime: 1000 * 60 * 10,
  });

  const bankOptions = useMemo(
    () =>
      (banksQuery.data?.data ?? []).map((bank) => ({
        value: String(bank.id),
        label: bank.short_name ? `${bank.name} (${bank.short_name})` : bank.name,
      })),
    [banksQuery.data]
  );

  const { control, handleSubmit, setError } = useForm({
    resolver: yupResolver(schema),
    defaultValues: {
      id: account?.id,
      employee_id: employeeId || account?.employee_id,
      bank_id: account?.bank_id ? String(account.bank_id) : '',
      branch: account?.branch || '',
      bank_code: account?.bank_code || '',
      account_number: account?.account_number || '',
      account_name: account?.account_name || '',
      is_primary: account?.is_primary || false,
    } as unknown as FormValues,
  });

  // ---- Save mutation (add / update) ----
  const mutation = useMutation({
    mutationFn: (values: EmployeeBankAccountPayload) =>
      isEditing
        ? employeeBankAccountsApi.update({ ...values, id: account!.id })
        : employeeBankAccountsApi.create(values),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', authOrganization?.organization.id, 'employeeBankAccounts'],
      });
      onSaved(isEditing ? t.messages.updated : t.messages.added);
      onDismiss();
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) =>
        setError(field as keyof FormValues, { message })
      );
      setErrorMessage(getErrorMessage(error, common.somethingWentWrong));
    },
  });

  return (
    <FormDialog
      title={isEditing ? t.form.editTitle : t.form.addTitle}
      cancelLabel={common.cancel}
      submitLabel={common.submit}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onDismiss}
      onSubmit={() =>
        void handleSubmit((values) => mutation.mutate(values as EmployeeBankAccountPayload))()
      }
    >
      {banksQuery.isFetching && !bankOptions.length ? <ActivityIndicator /> : null}
      <SelectField
        control={control}
        name="bank_id"
        label={t.form.labels.bank}
        options={bankOptions}
      />
      <TextField control={control} name="branch" label={t.form.labels.branch} />
      <TextField
        control={control}
        name="bank_code"
        label={t.form.labels.bankCode}
        helper={t.form.helper.bankCode}
      />
      <TextField control={control} name="account_number" label={t.form.labels.accountNumber} />
      <TextField control={control} name="account_name" label={t.form.labels.accountName} />
      <Controller
        control={control}
        name="is_primary"
        render={({ field: { value, onChange } }) => (
          <Checkbox.Item
            mode="android"
            position="leading"
            label={t.form.labels.setPrimary}
            status={value ? 'checked' : 'unchecked'}
            onPress={() => onChange(!value)}
          />
        )}
      />
    </FormDialog>
  );
}
