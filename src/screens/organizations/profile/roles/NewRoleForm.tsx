// Port of live-repo organizations/profile/roles/NewRoleForm.tsx in its add mode, with the
// addRole mutation from OrganizationRoles.tsx: the Name and Description fields and the Add
// button above the roles. The edit mode lives in EditRoleDialog.tsx, which shares roleSchema.

import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React from 'react';
import { useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button } from 'react-native-paper';
import * as yup from 'yup';
import { getFieldErrors } from '../../../../api/client';
import { organizationRolesApi } from '../../../../api/modules/organizations/roles/services';
import type { Organization } from '../../../../auth/types';
import TextField from '../../../../components/form/TextField';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { orgProfileKeys } from '../orgProfileQueries';

const t = dictionary.organizationProfile.roles.newRoleForm;

// Web validationSchema (organization_id is always set: it comes from the profile).
export const roleSchema = yup.object({
  name: yup.string().required(t.validation.nameRequired),
  description: yup.string().optional(),
});

export type RoleFormValues = yup.InferType<typeof roleSchema>;

type Props = {
  organization: Organization;
  onNotice: (message: string) => void;
};

export default function NewRoleForm({ organization, onNotice }: Props) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();

  const { control, handleSubmit, setError, reset } = useForm<RoleFormValues>({
    resolver: yupResolver(roleSchema),
    defaultValues: { name: '', description: '' },
  });

  // ---------- add role ----------
  const addRole = useMutation({
    mutationFn: (values: RoleFormValues) =>
      organizationRolesApi.create({
        ...values,
        organization_id: organization.id,
        role_id: null,
      }),
    onSuccess: () => {
      onNotice(t.messages.success);
      void queryClient.invalidateQueries({ queryKey: orgProfileKeys.roles(organization.id) });
      reset({ name: '', description: '' });
    },
    onError: (error) => {
      const fieldErrors = Object.entries(getFieldErrors(error));
      if (fieldErrors.length > 0) {
        // Deviation: web sets the server's validation errors on a form that renders no
        // fields, so they never show; mobile shows them under the fields.
        fieldErrors.forEach(([field, message]) =>
          setError(field as keyof RoleFormValues, { message })
        );
        return;
      }
      onNotice(t.messages.error);
    },
  });

  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      <TextField control={control} name="name" label={t.labels.name} />
      <TextField control={control} name="description" label={t.labels.description} />
      <Button
        mode="contained"
        icon="plus"
        style={styles.button}
        loading={addRole.isPending}
        disabled={addRole.isPending}
        onPress={() => void handleSubmit((values) => addRole.mutate(values))()}
      >
        {t.buttons.add}
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 4 },
  button: { alignSelf: 'flex-end', marginTop: 8 },
});
