import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import {
  departmentsApi,
  type Department,
  type DepartmentPayload,
} from '../../../api/modules/humanResources/departments/services';
import { useAuth } from '../../../auth/AuthProvider';
import FormDialog from '../../../components/common/FormDialog';
import { SelectInput } from '../../../components/form/SelectField';
import TextField from '../../../components/form/TextField';
import { MODULES } from '../../../constants/modules';
import { dictionary } from '../../../i18n';
import { useLedgerOptions } from '../../accounts/ledgers/forms/useLedgerOptions';

type Props = {
  department?: Department | null;
  onDismiss: () => void;
  onSaved: (message: string) => void;
};

type FormValues = {
  name: string;
  code: string;
  description: string;
  salary_expense_ledger_id: number | null;
};

const t = dictionary.hr.departments.form;
const EXPENSE_GROUPS = ['Expenses'];

export default function DepartmentForm({ department, onDismiss, onSaved }: Props) {
  const { authOrganization, organizationHasSubscribed } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');
  const hasAccounts = organizationHasSubscribed(MODULES.ACCOUNTS_AND_FINANCE);
  const isEditing = !!department?.id;

  // Edit opens with a fresh copy of the record, like web EditDepartment (showDepartment).
  const detailQuery = useQuery({
    queryKey: ['humanResources', organizationId, 'departments', department?.id],
    queryFn: () => departmentsApi.show(department!.id),
    enabled: isEditing,
  });
  const record = detailQuery.data ?? department;

  // LedgerSelect allowedGroups={['Expenses']}.
  const ledgerOptions = useLedgerOptions(EXPENSE_GROUPS, hasAccounts);

  const schema = useMemo(
    () =>
      yup.object({
        name: yup.string().required(t.validation.nameRequired).max(255),
        code: yup.string().max(50).default(''),
        description: yup.string().default(''),
        salary_expense_ledger_id: hasAccounts
          ? yup
              .number()
              .typeError(t.validation.fieldRequired)
              .required(t.validation.fieldRequired)
              .positive(t.validation.invalidLedger)
          : yup.number().nullable().defined().positive(t.validation.invalidLedger),
      }),
    [hasAccounts]
  );

  const { control, handleSubmit, setError } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    values: {
      name: record?.name ?? '',
      code: record?.code ?? '',
      description: record?.description ?? '',
      salary_expense_ledger_id: record?.salary_expense_ledger_id ?? null,
    },
  });

  // ---- Save (add / update) ----
  const mutation = useMutation({
    mutationFn: (values: DepartmentPayload) =>
      isEditing
        ? departmentsApi.update({ ...values, id: department!.id })
        : departmentsApi.create(values),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', organizationId, 'departments'],
      });
      onSaved(isEditing ? t.messages.updateSuccess : t.messages.addSuccess);
      onDismiss();
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) =>
        setError(field as keyof FormValues, { message })
      );
      setErrorMessage(getErrorMessage(error));
    },
  });

  return (
    <FormDialog
      title={isEditing ? t.titles.edit.replace('{name}', department!.name) : t.titles.add}
      cancelLabel={t.buttons.cancel}
      submitLabel={t.buttons.submit}
      submitting={mutation.isPending}
      loading={isEditing && detailQuery.isFetching}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onDismiss}
      onSubmit={() => void handleSubmit((values) => mutation.mutate(values))()}
    >
      <TextField
        control={control}
        name="name"
        label={t.labels.name}
        placeholder={t.placeholders.name}
      />
      <TextField
        control={control}
        name="code"
        label={t.labels.code}
        placeholder={t.placeholders.code}
      />
      {hasAccounts ? (
        <Controller
          control={control}
          name="salary_expense_ledger_id"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <SelectInput
              label={t.labels.salaryExpenseLedger}
              options={ledgerOptions}
              value={value ? String(value) : ''}
              error={error?.message}
              onChange={(option) => onChange(Number(option.value))}
            />
          )}
        />
      ) : null}
      <TextField
        control={control}
        name="description"
        label={t.labels.description}
        placeholder={t.placeholders.description}
        multiline
        numberOfLines={2}
      />
    </FormDialog>
  );
}
