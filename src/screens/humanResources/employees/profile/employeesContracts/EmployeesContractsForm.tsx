import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { ActivityIndicator, Checkbox } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../../api/client';
import {
  employeesContractsApi,
  type EmployeeContractPayload,
} from '../../../../../api/modules/humanResources/employeesContracts/services';
import type { EmployeeContract } from '../../../../../api/modules/humanResources/employeesContracts/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import FormDialog from '../../../../../components/common/FormDialog';
import AmountField from '../../../../../components/form/AmountField';
import DateField from '../../../../../components/form/DateField';
import SelectField from '../../../../../components/form/SelectField';
import TextField from '../../../../../components/form/TextField';
import { dictionary } from '../../../../../i18n';

const t = dictionary.hr.employeesContracts;
const v = t.form.validation;
const labels = t.form.labels;
const common = dictionary.hr.profileSectionsCommon;

const PAY_BASIS_OPTIONS = [
  { label: t.payBasis.monthly, value: 'monthly' },
  { label: t.payBasis.daily, value: 'daily' },
  { label: t.payBasis.hourly, value: 'hourly' },
];

const CONTRACT_OPTIONS = [
  { label: t.contractTypes.permanent, value: 'permanent' },
  { label: t.contractTypes.fixed_term, value: 'fixed_term' },
  { label: t.contractTypes.specified, value: 'specified' },
  { label: t.contractTypes.probation, value: 'probation' },
];

// An empty amount field means "not entered" (web keeps undefined until the user types).
const emptyToUndefined = (value: unknown, originalValue: unknown) =>
  originalValue === '' ? undefined : value;

const schema = yup.object({
  employee_id: yup.number().required(v.employeeRequired),
  designation_id: yup.number().typeError(v.designationRequired).required(v.designationRequired),
  contract_type: yup.string().required(v.contractTypeRequired),
  start_date: yup.string().required(v.startDateRequired),
  end_date: yup
    .string()
    .nullable()
    .when('contract_type', {
      is: 'fixed_term',
      then: (s) =>
        s
          .required(v.endDateRequired)
          .test('is-after-start-date', v.endAfterStart, function (value) {
            const { start_date } = this.parent;
            if (!value || !start_date) return true;
            return value >= start_date;
          }),
      otherwise: (s) => s.notRequired(),
    }),
  probation_end_date: yup
    .string()
    .nullable()
    .notRequired()
    .transform((value) => (value === undefined ? null : value))
    .test('is-after-start-date', v.probationAfterStart, function (value) {
      const { start_date } = this.parent;
      if (!value || !start_date) return true;
      return value >= start_date; // string compare works for YYYY-MM-DD
    }),
  basic_salary: yup
    .number()
    .transform(emptyToUndefined)
    .required(v.basicSalaryRequired)
    .min(0, v.basicSalaryMin),
  pay_basis: yup.string().nullable(),
  standard_hours_per_day: yup.number().nullable().typeError(v.number),
  // Web maps an emptied field to null ("use the organization default").
  standard_hours_per_month: yup
    .number()
    .nullable()
    .transform((value, originalValue) => (originalValue === '' ? null : value))
    .typeError(v.number),
  overtime_multiplier: yup.number().nullable().typeError(v.number),
  holiday_work_multiplier: yup.number().nullable().typeError(v.number),
  is_paye_exempt: yup.boolean().nullable(),
  remarks: yup.string().max(1000, v.remarksMax),
});

type FormValues = yup.InferType<typeof schema>;

type Props = {
  contract?: EmployeeContract | null;
  // Pre-fills employee_id when opened from the Employee Profile (add only on web).
  employeeId?: number;
  onDismiss: () => void;
  onSaved: (message: string) => void;
};

const text = (value?: number | null) =>
  value === null || value === undefined ? '' : String(value);

