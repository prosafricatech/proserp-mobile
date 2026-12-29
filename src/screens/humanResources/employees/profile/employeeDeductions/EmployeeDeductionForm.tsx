import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet } from 'react-native';
import { HelperText, ProgressBar, Text, TextInput } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../../api/client';
import { deductionTypesApi } from '../../../../../api/modules/humanResources/deductionTypes/services';
import {
  employeeDeductionsApi,
  type EmployeeDeduction,
  type EmployeeDeductionPayload,
} from '../../../../../api/modules/humanResources/employeeDeductions/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import FormDialog from '../../../../../components/common/FormDialog';
import DateTimeInput from '../../../../../components/form/DateTimeInput';
import { SelectInput } from '../../../../../components/form/SelectField';
import TextField from '../../../../../components/form/TextField';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

const t = dictionary.hr.employeeDeductions;
const common = dictionary.hr.profileSectionsCommon;

const schema = yup.object({
  id: yup.number().optional(),
  employee_id: yup.number().optional(),
  deduction_type_id: yup
    .number()
    .transform((value, original) => (original === '' || original == null ? undefined : value))
    .required(t.form.validation.deductionTypeRequired),
  // WEB-QUIRK kept: web gives no custom message for the 50-character limit (yup default).
  member_no: yup.string().nullable().max(50),
  value: yup
    .number()
    .typeError(t.form.validation.valueNumber)
    .required(t.form.validation.valueRequired)
    .min(0, t.form.validation.valueMin),
  effective_from: yup.string().required(t.form.validation.effectiveFromRequired),
  effective_to: yup.string().nullable().optional(),
});

type FormValues = {
  id?: number;
  employee_id?: number;
  deduction_type_id?: number;
  member_no?: string | null;
  value: string; // kept as a string while typing, like web
  effective_from: string;
  effective_to?: string | null;
};

// Web formats the watched value with parseFloat(...).toLocaleString('en-US').
// WEB-QUIRK kept: a trailing "." is therefore not shown while typing.
const formatValue = (value?: string | number | null) => {
  if (value === null || value === undefined || value === '') return '';
  const num = parseFloat(String(value));
  return Number.isNaN(num) ? '' : num.toLocaleString('en-US');
};

type Props = {
  employeeDeduction?: EmployeeDeduction | null;
  employeeId?: number;
  onDismiss: () => void;
  onSaved: (message: string) => void;
};

// Port of live-repo employees/profile/employeeDeductions/EmployeeDeductionForm.tsx.
export default function EmployeeDeductionForm({
  employeeDeduction = null,
  employeeId,
  onDismiss,
  onSaved,
}: Props) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');
  const isEditing = !!employeeDeduction?.id;

  // ---- Deduction type options (web: first 200) ----
  const typesQuery = useQuery({
    queryKey: ['humanResources', organizationId, 'deductionTypes', 'options'],
    queryFn: () => deductionTypesApi.list({ page: 1, limit: 200 }),
  });
  const deductionTypes = typesQuery.data?.data ?? [];

  const { control, handleSubmit, setError, setValue } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    defaultValues: {
      id: employeeDeduction?.id,
      employee_id: employeeDeduction?.employee_id || employeeId,
      deduction_type_id: employeeDeduction?.deduction_type_id,
      member_no: employeeDeduction?.member_no || '',
      value: employeeDeduction?.value?.toString() || '',
      effective_from: employeeDeduction?.effective_from || '',
      effective_to: employeeDeduction?.effective_to || null,
    },
  });

  // ---- Save (add / update) ----
  const mutation = useMutation({
    mutationFn: (values: EmployeeDeductionPayload) =>
      values.id
        ? employeeDeductionsApi.update({ ...values, id: values.id })
        : employeeDeductionsApi.create(values),
    onSuccess: () => {
      onSaved(isEditing ? t.messages.updated : t.messages.added);
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', organizationId, 'employeeDeductions'],
      });
      onDismiss();
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) =>
        setError(field as keyof FormValues, { message })
      );
      setErrorMessage(
        getErrorMessage(error, isEditing ? t.messages.updateFailed : t.messages.addFailed)
      );
    },
  });

  const onSubmit = (values: FormValues) =>
    mutation.mutate({
      ...values,
      deduction_type_id: Number(values.deduction_type_id),
      value: typeof values.value === 'string' ? parseFloat(values.value) : values.value,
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
      onSubmit={() => void handleSubmit(onSubmit)()}
    >
      {typesQuery.isFetching ? (
        <ProgressBar indeterminate style={styles.progress} />
      ) : (
        <Controller
          control={control}
          name="deduction_type_id"
          render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
            <SelectInput
              label={t.form.labels.deductionType}
              options={deductionTypes.map((type) => ({
                value: String(type.id),
                label: type.name || '',
              }))}
              value={value == null ? '' : String(value)}
              error={error?.message}
              onBlur={onBlur}
              onChange={(option) => {
                onChange(Number(option.value));
                // Auto-fill the value with the selected type's default value.
                const selected = deductionTypes.find((type) => String(type.id) === option.value);
                setValue('value', selected ? String(selected.default_value) : '', {
                  shouldDirty: true,
                  shouldValidate: true,
                });
              }}
            />
          )}
        />
      )}

      <TextField
        control={control}
        name="member_no"
        label={t.form.labels.memberNo}
        placeholder={t.form.placeholders.memberNo}
      />

      <Controller
        control={control}
        name="value"
        render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
          <>
            <Text style={[styles.label, { color: palette.textSecondary }]}>
              {t.form.labels.value}
            </Text>
            <TextInput
              mode="outlined"
              outlineStyle={styles.outline}
              outlineColor={palette.divider}
              style={{ backgroundColor: palette.paper }}
              keyboardType="decimal-pad"
              accessibilityLabel={t.form.labels.value}
              value={formatValue(value)}
              error={!!error}
              onBlur={onBlur}
              onChangeText={(text) => {
                const raw = text.replace(/,/g, '');
                if (raw === '' || /^\d*\.?\d*$/.test(raw)) onChange(raw);
              }}
            />
            <HelperText type="error" visible={!!error}>
              {error?.message}
            </HelperText>
          </>
        )}
      />

      <Controller
        control={control}
        name="effective_from"
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <DateTimeInput
            label={t.form.labels.effectiveFrom}
            value={value || null}
            onChange={(next) => onChange(next ?? '')}
            error={error?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="effective_to"
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <DateTimeInput
            label={t.form.labels.effectiveTo}
            value={value || null}
            // Web sends null when the date is cleared.
            onChange={(next) => onChange(next ?? null)}
            clearLabel={dictionary.processApproval.clearDate}
            error={error?.message}
          />
        )}
      />
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
  progress: { marginVertical: 12 },
});
