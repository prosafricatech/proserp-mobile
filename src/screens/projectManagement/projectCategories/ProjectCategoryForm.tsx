// Port of live-repo projectManagement/projectCategories/ProjectCategoryFormDialog.tsx: create or
// edit a project category (name and description). Render it only while open.
import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { useForm, type Path } from 'react-hook-form';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import { projectCategoriesApi } from '../../../api/modules/projectManagement/projectCategories/services';
import type {
  ProjectCategory,
  ProjectCategoryPayload,
} from '../../../api/modules/projectManagement/types';
import { useAuth } from '../../../auth/AuthProvider';
import FormDialog from '../../../components/common/FormDialog';
import TextField from '../../../components/form/TextField';
import { dictionary, format } from '../../../i18n';
import { projectKeys } from '../projectQueries';

const t = dictionary.projectManagement.core.projectCategoryForm;

const schema = yup.object({
  name: yup.string().required(t.errors.nameRequired),
  description: yup.string().optional(),
});

type FormValues = {
  id?: number;
  name: string;
  description: string;
};

type Props = {
  category?: ProjectCategory | null;
  onClose: () => void;
  onNotice: (message: string) => void;
};

export default function ProjectCategoryForm({ category, onClose, onNotice }: Props) {
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');

  const { control, handleSubmit, setError } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    defaultValues: {
      id: category?.id || undefined,
      name: category ? category.name : '',
      description: category?.description || '',
    },
  });

  // ---------- save (web add / update) ----------
  const mutation = useMutation({
    mutationFn: (values: ProjectCategoryPayload) =>
      category?.id
        ? projectCategoriesApi.update({ ...values, id: category.id })
        : projectCategoriesApi.create(values),
    onSuccess: (data) => {
      onNotice(data?.message || t.messages.success);
      // Web invalidates ['projectCategories'], the list and the form's selector.
      void queryClient.invalidateQueries({
        queryKey: projectKeys.projectCategories.all(authOrganization?.organization.id),
      });
      onClose();
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) =>
        setError(field as Path<FormValues>, { message })
      );
      setErrorMessage(getErrorMessage(error));
    },
  });

  const onSubmit = handleSubmit((values) =>
    mutation.mutate({ ...values, ...(category?.id ? { id: category.id } : {}) })
  );

  return (
    <FormDialog
      title={!category?.id ? t.titles.new : format(t.titles.edit, { name: category.name })}
      cancelLabel={t.buttons.cancel}
      submitLabel={t.buttons.submit}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={() => void onSubmit()}
    >
      <TextField control={control} name="name" label={t.labels.categoryName} />
      <TextField
        control={control}
        name="description"
        label={t.labels.description}
        multiline
        numberOfLines={2}
      />
    </FormDialog>
  );
}
