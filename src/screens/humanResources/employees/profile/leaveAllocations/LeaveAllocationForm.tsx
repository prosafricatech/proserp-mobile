import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';
import { ActivityIndicator, HelperText } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../../api/client';
import {
  leaveAllocationsApi,
  type LeaveAllocation,
  type LeaveAllocationPayload,
} from '../../../../../api/modules/humanResources/leaveAllocations/services';
import { leaveTypesApi } from '../../../../../api/modules/humanResources/leaveTypes/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import FormDialog from '../../../../../components/common/FormDialog';
import DateTimeInput from '../../../../../components/form/DateTimeInput';
import SelectField from '../../../../../components/form/SelectField';
import TextField from '../../../../../components/form/TextField';
import { dictionary } from '../../../../../i18n';

const t = dictionary.hr.leaveAllocations;
const v = t.form.validation;
const common = dictionary.hr.profileSectionsCommon;

const schema = yup.object({
  id: yup.number().optional(),
  employee_id: yup.number().optional(),
  leave_type_id: yup.number().typeError(v.leaveTypeRequired).required(v.leaveTypeRequired),
  start_date: yup.string().required(v.startDateRequired),
  allocated_days: yup
    .number()
    .typeError(v.allocatedDaysNumber)
    .required(v.allocatedDaysRequired)
    .min(0.5, v.allocatedDaysMin),
});

type FormValues = yup.InferType<typeof schema>;

type Props = {
  leaveAllocation?: LeaveAllocation | null;
  // Pre-fills employee_id when opened from the Employee Profile (add only on web).
  employeeId?: number;
  onDismiss: () => void;
  onSaved: (message: string) => void;
};

// Port of live-repo employees/profile/leaveAllocations/LeaveAllocationForm.tsx.
export default function LeaveAllocationForm({
  leaveAllocation,
  employeeId,
  onDismiss,
  onSaved,
}: Props) {
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');
  const isEditing = !!leaveAllocation?.id;

  // ---- Leave types query (web: first 200 leave types) ----
  const leaveTypesQuery = useQuery({
    queryKey: ['humanResources', authOrganization?.organization.id, 'leaveTypes', 'allocationForm'],
    queryFn: () => leaveTypesApi.list({ page: 1, limit: 200 }),
  });

  const leaveTypeOptions = useMemo(
    () =>
      (leaveTypesQuery.data?.data ?? []).map((type) => ({
        value: String(type.id),
        label: type.name || '',
      })),
    [leaveTypesQuery.data]
  );

  const { control, handleSubmit, setError } = useForm({
    resolver: yupResolver(schema),
    defaultValues: {
      id: leaveAllocation?.id,
      employee_id: employeeId || leaveAllocation?.employee_id,
      leave_type_id: leaveAllocation?.leave_type_id ? String(leaveAllocation.leave_type_id) : '',
      start_date: leaveAllocation?.start_date ?? dayjs().format('YYYY-MM-DD'),
      allocated_days: String(leaveAllocation?.allocated_days ?? 1),
    } as unknown as FormValues,
  });

  // ---- Save mutation (add / update) ----
  const mutation = useMutation({
    mutationFn: (values: LeaveAllocationPayload) =>
      isEditing
        ? leaveAllocationsApi.update({ ...values, id: leaveAllocation!.id })
        : leaveAllocationsApi.create(values),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', authOrganization?.organization.id, 'leaveAllocations'],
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
        void handleSubmit((values) => mutation.mutate(values as LeaveAllocationPayload))()
      }
    >
      {leaveTypesQuery.isFetching ? (
        <ActivityIndicator />
      ) : (
        <SelectField
          control={control}
          name="leave_type_id"
          label={t.form.labels.leaveType}
          options={leaveTypeOptions}
        />
      )}

      {/* The cycle start cannot be changed once the allocation exists (web disables the picker). */}
      <Controller
        control={control}
        name="start_date"
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <>
            <View
              pointerEvents={isEditing ? 'none' : 'auto'}
              style={isEditing ? { opacity: 0.6 } : undefined}
              accessibilityState={{ disabled: isEditing }}
            >
              <DateTimeInput
                label={t.form.labels.startDate}
                withTime={false}
                value={value || null}
                error={error?.message}
                onChange={(next) => onChange(next ? dayjs(next).format('YYYY-MM-DD') : '')}
              />
            </View>
            {!error ? (
              <HelperText type="info" visible>
                {isEditing ? t.form.helper.cannotChange : t.form.helper.startDate}
              </HelperText>
            ) : null}
          </>
        )}
      />

      <TextField
        control={control}
        name="allocated_days"
        label={t.form.labels.allocatedDays}
        keyboardType="decimal-pad"
      />
    </FormDialog>
  );
}
