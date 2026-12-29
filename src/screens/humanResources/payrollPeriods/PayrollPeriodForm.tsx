// Port of live-repo humanResources/payrollPeriods/PayrollPeriodForm.tsx.
import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import {
  payrollPeriodsApi,
  type PayrollPeriodPayload,
} from '../../../api/modules/humanResources/payrollPeriods/services';
import type { PayrollPeriod } from '../../../api/modules/humanResources/payrollPeriods/types';
import { useAuth } from '../../../auth/AuthProvider';
import { SelectInput } from '../../../components/form/SelectField';
import TextField from '../../../components/form/TextField';
import { dictionary } from '../../../i18n';
import FormDialog from '../../../components/common/FormDialog';
import { MONTH_KEYS, monthLabel, periodQueryKey } from './periodUtils';

const t = dictionary.hr.payrollPeriods;

type Props = {
  payrollPeriod?: PayrollPeriod | null;
  onClose: () => void;
  // Mobile: the form unmounts as it closes, so the parent shows the success snackbar
  // (web enqueueSnackbar).
  onNotice?: (message: string) => void;
};

type FormValues = {
  id?: number;
  year?: number;
  month?: number;
  remarks?: string | null;
};

export default function PayrollPeriodForm({ payrollPeriod = null, onClose, onNotice }: Props) {
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');
  const isEditing = !!payrollPeriod?.id;

  // ---- Year / month options (recording start year → current year, no future months) ----
  const currentYear = dayjs().year();
  const currentMonth = dayjs().month() + 1;
  const recordingStartDate = authOrganization?.organization?.recording_start_date;
  const recordingStartYear = dayjs(recordingStartDate).isValid()
    ? dayjs(recordingStartDate).year()
    : currentYear;

  const yearOptions = useMemo(() => {
    const years: number[] = [];
    for (let year = Math.min(recordingStartYear, currentYear); year <= currentYear; year++) {
      years.push(year);
    }
    return years.map((year) => ({ value: String(year), label: String(year) }));
  }, [recordingStartYear, currentYear]);

  const schema = useMemo(
    () =>
      yup.object({
        id: yup.number().optional(),
        year: yup
          .number()
          .typeError(t.form.errors.yearNumber)
          .required(t.form.errors.yearRequired)
          .min(
            recordingStartYear,
            t.form.errors.yearMin.replace('{year}', String(recordingStartYear))
          )
          .max(currentYear, t.form.errors.yearMax.replace('{year}', String(currentYear))),
        month: yup
          .number()
          .typeError(t.form.errors.monthNumber)
          .required(t.form.errors.monthRequired)
          .min(1, t.form.errors.monthRange)
          .max(12, t.form.errors.monthRange),
        remarks: yup
          .string()
          .nullable()
          .transform((value) => (value === '' ? null : value))
          .max(500, t.form.errors.remarksMax)
          .optional(),
      }),
    [recordingStartYear, currentYear]
  );

  const { control, handleSubmit, setError } = useForm<FormValues>({
    resolver: yupResolver(schema) as any,
    defaultValues: {
      id: payrollPeriod?.id,
      year: payrollPeriod?.year,
      month: payrollPeriod?.month,
      remarks: payrollPeriod?.remarks ?? null,
    },
  });

  const selectedYear = useWatch({ control, name: 'year' });
  const monthOptions = useMemo(
    () =>
      MONTH_KEYS.slice(1)
        .map((_, index) => index + 1)
        .filter((month) => selectedYear !== currentYear || month <= currentMonth)
        .map((month) => ({ value: String(month), label: monthLabel(month) })),
    [selectedYear, currentYear, currentMonth]
  );

  // ---- Save (add / update) ----
  const saveMutation = useMutation({
    mutationFn: (values: PayrollPeriodPayload) =>
      isEditing
        ? payrollPeriodsApi.update({ ...values, id: payrollPeriod!.id })
        : payrollPeriodsApi.create(values),
    onSuccess: () => {
      onNotice?.(isEditing ? t.form.messages.updated : t.form.messages.added);
      void queryClient.invalidateQueries({
        queryKey: periodQueryKey(authOrganization?.organization.id),
      });
      onClose();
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
      title={isEditing ? t.form.titleEdit : t.form.titleAdd}
      cancelLabel={t.common.cancel}
      submitLabel={t.common.submit}
      submitting={saveMutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={() =>
        void handleSubmit((values) => saveMutation.mutate(values as PayrollPeriodPayload))()
      }
    >
      <Controller
        control={control}
        name="year"
        render={({ field, fieldState }) => (
          <SelectInput
            label={t.common.year}
            options={yearOptions}
            value={field.value ? String(field.value) : ''}
            error={fieldState.error?.message}
            onBlur={field.onBlur}
            onChange={(option) => field.onChange(Number(option.value))}
          />
        )}
      />
      <Controller
        control={control}
        name="month"
        render={({ field, fieldState }) => (
          <SelectInput
            label={t.common.month}
            options={monthOptions}
            value={field.value ? String(field.value) : ''}
            error={fieldState.error?.message}
            onBlur={field.onBlur}
            onChange={(option) => field.onChange(Number(option.value))}
          />
        )}
      />
      <TextField
        control={control}
        name="remarks"
        label={t.common.remarks}
        multiline
        numberOfLines={2}
      />
    </FormDialog>
  );
}
