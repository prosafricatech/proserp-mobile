// Port of live-repo organizations/profile/roles/OrganizationRoles.tsx: the organization's roles
// and their permissions, with adding, editing and deleting roles. OrganizationProfile.tsx renders
// this default export as the Roles tab (it gates the tab with ROLES_ADD or ROLES_UPDATE); it
// stays mounted after the user leaves the tab.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Portal, Snackbar } from 'react-native-paper';
import {
  organizationRolesApi,
  type OrganizationRole,
} from '../../../../api/modules/organizations/roles/services';
import { useAuth } from '../../../../auth/AuthProvider';
import type { Organization } from '../../../../auth/types';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { EmptyState, ErrorState, Loading } from '../../../../components/common/ScreenState';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { isUnavailableOffline } from '../../../bioProduction/shared/bioReferenceQueries';
import { orgProfileKeys } from '../orgProfileQueries';
import EditRoleDialog from './EditRoleDialog';
import NewRoleForm from './NewRoleForm';
import RoleCard from './RoleCard';
import RolePermissionsDialog from './RolePermissionsDialog';

const tm = dictionary.organizationProfile.roles.roleManagement;

export type RolesTabProps = {
  // The profile's organization (web useOrganizationProfile().organization), loaded.
  organization: Organization;
};

export default function RolesTab({ organization }: RolesTabProps) {
  const { checkOrganizationPermission } = useAuth();
  const queryClient = useQueryClient();

  const [permissionsRoleId, setPermissionsRoleId] = useState<number | null>(null);
  const [editedRole, setEditedRole] = useState<OrganizationRole | null>(null);
  const [roleToDelete, setRoleToDelete] = useState<OrganizationRole | null>(null);
  const [notice, setNotice] = useState('');

  // ---------- queries ----------
  // Web ['organizationPermissionsOptions', id]: every permission a role can be given.
  const permissionsQuery = useQuery({
    queryKey: orgProfileKeys.permissionOptions(organization.id),
    queryFn: () => organizationRolesApi.permissionOptions(organization.id),
  });

  // Web ['organizationRoles', id].
  const rolesQuery = useQuery({
    queryKey: orgProfileKeys.roles(organization.id),
    queryFn: () => organizationRolesApi.list(organization.id),
  });

  // ---------- delete role ----------
  const deleteRole = useMutation({
    mutationFn: (role: OrganizationRole) => organizationRolesApi.remove(organization.id, role.id),
    onSuccess: () => {
      setNotice(tm.messages.deleteSuccess);
      void queryClient.invalidateQueries({ queryKey: orgProfileKeys.roles(organization.id) });
      // Mobile: the Users tab stays mounted and shows role names.
      void queryClient.invalidateQueries({
        queryKey: orgProfileKeys.users.list(organization.id),
      });
    },
    onError: () => setNotice(tm.messages.deleteError),
    // Deviation: web closes the confirmation before the request; mobile keeps it open (with a
    // spinner) until the delete finishes.
    onSettled: () => setRoleToDelete(null),
  });

  if (isUnavailableOffline(rolesQuery) || isUnavailableOffline(permissionsQuery)) {
    return <EmptyState message={dictionary.offline.notAvailableOffline} />;
  }

  // Web shows a skeleton until both lists load.
  if (rolesQuery.isPending || permissionsQuery.isPending) return <Loading />;

  if (rolesQuery.isError || permissionsQuery.isError) {
    return (
      <ErrorState
        error={rolesQuery.error ?? permissionsQuery.error}
        onRetry={() => {
          if (rolesQuery.isError) void rolesQuery.refetch();
          if (permissionsQuery.isError) void permissionsQuery.refetch();
        }}
      />
    );
  }

  const roles = rolesQuery.data;
  const permissionOptions = permissionsQuery.data;
  // Read the role from the latest data, so the dialog never edits a stale copy.
  const permissionsRole = roles.find((role) => role.id === permissionsRoleId) ?? null;

  return (
    <View style={styles.flex}>
      <FlatList
        data={roles}
        keyExtractor={(role) => String(role.id)}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={rolesQuery.isRefetching}
            onRefresh={() => {
              void rolesQuery.refetch();
              void permissionsQuery.refetch();
            }}
          />
        }
        // Web: the new role form, for ROLES_ADD.
        ListHeaderComponent={
          checkOrganizationPermission(PERMISSIONS.ROLES_ADD) ? (
            <NewRoleForm organization={organization} onNotice={setNotice} />
          ) : undefined
        }
        renderItem={({ item: role }) => (
          <RoleCard
            role={role}
            onOpenPermissions={() => setPermissionsRoleId(role.id)}
            onEdit={() => setEditedRole(role)}
            onDelete={() => setRoleToDelete(role)}
          />
        )}
      />

      {/* ---------- dialogs ---------- */}
      {permissionsRole ? (
        <RolePermissionsDialog
          key={permissionsRole.id}
          organization={organization}
          role={permissionsRole}
          permissionOptions={permissionOptions}
          onDismiss={() => setPermissionsRoleId(null)}
          onSaved={setNotice}
        />
      ) : null}

      {editedRole ? (
        <EditRoleDialog
          key={editedRole.id}
          organization={organization}
          role={editedRole}
          onDismiss={() => setEditedRole(null)}
          onSaved={setNotice}
        />
      ) : null}

      <ConfirmDialog
        visible={!!roleToDelete}
        title={format(tm.buttons.confirmDelete.title, { roleName: roleToDelete?.name ?? '' })}
        message={tm.buttons.confirmDelete.content}
        confirmLabel={tm.buttons.delete}
        confirming={deleteRole.isPending}
        onCancel={() => {
          if (!deleteRole.isPending) setRoleToDelete(null);
        }}
        onConfirm={() => {
          if (roleToDelete && !deleteRole.isPending) deleteRole.mutate(roleToDelete);
        }}
      />

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3000}>
          {notice}
        </Snackbar>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: 16, gap: 12, paddingBottom: 32 },
});
