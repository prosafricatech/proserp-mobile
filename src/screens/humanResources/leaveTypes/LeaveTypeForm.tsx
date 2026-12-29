import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { isAxiosError } from 'axios';
import React, { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Switch, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import {
  leaveTypesApi,
  type LeaveType,
  type LeaveTypeBulkCounts,
  type LeaveTypePayload,
} from '../../../api/modules/humanResources/leaveTypes/services';
import { useAuth } from '../../../auth/AuthProvider';
import FormDialog from '../../../components/common/FormDialog';
import DateTimeInput from '../../../components/form/DateTimeInput';
import { SelectInput } from '../../../components/form/SelectField';
import TextField from '../../../components/form/TextField';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import HrBulkConfirmDialog from '../HrBulkConfirmDialog';
import HrFieldLabel from '../HrFieldLabel';

type Props = {
  leaveType?: LeaveType | null;
  onDismiss: () => void;
  onSaved: (message: string) => void;
};

const t = dictionary.hr.leaveTypes.form;

// Web treats a blank number input as "not set".
const optionalNumber = () =>
  yup
    .number()
    .transform((value, originalValue) =>
      originalValue === '' || originalValue == null ? undefined : value
    );

const schema = yup.object({
  name: yup.string().required(t.validation.nameRequired).max(255, t.validation.nameMax),
  days_per_year: yup
    .number()
    .typeError(t.validation.daysRequired)
    .required(t.validation.daysRequired)
    .min(1, t.validation.daysMin),
  cycle_months: optionalNumber().min(1, t.validation.cycleMin).max(240, t.validation.cycleMax),
  carry_forward_months: optionalNumber()
    .min(0, t.validation.carryMin)
    .max(60, t.validation.carryMax)
    .nullable(),
  excludes_saturday: yup.boolean().default(false),
  excludes_sunday: yup.boolean().default(false),
  apply_to_employees: yup
    .mixed<'none' | 'all' | 'active_contracts'>()
    .oneOf(['none', 'all', 'active_contracts'])
    .default('none'),
  apply_to_gender: yup.mixed<'' | 'male' | 'female'>().oneOf(['', 'male', 'female']).default(''),
  apply_start_date: yup.string().default(''),
});
type FormValues = yup.InferType<typeof schema>;

type BulkConfirm = {
  payload: LeaveTypePayload;
  wouldUpdate: number;
  wouldCreate: number;
  wouldSkip: number;
};

const APPLY_OPTIONS = [
  { value: 'none', label: t.options.none },
  { value: 'all', label: t.options.allEmployees },
  { value: 'active_contracts', label: t.options.activeContracts },
];
const GENDER_OPTIONS = [
  { value: '', label: t.options.any },
  { value: 'female', label: t.options.female },
  { value: 'male', label: t.options.male },
];

export default function LeaveTypeForm({ leaveType, onDismiss, onSaved }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');
  const [bulkConfirm, setBulkConfirm] = useState<BulkConfirm | null>(null);
  const isEditing = !!leaveType?.id;

  // Edit opens with a fresh copy of the record, like web EditLeaveType (showLeaveType).
  const detailQuery = useQuery({
    queryKey: ['humanResources', organizationId, 'leaveTypes', leaveType?.id],
    queryFn: () => leaveTypesApi.show(leaveType!.id),
    enabled: isEditing,
  });
  const record = detailQuery.data ?? leaveType;

  const { control, handleSubmit, setError } = useForm({
    resolver: yupResolver(schema),
    // Numbers are edited as text; yup casts them back on submit.
    values: {
      name: record?.name ?? '',
      days_per_year: String(record?.days_per_year || 1),
      cycle_months: String(record?.cycle_months || 12),
      carry_forward_months:
        record?.carry_forward_months != null ? String(record.carry_forward_months) : '',
      excludes_saturday: record?.excludes_saturday ?? false,
      excludes_sunday: record?.excludes_sunday ?? false,
      apply_to_employees: 'none',
      apply_to_gender: '',
      apply_start_date: '',
    } as unknown as FormValues,
  });
  const applyScope = useWatch({ control, name: 'apply_to_employees' });

  // ---- Save (add / update), with the bulk-allocation confirmation round trip ----
  const mutation = useMutation({
    mutationFn: (payload: LeaveTypePayload) =>
      isEditing
        ? leaveTypesApi.update({ ...payload, id: leaveType!.id })
        : leaveTypesApi.create(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', organizationId, 'leaveTypes'],
      });
      onSaved(isEditing ? t.messages.updateSuccess : t.messages.addSuccess);
      onDismiss();
    },
    onError: (error, payload) => {
      const counts = isAxiosError(error)
        ? (error.response?.data as LeaveTypeBulkCounts | undefined)
        : undefined;
      if (counts?.would_update !== undefined || counts?.would_create !== undefined) {
        setBulkConfirm({
          payload,
          wouldUpdate: counts.would_update || 0,
          wouldCreate: counts.would_create || 0,
          wouldSkip: counts.would_skip || 0,
        });
        return;
      }
      Object.entries(getFieldErrors(error)).forEach(([field, message]) =>
        setError(field as keyof FormValues, { message })
      );
      setErrorMessage(getErrorMessage(error));
    },
  });

  const submit = (values: FormValues) =>
    mutation.mutate({
      ...values,
      carry_forward_months: values.carry_forward_months ?? undefined,
      apply_to_gender: values.apply_to_gender || undefined,
      apply_start_date: values.apply_start_date || undefined,
    });

  const confirmBulk = () => {
    if (bulkConfirm) mutation.mutate({ ...bulkConfirm.payload, force_update: true });
    setBulkConfirm(null);
  };

  const applyHint =
    applyScope !== 'none'
      ? t.hints.applyAll
      : isEditing
        ? t.hints.applyEditNone
        : t.hints.applyNewNone;

  const renderSwitch = (name: 'excludes_saturday' | 'excludes_sunday') => (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, onChange } }) => (
        <View style={styles.switchRow}>
          <Switch value={!!value} onValueChange={onChange} />
          <Text style={{ color: palette.textPrimary }}>
            {value ? t.options.excluded : t.options.counted}
          </Text>
        </View>
      )}
    />
  );

  return (
    <>
      <FormDialog
        title={isEditing ? t.titles.edit.replace('{name}', leaveType!.name) : t.titles.add}
        cancelLabel={t.buttons.cancel}
        submitLabel={t.buttons.submit}
        submitting={mutation.isPending}
        loading={isEditing && detailQuery.isFetching}
        errorMessage={errorMessage}
        onErrorDismiss={() => setErrorMessage('')}
        onDismiss={onDismiss}
        onSubmit={() => void handleSubmit(submit)()}
      >
        <TextField
          control={control}
          name="name"
          label={t.labels.name}
          placeholder={t.placeholders.name}
        />
        <TextField
          control={control}
          name="days_per_year"
          label={t.labels.daysPerYear}
          placeholder={t.placeholders.daysPerYear}
          keyboardType="number-pad"
        />

        <HrFieldLabel label={t.labels.cycleMonths} hint={t.hints.cycleMonths} />
        <TextField
          control={control}
          name="cycle_months"
          label=""
          placeholder={t.placeholders.cycleMonths}
          keyboardType="number-pad"
        />
        <HrFieldLabel label={t.labels.carryForwardMonths} hint={t.hints.carryForwardMonths} />
        <TextField
          control={control}
          name="carry_forward_months"
          label=""
          placeholder={t.placeholders.carryForwardMonths}
          keyboardType="number-pad"
        />

        <HrFieldLabel label={t.labels.excludesSaturday} hint={t.hints.excludesSaturday} />
        {renderSwitch('excludes_saturday')}
        <HrFieldLabel label={t.labels.excludesSunday} hint={t.hints.excludesSunday} />
        {renderSwitch('excludes_sunday')}

        <HrFieldLabel label={t.labels.applyToEmployees} hint={applyHint} />
        <Controller
          control={control}
          name="apply_to_employees"
          render={({ field: { value, onChange } }) => (
            <SelectInput
              label=""
              options={APPLY_OPTIONS}
              value={value || 'none'}
              onChange={(option) => onChange(option.value)}
            />
          )}
        />
        {applyScope !== 'none' ? (
          <>
            <HrFieldLabel label={t.labels.gender} hint={t.hints.gender} />
            <Controller
              control={control}
              name="apply_to_gender"
              render={({ field: { value, onChange } }) => (
                <SelectInput
                  label=""
                  options={GENDER_OPTIONS}
                  value={value || ''}
                  onChange={(option) => onChange(option.value)}
                />
              )}
            />
            <HrFieldLabel label={t.labels.startDate} hint={t.hints.startDate} />
            <Controller
              control={control}
              name="apply_start_date"
              render={({ field: { value, onChange } }) => (
                <DateTimeInput
                  label=""
                  withTime={false}
                  value={value ? dayjs(value).toISOString() : null}
                  clearLabel={dictionary.masters.common.clearFilters}
                  onChange={(next) => onChange(next ? dayjs(next).format('YYYY-MM-DD') : '')}
                />
              )}
            />
          </>
        ) : null}
      </FormDialog>

      <HrBulkConfirmDialog
        visible={!!bulkConfirm}
        title={t.titles.confirmBulk}
        intro={t.bulk.intro.replace('{days}', String(bulkConfirm?.payload.days_per_year || 0))}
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
          ...(bulkConfirm?.wouldSkip
            ? [
                {
                  label: t.bulk.willSkip,
                  value: t.bulk.employeesCount.replace('{count}', String(bulkConfirm.wouldSkip)),
                  note: t.bulk.skipNote,
                },
              ]
            : []),
        ]}
        warning={t.bulk.warning}
        cancelLabel={t.buttons.cancel}
        continueLabel={t.buttons.continue}
        onCancel={() => setBulkConfirm(null)}
        onConfirm={confirmBulk}
      />
    </>
  );
}

const styles = StyleSheet.create({
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
});
