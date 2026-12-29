import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Checkbox, HelperText } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../../api/client';
import {
  nextOfKinsApi,
  type NextOfKin,
  type NextOfKinPayload,
} from '../../../../../api/modules/humanResources/nextOfKins/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import FormDialog from '../../../../../components/common/FormDialog';
import TextField from '../../../../../components/form/TextField';
import { dictionary } from '../../../../../i18n';

const t = dictionary.hr.nextOfKins;
const v = t.form.validation;
const common = dictionary.hr.profileSectionsCommon;

const schema = yup.object({
  id: yup.number().optional(),
  employee_id: yup.number().required(v.employeeRequired),
  name: yup.string().required(v.nameRequired).max(200, v.nameMax),
  relationship: yup.string().required(v.relationshipRequired).max(50, v.relationshipMax),
  phone: yup.string().max(20, v.phoneMax),
  email: yup.string().email(v.emailInvalid).max(150, v.emailMax),
  address: yup.string().max(500, v.addressMax),
  is_primary: yup.boolean().required(),
});

type FormValues = yup.InferType<typeof schema>;

type Props = {
  nextOfKin?: NextOfKin | null;
  // Pre-fills employee_id when opened from the Employee Profile (add only on web).
  employeeId?: number;
  onDismiss: () => void;
  onSaved: (message: string) => void;
};

// Port of live-repo employees/profile/nextOfKins/NextOfKinForm.tsx.
export default function NextOfKinForm({ nextOfKin, employeeId, onDismiss, onSaved }: Props) {
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');
  const isEditing = !!nextOfKin?.id;

  const { control, handleSubmit, setError } = useForm({
    resolver: yupResolver(schema),
    defaultValues: {
      id: nextOfKin?.id,
      employee_id: employeeId || nextOfKin?.employee_id,
      name: nextOfKin?.name || '',
      relationship: nextOfKin?.relationship || '',
      phone: nextOfKin?.phone || '',
      email: nextOfKin?.email || '',
      address: nextOfKin?.address || '',
      is_primary: nextOfKin?.is_primary || false,
    } as FormValues,
  });

  // ---- Save mutation (add / update) ----
  const mutation = useMutation({
    mutationFn: (values: NextOfKinPayload) =>
      isEditing
        ? nextOfKinsApi.update({ ...values, id: nextOfKin!.id })
        : nextOfKinsApi.create(values),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', authOrganization?.organization.id, 'employeeNextOfKins'],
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
      onSubmit={() => void handleSubmit((values) => mutation.mutate(values as NextOfKinPayload))()}
    >
      <TextField control={control} name="name" label={t.form.labels.name} />
      <TextField control={control} name="relationship" label={t.form.labels.relationship} />
      <TextField
        control={control}
        name="phone"
        label={t.form.labels.phone}
        keyboardType="phone-pad"
      />
      <TextField
        control={control}
        name="email"
        label={t.form.labels.email}
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <TextField
        control={control}
        name="address"
        label={t.form.labels.address}
        multiline
        numberOfLines={2}
      />
      <Controller
        control={control}
        name="is_primary"
        render={({ field: { value, onChange } }) => (
          <Checkbox.Item
            mode="android"
            position="leading"
            label={t.form.labels.setPrimary}
            status={value ? 'checked' : 'unchecked'}
            onPress={() => onChange(!value)}
          />
        )}
      />
      {/* employee_id has no field on web; surface its validation message if it ever fails. */}
      <Controller
        control={control}
        name="employee_id"
        render={({ fieldState: { error } }) => (
          <HelperText type="error" visible={!!error}>
            {error?.message}
          </HelperText>
        )}
      />
    </FormDialog>
  );
}
