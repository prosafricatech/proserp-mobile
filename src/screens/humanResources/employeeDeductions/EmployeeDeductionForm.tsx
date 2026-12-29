// Port of live-repo humanResources/employeeDeductions/EmployeeDeductionForm.tsx.
import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ActivityIndicator } from 'react-native-paper';
import * as yup from 'yup';
import { getFieldErrors } from '../../../api/client';
import { deductionTypesApi } from '../../../api/modules/humanResources/deductionTypes/services';
import { payrollEmployeeDeductionsApi } from '../../../api/modules/humanResources/payrollEmployeeDeductions/services';
import type {
  EmployeeDeduction,
  EmployeeDeductionPayload,
} from '../../../api/modules/humanResources/payrollEmployeeDeductions/types';
import { useAuth } from '../../../auth/AuthProvider';
import DateTimeInput from '../../../components/form/DateTimeInput';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';
import EmployeeSelector from '../employees/EmployeeSelector';
import AmountField from '../../../components/form/AmountField';
import FormDialog from '../../../components/common/FormDialog';

const t = dictionary.hr.employeeDeductions;
const errorsText = t.form.errors;

const toNumber = (value: unknown, originalValue: unknown) =>
  typeof originalValue === 'string' ? parseFloat(originalValue.replace(/,/g, '')) : value;

const schema = yup.object({
  id: yup.number().optional(),
  employee_id: yup.number().required(errorsText.employeeRequired),
  deduction_type_id: yup.number().required(errorsText.deductionTypeRequired),
  value: yup
    .number()
    .transform(toNumber)
    .typeError(errorsText.valueNumber)
    .required(errorsText.valueRequired)
    .min(0, errorsText.valueMin),
  effective_from: yup.string().required(errorsText.effectiveFromRequired),
  effective_to: yup.string().nullable().optional(),
});

type FormValues = yup.InferType<typeof schema>;

type Props = {
  onClose: () => void;
  onSaved: (message: string) => void;
  employeeDeduction?: EmployeeDeduction | null;
  employeeId?: number;
};

export default function EmployeeDeductionForm({
  onClose,
  onSaved,
  employeeDeduction = null,
  employeeId,
}: Props) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');
  const isEditing = !!employeeDeduction?.id;

  // ---- Deduction types (web: first 200) ----
  const deductionTypesQuery = useQuery({
    queryKey: ['humanResources', organizationId, 'deductionTypes', 'employeeDeductionForm'],
    queryFn: () => deductionTypesApi.list({ page: 1, limit: 200 }),
  });
  const deductionTypes = deductionTypesQuery.data?.data ?? [];

  const { control, handleSubmit, setError } = useForm({
    resolver: yupResolver(schema),
    defaultValues: {
      id: employeeDeduction?.id,
      // Web sets employee_id from the employeeId prop when the list is scoped to one employee.
      employee_id: employeeId ?? employeeDeduction?.employee_id,
      deduction_type_id: employeeDeduction?.deduction_type_id,
      value: employeeDeduction?.value ?? 0,
      effective_from: employeeDeduction?.effective_from || '',
      effective_to: employeeDeduction?.effective_to || '',
    } as unknown as FormValues,
  });

  // ---- Save (add / update) ----
  const mutation = useMutation({
    mutationFn: (values: EmployeeDeductionPayload) =>
      isEditing
        ? payrollEmployeeDeductionsApi.update({ ...values, id: employeeDeduction!.id })
        : payrollEmployeeDeductionsApi.create(values),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', organizationId, 'employeeDeductions'],
      });
      onSaved(isEditing ? t.messages.updated : t.messages.added);
      onClose();
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) =>
        setError(field as keyof FormValues, { message })
      );
      // Web shows a fixed message (not the server's) for add/update failures.
      setErrorMessage(isEditing ? t.messages.updateError : t.messages.addError);
    },
  });

  return (
    <FormDialog
      title={isEditing ? t.form.title.edit : t.form.title.add}
      cancelLabel={t.form.buttons.cancel}
      submitLabel={t.form.buttons.submit}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={() =>
        void handleSubmit((values) =>
          mutation.mutate(values as unknown as EmployeeDeductionPayload)
        )()
      }
    >
      {!employeeId ? (
        <Controller
          control={control}
          name="employee_id"
          render={({ field, fieldState }) => (
            <EmployeeSelector
              label={t.form.labels.employee}
              value={field.value}
              error={fieldState.error?.message}
              onChange={(employee) => field.onChange(employee?.id ?? null)}
            />
          )}
        />
      ) : null}

      {deductionTypesQuery.isFetching ? (
        <ActivityIndicator />
      ) : (
        <Controller
          control={control}
          name="deduction_type_id"
          render={({ field, fieldState }) => (
            <SelectInput
              label={t.form.labels.deductionType}
              options={deductionTypes.map((type) => ({
                value: String(type.id),
                label: type.name || '',
              }))}
              value={field.value ? String(field.value) : ''}
              error={fieldState.error?.message}
              onChange={(option) => field.onChange(Number(option.value))}
            />
          )}
        />
      )}

      <AmountField control={control} name="value" label={t.form.labels.value} />

      {/* Web uses a DateTimePicker and stores the ISO string. */}
      <Controller
        control={control}
        name="effective_from"
        render={({ field, fieldState }) => (
          <DateTimeInput
            label={t.form.labels.effectiveFrom}
            value={field.value || null}
            error={fieldState.error?.message}
            onChange={(value) => field.onChange(value ?? '')}
          />
        )}
      />
      <Controller
        control={control}
        name="effective_to"
        render={({ field, fieldState }) => (
          <DateTimeInput
            label={t.form.labels.effectiveTo}
            value={field.value || null}
            error={fieldState.error?.message}
            onChange={(value) => field.onChange(value ?? '')}
          />
        )}
      />
    </FormDialog>
  );
}
