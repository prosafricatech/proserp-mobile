import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet } from 'react-native';
import { ProgressBar } from 'react-native-paper';
import * as yup from 'yup';
import { getFieldErrors } from '../../../../../api/client';
import {
  employeeEmployerContributionsApi,
  type EmployeeEmployerContribution,
  type EmployeeEmployerContributionPayload,
} from '../../../../../api/modules/humanResources/employeeEmployerContributions/services';
import { employerContributionTypesApi } from '../../../../../api/modules/humanResources/employerContributionTypes/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import FormDialog from '../../../../../components/common/FormDialog';
import AmountField from '../../../../../components/form/AmountField';
import DateTimeInput from '../../../../../components/form/DateTimeInput';
import { SelectInput } from '../../../../../components/form/SelectField';
import TextField from '../../../../../components/form/TextField';
import { dictionary } from '../../../../../i18n';

const t = dictionary.hr.employeeEmployerContributions;
const common = dictionary.hr.profileSectionsCommon;

const schema = yup.object({
  id: yup.number().optional(),
  employee_id: yup.number().required(t.form.validation.employeeRequired),
  employer_contribution_type_id: yup
    .number()
    .transform((value, original) => (original === '' || original == null ? undefined : value))
    .required(t.form.validation.contributionTypeRequired),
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
  employer_contribution_type_id?: number;
  member_no?: string | null;
  value?: string | number;
  effective_from: string;
  effective_to?: string | null;
};

type Props = {
  employeeEmployerContribution?: EmployeeEmployerContribution | null;
  employeeId?: number;
  onDismiss: () => void;
  onSaved: (message: string) => void;
};

// Port of live-repo employees/profile/employeeEmployerContributions/
// EmployeeEmployerContributionForm.tsx.
export default function EmployeeEmployerContributionForm({
  employeeEmployerContribution = null,
  employeeId,
  onDismiss,
  onSaved,
}: Props) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');
  const contribution = employeeEmployerContribution;
  const isEditing = !!contribution?.id;

  // ---- Contribution type options (web: first 200) ----
  const typesQuery = useQuery({
    queryKey: ['humanResources', organizationId, 'employerContributionTypes', 'options'],
    queryFn: () => employerContributionTypesApi.list({ page: 1, limit: 200 }),
  });
  const contributionTypes = typesQuery.data?.data ?? [];

  const { control, handleSubmit, setError, setValue } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    defaultValues: {
      id: contribution?.id,
      employee_id: contribution?.employee_id ?? employeeId,
      employer_contribution_type_id: contribution?.employer_contribution_type_id,
      member_no: contribution?.member_no || '',
      value: contribution?.value,
      effective_from: contribution?.effective_from || '',
      effective_to: contribution?.effective_to || '',
    },
  });

  // ---- Save (add / update) ----
  const mutation = useMutation({
    mutationFn: (values: EmployeeEmployerContributionPayload) =>
      isEditing
        ? employeeEmployerContributionsApi.update({ ...values, id: contribution!.id })
        : employeeEmployerContributionsApi.create(values),
    onSuccess: () => {
      onSaved(isEditing ? t.messages.updated : t.messages.added);
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', organizationId, 'employeeEmployerContributions'],
      });
      onDismiss();
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) =>
        setError(field as keyof FormValues, { message })
      );
      // WEB-QUIRK kept: web's onError reads the hook's stale `error` instead of the new one,
      // so the snackbar shows the generic message; server field errors still show per field.
      setErrorMessage(common.somethingWentWrong);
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
        void handleSubmit((values) =>
          mutation.mutate(values as unknown as EmployeeEmployerContributionPayload)
        )()
      }
    >
      {typesQuery.isFetching ? (
        <ProgressBar indeterminate style={styles.progress} />
      ) : (
        <Controller
          control={control}
          name="employer_contribution_type_id"
          render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
            <SelectInput
              label={t.form.labels.contributionType}
              options={contributionTypes.map((type) => ({
                value: String(type.id),
                label: type.name || '',
              }))}
              value={value == null ? '' : String(value)}
              error={error?.message}
              onBlur={onBlur}
              onChange={(option) => {
                onChange(Number(option.value));
                // Auto-fill the value with the selected type's default value.
                const selected = contributionTypes.find((type) => String(type.id) === option.value);
                if (selected) {
                  setValue('value', Number(selected.default_value ?? ''), {
                    shouldDirty: true,
                    shouldValidate: true,
                  });
                }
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

      <AmountField control={control} name="value" label={t.form.labels.value} />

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
  progress: { marginVertical: 12 },
});