// Port of live-repo employees/profile/employeesContracts/EmployeesContractsForm.tsx.
export default function EmployeesContractsForm({
  contract,
  employeeId,
  onDismiss,
  onSaved,
}: Props) {
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');
  const isEditing = !!contract?.id;

  // Web resets these to the contract's values (or defaults) whenever pay basis is monthly.
  const defaultHoursPerDay = text(contract?.standard_hours_per_day || 8);
  const defaultOvertimeMultiplier = text(contract?.overtime_multiplier || 1.5);
  const defaultHolidayMultiplier = text(contract?.holiday_work_multiplier || 2);

  // ---- Designations query (web DesignationsProvider) ----
  const designationsQuery = useQuery({
    queryKey: ['humanResources', authOrganization?.organization.id, 'designations', 'all'],
    queryFn: employeesContractsApi.allDesignations,
  });

  const designationOptions = useMemo(
    () =>
      (designationsQuery.data ?? []).map((designation) => ({
        value: String(designation.id),
        label: designation.title || ' ',
      })),
    [designationsQuery.data]
  );

  const { control, handleSubmit, setError, setValue } = useForm({
    resolver: yupResolver(schema),
    defaultValues: {
      employee_id: employeeId || contract?.employee_id || undefined,
      designation_id: contract?.designation_id ? String(contract.designation_id) : '',
      contract_type: contract?.contract_type || '',
      start_date: contract?.start_date || '',
      end_date: contract?.end_date || '',
      probation_end_date: contract?.probation_end_date || '',
      basic_salary: text(contract?.basic_salary || undefined),
      pay_basis: contract?.pay_basis || 'monthly',
      standard_hours_per_day: defaultHoursPerDay,
      standard_hours_per_month: text(contract?.standard_hours_per_month ?? null),
      overtime_multiplier: defaultOvertimeMultiplier,
      holiday_work_multiplier: defaultHolidayMultiplier,
      is_paye_exempt: contract?.is_paye_exempt ?? false,
      remarks: contract?.remarks || '',
    } as unknown as FormValues,
  });

  const payBasis = useWatch({ control, name: 'pay_basis' });
  const showMoreFields = payBasis !== 'monthly';
  const showMonthlyOvertimeField = payBasis === 'monthly';

  const salaryLabel =
    payBasis === 'daily'
      ? labels.dailyRate
      : payBasis === 'hourly'
        ? labels.hourlyRate
        : labels.basicSalary;

  // ---- Save mutation (add / update) ----
  const mutation = useMutation({
    mutationFn: (values: EmployeeContractPayload) =>
      isEditing
        ? employeesContractsApi.update({ ...values, id: contract!.id })
        : employeesContractsApi.create(values),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', authOrganization?.organization.id, 'employeesContracts'],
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
        void handleSubmit((values) => mutation.mutate(values as EmployeeContractPayload))()
      }
    >
      {designationsQuery.isFetching ? (
        <ActivityIndicator />
      ) : (
        <SelectField
          control={control}
          name="designation_id"
          label={labels.designation}
          options={designationOptions}
        />
      )}

      <SelectField
        control={control}
        name="contract_type"
        label={labels.contractType}
        options={CONTRACT_OPTIONS}
      />

      <AmountField control={control} name="basic_salary" label={salaryLabel} />

      <SelectField
        control={control}
        name="pay_basis"
        label={labels.payBasis}
        options={PAY_BASIS_OPTIONS}
        onSelect={(option) => {
          if (option.value !== 'monthly') return;
          setValue('standard_hours_per_day', defaultHoursPerDay as unknown as number);
          setValue('overtime_multiplier', defaultOvertimeMultiplier as unknown as number);
          setValue('holiday_work_multiplier', defaultHolidayMultiplier as unknown as number);
        }}
      />

      {showMonthlyOvertimeField ? (
        <TextField
          control={control}
          name="standard_hours_per_month"
          label={labels.standardHoursMonth}
          helper={t.form.helper.orgDefault}
          keyboardType="decimal-pad"
        />
      ) : null}

      <Controller
        control={control}
        name="is_paye_exempt"
        render={({ field: { value, onChange } }) => (
          <Checkbox.Item
            mode="android"
            position="leading"
            label={labels.payeExempt}
            accessibilityLabel={`${labels.payeExempt}: ${dictionary.tooltips.forAStatutoryExemptionAlreadyApproved}`}
            status={value ? 'checked' : 'unchecked'}
            onPress={() => onChange(!value)}
          />
        )}
      />

      {showMoreFields ? (
        <>
          <AmountField
            control={control}
            name="standard_hours_per_day"
            label={labels.standardHoursDay}
          />
          <AmountField
            control={control}
            name="overtime_multiplier"
            label={labels.overtimeMultiplier}
          />
          <AmountField
            control={control}
            name="holiday_work_multiplier"
            label={labels.holidayWorkMultiplier}
          />
        </>
      ) : null}

      <DateField control={control} name="start_date" label={labels.startDate} />
      <DateField control={control} name="end_date" label={labels.endDate} />
      <DateField control={control} name="probation_end_date" label={labels.probationEndDate} />

      <TextField
        control={control}
        name="remarks"
        label={labels.remarks}
        multiline
        numberOfLines={2}
      />
    </FormDialog>
  );
}
