import { yupResolver } from '@hookform/resolvers/yup';
import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button } from 'react-native-paper';
import * as yup from 'yup';
import type { OnboardingLeaveAllocation } from '../../../../api/modules/humanResources/employees/services';
import { leaveTypesApi } from '../../../../api/modules/humanResources/leaveTypes/services';
import { useAuth } from '../../../../auth/AuthProvider';
import AmountField from '../../../../components/form/AmountField';
import { SelectInput } from '../../../../components/form/SelectField';
import { dictionary } from '../../../../i18n';

const t = dictionary.hr.employees.leaveAllocations;
const common = dictionary.hr.employees.common;

type FormValues = { id: number | null; leave_name: string; allocation_amount: string };

const schema = yup.object({
  id: yup.number().required(t.errors.leaveTypeRequired).typeError(t.errors.leaveTypeRequired),
  leave_name: yup.string(),
  allocation_amount: yup
    .number()
    .transform((value, original) => (original === '' ? undefined : value))
    .required(t.errors.amountRequired)
    .typeError(t.errors.amountRequired),
});

// Port of live-repo employees/LeaveAllocationsTab.tsx (employee onboarding optional data).
export default function LeaveAllocationsTab({
  onAdd,
}: {
  onAdd: (row: OnboardingLeaveAllocation) => void;
}) {
  const { authOrganization } = useAuth();

  const leaveTypesQuery = useQuery({
    queryKey: ['humanResources', authOrganization?.organization.id, 'leaveTypes', 'options'],
    queryFn: () => leaveTypesApi.list({ page: 1, limit: 200 }),
  });
  const leaveTypes = leaveTypesQuery.data?.data ?? [];

  const { control, handleSubmit, reset, setValue } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: { id: null, leave_name: '', allocation_amount: '0' },
  });

  const submit = (values: FormValues) => {
    onAdd(values as unknown as OnboardingLeaveAllocation);
    reset();
  };

  return (
    <View style={styles.wrap}>
      {leaveTypesQuery.isFetching ? (
        <ActivityIndicator style={styles.loading} />
      ) : (
        <Controller
          control={control}
          name="id"
          render={({ field, fieldState }) => (
            <SelectInput
              label={t.labels.leaveType}
              options={leaveTypes.map((type) => ({
                value: String(type.id),
                label: type.name || '',
              }))}
              value={field.value ? String(field.value) : ''}
              error={fieldState.error?.message}
              onChange={(option) => {
                const leave = leaveTypes.find((item) => String(item.id) === option.value);
                field.onChange(leave ? leave.id : null);
                if (leave) setValue('leave_name', leave.name);
              }}
            />
          )}
        />
      )}
      <AmountField control={control} name="allocation_amount" label={t.labels.allocationAmount} />
      <Button
        mode="contained"
        icon="plus"
        style={styles.add}
        onPress={() => void handleSubmit(submit)()}
      >
        {common.add}
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  loading: { marginVertical: 12 },
  add: { alignSelf: 'flex-start' },
});
