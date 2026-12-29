import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet } from 'react-native';
import { HelperText, ProgressBar, Text, TextInput } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../../api/client';
import { allowanceTypesApi } from '../../../../../api/modules/humanResources/allowanceTypes/services';
import {
  employeeAllowancesApi,
  type EmployeeAllowance,
  type EmployeeAllowancePayload,
} from '../../../../../api/modules/humanResources/employeeAllowances/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import FormDialog from '../../../../../components/common/FormDialog';
import DateTimeInput from '../../../../../components/form/DateTimeInput';
import { SelectInput } from '../../../../../components/form/SelectField';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

const t = dictionary.hr.employeeAllowances;
const common = dictionary.hr.profileSectionsCommon;

const schema = yup.object({
  id: yup.number().optional(),
  employee_id: yup.number().optional(),
  allowance_type_id: yup
    .number()
    .transform((value, original) => (original === '' || original == null ? undefined : value))
    .required(t.form.validation.allowanceTypeRequired),
  amount: yup
    .number()
    .typeError(t.form.validation.amountNumber)
    .required(t.form.validation.amountRequired)
    .min(0, t.form.validation.amountMin),
  effective_from: yup.string().required(t.form.validation.effectiveFromRequired),
  effective_to: yup.string().nullable().optional(),
});

type FormValues = yup.InferType<typeof schema>;

// Web formatCommaSeparatedValue (allowance form variant): formats the stored number.
// WEB-QUIRK kept: the field stores Number(raw) on every keystroke, so a trailing "." is
// dropped while typing, exactly as on web.
const formatAmount = (value: string | number | null | undefined) => {
  if (value === null || value === undefined || value === '') return '';
  const numericValue = Number(String(value).replace(/,/g, ''));
  return Number.isNaN(numericValue) ? '' : numericValue.toLocaleString('en-US');
};

type Props = {
  employeeAllowance?: EmployeeAllowance | null;
  employeeId?: number;
  onDismiss: () => void;
  onSaved: (message: string) => void;
};

// Port of live-repo employees/profile/employeeAllowances/EmployeeAllowanceForm.tsx.
export default function EmployeeAllowanceForm({
  employeeAllowance = null,
  employeeId,
  onDismiss,
  onSaved,
}: Props) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');
  const isEditing = !!employeeAllowance?.id;

  // ---- Allowance type options (web: first 200) ----
  const typesQuery = useQuery({
    queryKey: ['humanResources', organizationId, 'allowanceTypes', 'options'],
    queryFn: () => allowanceTypesApi.list({ page: 1, limit: 200 }),
  });
  const typeOptions = (typesQuery.data?.data ?? []).map((type) => ({
    value: String(type.id),
    label: type.name || '',
  }));

  const { control, handleSubmit, setError } = useForm({
    resolver: yupResolver(schema),
    defaultValues: {
      id: employeeAllowance?.id,
      employee_id: employeeAllowance?.employee_id ?? employeeId,
      allowance_type_id: employeeAllowance?.allowance_type_id,
      amount: employeeAllowance?.amount ?? 0,
      effective_from: employeeAllowance?.effective_from || '',
      effective_to: employeeAllowance?.effective_to || '',
    } as FormValues,
  });

  // ---- Save (add / update) ----
  const mutation = useMutation({
    mutationFn: (values: EmployeeAllowancePayload) =>
      isEditing
        ? employeeAllowancesApi.update({ ...values, id: employeeAllowance!.id })
        : employeeAllowancesApi.create(values),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', organizationId, 'employeeAllowances'],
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
        void handleSubmit((values) => mutation.mutate(values as EmployeeAllowancePayload))()
      }
    >
      {typesQuery.isFetching ? (
        <ProgressBar indeterminate style={styles.progress} />
      ) : (
        <Controller
          control={control}
          name="allowance_type_id"
          render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
            <SelectInput
              label={t.form.labels.allowanceType}
              options={typeOptions}
              value={value == null ? '' : String(value)}
              error={error?.message}
              onBlur={onBlur}
              onChange={(option) => onChange(Number(option.value))}
            />
          )}
        />
      )}

      <Controller
        control={control}
        name="amount"
        render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
          <>
            <Text style={[styles.label, { color: palette.textSecondary }]}>
              {t.form.labels.amount}
            </Text>
            <TextInput
              mode="outlined"
              outlineStyle={styles.outline}
              outlineColor={palette.divider}
              style={{ backgroundColor: palette.paper }}
              keyboardType="decimal-pad"
              accessibilityLabel={t.form.labels.amount}
              value={formatAmount(value)}
              error={!!error}
              onBlur={onBlur}
              onChangeText={(text) => {
                const raw = text.replace(/,/g, '');
                onChange(raw === '' ? '' : Number(raw));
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
            // Web sends '' when the date is cleared.
            onChange={(next) => onChange(next ?? '')}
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
