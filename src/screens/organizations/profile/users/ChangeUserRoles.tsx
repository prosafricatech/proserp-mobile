// Port of live-repo organizations/profile/users/ChangeUserRoles.tsx: tick the organization's
// roles for one user and save them. Save stays off until a role is ticked or unticked.
// Web's own USERS_MANAGE check (UnauthorizedAccess) never shows: the menu item that opens it
// already needs USERS_MANAGE.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Checkbox, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import { organizationRolesApi } from '../../../../api/modules/organizations/roles/services';
import {
  organizationUsersApi,
  type OrganizationProfileUser,
} from '../../../../api/modules/organizations/users/services';
import type { Organization } from '../../../../auth/types';
import FormDialog from '../../../../components/common/FormDialog';
import { dictionary, format } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { isUnavailableOffline } from '../../../bioProduction/shared/bioReferenceQueries';
import { orgProfileKeys } from '../orgProfileQueries';

const t = dictionary.organizationProfile.users.changeRoles.dialog;

type RoleId = number | string;

const hasRole = (ids: RoleId[], id: RoleId) => ids.some((x) => String(x) === String(id));

export default function ChangeUserRoles({
  user,
  organization,
  onDismiss,
  onSaved,
}: {
  user: OrganizationProfileUser;
  organization: Organization;
  onDismiss: () => void;
  onSaved: (message: string) => void;
}) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const [touched, setTouched] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [selectedRoles, setSelectedRoles] = useState<RoleId[]>(
    () => user.organization_roles?.map((role) => role.id) ?? []
  );

  // ---------- the organization's roles ----------
  const roles = useQuery({
    queryKey: orgProfileKeys.roles(organization.id),
    queryFn: () => organizationRolesApi.list(organization.id),
  });

  // ---------- save ----------
  const save = useMutation({
    mutationFn: () => organizationUsersApi.saveRoles(organization.id, user.id, selectedRoles),
    onSuccess: () => {
      onSaved(t.messages.success);
      void queryClient.invalidateQueries({ queryKey: orgProfileKeys.users.list(organization.id) });
      onDismiss();
    },
    onError: () => setErrorMessage(t.messages.error),
  });

  const toggle = (id: RoleId) => {
    setTouched(true);
    setSelectedRoles((current) =>
      hasRole(current, id) ? current.filter((x) => String(x) !== String(id)) : [...current, id]
    );
  };

  const offline = isUnavailableOffline(roles);

  return (
    <FormDialog
      title={format(t.title, { userName: user.name })}
      cancelLabel={t.cancelButton}
      submitLabel={t.saveButton}
      submitting={save.isPending}
      submitDisabled={!touched || !roles.data}
      loading={roles.isPending && !offline}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onDismiss}
      onSubmit={() => {
        // Web: an untouched form throws "No changes made to roles" (Save is off then anyway).
        if (!touched) {
          setErrorMessage(t.validation.noChanges);
          return;
        }
        save.mutate();
      }}
    >
      {offline ? (
        <Text style={{ color: palette.textSecondary }}>
          {dictionary.offline.notAvailableOffline}
        </Text>
      ) : roles.isError ? (
        // Deviation: web keeps its progress bar when the roles fail to load; mobile says why.
        <Text style={{ color: palette.error }}>{getErrorMessage(roles.error)}</Text>
      ) : (
        <View>
          {(roles.data ?? []).map((role) => (
            <Checkbox.Item
              key={String(role.id)}
              label={role.name}
              position="leading"
              mode="android"
              status={hasRole(selectedRoles, role.id) ? 'checked' : 'unchecked'}
              onPress={() => toggle(role.id)}
              labelStyle={styles.label}
              style={styles.item}
            />
          ))}
        </View>
      )}
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  item: { paddingHorizontal: 0 },
  label: { textAlign: 'left' },
});
