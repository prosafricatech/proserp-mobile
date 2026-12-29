import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import {
  designationsApi,
  type Designation,
  type DesignationPayload,
} from '../../../api/modules/humanResources/designations/services';
import { useAuth } from '../../../auth/AuthProvider';
import FormDialog from '../../../components/common/FormDialog';
import TextField from '../../../components/form/TextField';
import { dictionary } from '../../../i18n';

type Props = {
  designation?: Designation | null;
  onDismiss: () => void;
  onSaved: (message: string) => void;
};

type FormValues = {
  title: string;
  code: string;
  description: string;
};

const t = dictionary.hr.designations.form;
const schema = yup.object({
  title: yup.string().required(t.validation.titleRequired).max(255),
  code: yup.string().max(50).default(''),
  description: yup.string().max(500).default(''),
});

export default function DesignationForm({ designation, onDismiss, onSaved }: Props) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');
  const isEditing = !!designation?.id;

  // Edit opens with a fresh copy of the record, like web EditDesignation (showDesignation).
  const detailQuery = useQuery({
    queryKey: ['humanResources', organizationId, 'designations', designation?.id],
    queryFn: () => designationsApi.show(designation!.id),
    enabled: isEditing,
  });
  const record = detailQuery.data ?? designation;

  const { control, handleSubmit, setError } = useForm<FormValues>({
    resolver: yupResolver(schema),
    values: {
      title: record?.title ?? '',
      code: record?.code ?? '',
      description: record?.description ?? '',
    },
  });

  // ---- Save (add / update) ----
  const mutation = useMutation({
    mutationFn: (values: DesignationPayload) =>
      isEditing
        ? designationsApi.update({ ...values, id: designation!.id })
        : designationsApi.create(values),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', organizationId, 'designations'],
      });
      onSaved(isEditing ? t.messages.updateSuccess : t.messages.addSuccess);
      onDismiss();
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
      title={isEditing ? t.titles.edit.replace('{title}', designation!.title) : t.titles.add}
      cancelLabel={t.buttons.cancel}
      submitLabel={t.buttons.submit}
      submitting={mutation.isPending}
      loading={isEditing && detailQuery.isFetching}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onDismiss}
      onSubmit={() => void handleSubmit((values) => mutation.mutate(values))()}
    >
      <TextField
        control={control}
        name="title"
        label={t.labels.title}
        placeholder={t.placeholders.title}
      />
      <TextField
        control={control}
        name="code"
        label={t.labels.code}
        placeholder={t.placeholders.code}
      />
      <TextField
        control={control}
        name="description"
        label={t.labels.description}
        placeholder={t.placeholders.description}
        multiline
        numberOfLines={2}
      />
    </FormDialog>
  );
}
