// Port of live-repo organizations/profile/roles/NewRoleForm.tsx in its edit mode, with the
// updateRoleFn mutation from OrganizationRoles.tsx: a role's name and description. Web swaps
// the role's accordion title for the form; mobile opens it in a FormDialog.

import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { getFieldErrors } from '../../../../api/client';
import {
  organizationRolesApi,
  type OrganizationRole,
} from '../../../../api/modules/organizations/roles/services';
import type { Organization } from '../../../../auth/types';
import FormDialog from '../../../../components/common/FormDialog';
import TextField from '../../../../components/form/TextField';
import { dictionary } from '../../../../i18n';
import { orgProfileKeys } from '../orgProfileQueries';
import { roleSchema, type RoleFormValues } from './NewRoleForm';

const t = dictionary.organizationProfile.roles;

type Props = {
  organization: Organization;
  role: OrganizationRole;
  onDismiss: () => void;
  onSaved: (message: string) => void;
};

export default function EditRoleDialog({ organization, role, onDismiss, onSaved }: Props) {
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');

  const { control, handleSubmit, setError } = useForm<RoleFormValues>({
    resolver: yupResolver(roleSchema),
    defaultValues: { name: role.name, description: role.description ?? '' },
  });

  // ---------- update role ----------
  const updateRole = useMutation({
    mutationFn: (values: RoleFormValues) =>
      organizationRolesApi.update({
        ...values,
        organization_id: organization.id,
        role_id: role.id,
      }),
    onSuccess: () => {
      // Web hardcodes 'Role Update success'.
      onSaved(t.updateRoleMessages.success);
      void queryClient.invalidateQueries({ queryKey: orgProfileKeys.roles(organization.id) });
      // Mobile: the Users tab stays mounted and shows role names.
      void queryClient.invalidateQueries({
        queryKey: orgProfileKeys.users.list(organization.id),
      });
      onDismiss();
    },
    onError: (error) => {
      // Deviation: web only shows its error message; mobile also shows the server's
      // validation errors under the fields.
      Object.entries(getFieldErrors(error)).forEach(([field, message]) =>
        setError(field as keyof RoleFormValues, { message })
      );
      // Web hardcodes 'error updating role'.
      setErrorMessage(t.updateRoleMessages.error);
    },
  });

  return (
    <FormDialog
      title={t.newRoleForm.buttons.edit}
      cancelLabel={t.newRoleForm.buttons.cancel}
      submitLabel={t.newRoleForm.buttons.update}
      submitting={updateRole.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onDismiss}
      onSubmit={() => void handleSubmit((values) => updateRole.mutate(values))()}
    >
      <TextField control={control} name="name" label={t.newRoleForm.labels.name} />
      <TextField control={control} name="description" label={t.newRoleForm.labels.description} />
    </FormDialog>
  );
}
