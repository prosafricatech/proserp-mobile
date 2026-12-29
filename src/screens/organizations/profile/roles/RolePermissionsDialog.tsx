// Port of the RoleAccordion details in live-repo organizations/profile/roles/OrganizationRoles.tsx:
// a role's permissions grouped by module, with web's search, Select All and Save. Web expands
// the role's accordion in place; mobile opens the permissions in a FullScreenDialog.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Checkbox, List, Searchbar, Text } from 'react-native-paper';
import {
  organizationRolesApi,
  type OrganizationPermission,
  type OrganizationRole,
} from '../../../../api/modules/organizations/roles/services';
import { useAuth } from '../../../../auth/AuthProvider';
import type { Organization } from '../../../../auth/types';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { orgProfileKeys } from '../orgProfileQueries';
import { groupPermissionsByModule } from './permissionGroups';

const t = dictionary.organizationProfile.roles;
const tm = t.roleManagement;

type Props = {
  organization: Organization;
  role: OrganizationRole;
  permissionOptions: OrganizationPermission[];
  onDismiss: () => void;
  onSaved: (message: string) => void;
};

export default function RolePermissionsDialog({
  organization,
  role,
  permissionOptions,
  onDismiss,
  onSaved,
}: Props) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const queryClient = useQueryClient();

  // Web: the role's permissions that are among the options.
  const [checkedPermissions, setCheckedPermissions] = useState<number[]>(() =>
    role.permissions
      .filter((rolePermission) =>
        permissionOptions.some((permission) => permission.id === rolePermission.id)
      )
      .map((permission) => permission.id)
  );
  const [roleIsNotTouched, setRoleIsNotTouched] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedGroups, setExpandedGroups] = useState<string[]>([]);
  const [notice, setNotice] = useState('');

  // Web: role 1 (the organization's built-in admin role) is read only, with no search, Select
  // All, Delete or Save. The other roles' checkboxes need ROLES_UPDATE.
  const isEditableRole = role.id > 1;
  const canUpdate = checkOrganizationPermission(PERMISSIONS.ROLES_UPDATE);
  const checkboxesDisabled = role.id === 1 || (isEditableRole && !canUpdate);

  const filteredPermissions = permissionOptions.filter((permission) =>
    permission.name.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const groupedPermissions = groupPermissionsByModule(filteredPermissions);

  const allPermissionsChecked =
    filteredPermissions.length > 0 &&
    filteredPermissions.every((permission) => checkedPermissions.includes(permission.id));
  const somePermissionsChecked =
    filteredPermissions.some((permission) => checkedPermissions.includes(permission.id)) &&
    !allPermissionsChecked;

  // WEB-QUIRK: web's Select All has no ROLES_UPDATE check (only Save has); kept.
  const toggleAll = () => {
    setRoleIsNotTouched(false);
    if (!allPermissionsChecked) {
      setCheckedPermissions((prev) =>
        Array.from(new Set([...prev, ...filteredPermissions.map((p) => p.id)]))
      );
    } else {
      setCheckedPermissions((prev) =>
        prev.filter((id) => !filteredPermissions.some((p) => p.id === id))
      );
    }
  };

  const togglePermission = (permissionId: number) => {
    setRoleIsNotTouched(false);
    setCheckedPermissions((prev) =>
      prev.includes(permissionId)
        ? prev.filter((id) => id !== permissionId)
        : [...prev, permissionId]
    );
  };

  // Deviation: while a search is typed every group with matches is open, so the matches show
  // without opening each module (web keeps its accordions as they were).
  const isGroupExpanded = (key: string) => searchQuery !== '' || expandedGroups.includes(key);
  const toggleGroup = (key: string) =>
    setExpandedGroups((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key]
    );

  // ---------- save permissions ----------
  const saveRole = useMutation({
    mutationFn: () =>
      organizationRolesApi.savePermissions(organization.id, {
        role_id: role.id,
        permission_ids: checkedPermissions,
      }),
    onSuccess: () => {
      onSaved(tm.messages.updateSuccess);
      void queryClient.invalidateQueries({ queryKey: orgProfileKeys.roles(organization.id) });
      onDismiss();
    },
    onError: () => setNotice(tm.messages.updateError),
  });

  const save = () => {
    if (roleIsNotTouched) {
      setNotice(tm.messages.noChanges);
      return;
    }
    saveRole.mutate();
  };

  // ---------- search and Select All ----------
  const header = isEditableRole ? (
    <View style={[styles.header, { borderColor: palette.divider }]}>
      <Searchbar
        placeholder={tm.search}
        accessibilityLabel={tm.search}
        value={searchQuery}
        onChangeText={setSearchQuery}
        style={[styles.search, { backgroundColor: palette.paper }]}
        inputStyle={styles.searchInput}
      />
      <Checkbox.Item
        mode="android"
        position="leading"
        label={tm.selectAll}
        status={
          allPermissionsChecked ? 'checked' : somePermissionsChecked ? 'indeterminate' : 'unchecked'
        }
        onPress={toggleAll}
        disabled={filteredPermissions.length === 0}
        style={styles.selectAll}
      />
    </View>
  ) : null;

  // ---------- footer ----------
  const footer = (
    <>
      <Button onPress={onDismiss} disabled={saveRole.isPending}>
        {t.mobile.close}
      </Button>
      {isEditableRole && canUpdate ? (
        <Button
          mode="contained"
          disabled={roleIsNotTouched || saveRole.isPending}
          loading={saveRole.isPending}
          onPress={save}
        >
          {tm.buttons.save}
        </Button>
      ) : null}
    </>
  );

  return (
    <FullScreenDialog
      title={role.name}
      closeLabel={t.mobile.close}
      onDismiss={onDismiss}
      dismissable={!saveRole.isPending}
      header={header}
      footer={footer}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
    >
      <Text style={{ color: palette.textSecondary }}>
        {format(t.mobile.selectedCount, {
          selected: checkedPermissions.length,
          total: permissionOptions.length,
        })}
      </Text>

      {groupedPermissions.length === 0 ? (
        <Text style={[styles.empty, { color: palette.textSecondary }]}>{t.mobile.noMatches}</Text>
      ) : null}

      {/* ---------- permissions by module ---------- */}
      {groupedPermissions.map((group) => {
        const groupChecked = group.permissions.filter((permission) =>
          checkedPermissions.includes(permission.id)
        ).length;
        return (
          <View
            key={group.key}
            style={[styles.group, { backgroundColor: palette.paper, borderColor: palette.divider }]}
          >
            <List.Accordion
              title={group.displayName}
              description={format(t.mobile.selectedCount, {
                selected: groupChecked,
                total: group.permissions.length,
              })}
              expanded={isGroupExpanded(group.key)}
              onPress={() => toggleGroup(group.key)}
              style={{ backgroundColor: palette.paper }}
              titleStyle={{ color: palette.textPrimary }}
              descriptionStyle={{ color: palette.textSecondary }}
            >
              {group.permissions.map((permission) => {
                const checked = checkedPermissions.includes(permission.id);
                return (
                  <List.Item
                    key={permission.id}
                    title={permission.name}
                    titleNumberOfLines={2}
                    titleStyle={{ color: palette.textPrimary }}
                    onPress={() => togglePermission(permission.id)}
                    disabled={checkboxesDisabled}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked, disabled: checkboxesDisabled }}
                    style={styles.permission}
                    left={() => (
                      <View pointerEvents="none" style={styles.checkbox}>
                        <Checkbox.Android
                          status={checked ? 'checked' : 'unchecked'}
                          disabled={checkboxesDisabled}
                        />
                      </View>
                    )}
                  />
                );
              })}
            </List.Accordion>
          </View>
        );
      })}
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4, borderBottomWidth: 1 },
  search: { elevation: 0 },
  searchInput: { minHeight: 0 },
  selectAll: { paddingHorizontal: 0 },
  empty: { textAlign: 'center', paddingVertical: 24 },
  group: { borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  permission: { paddingVertical: 2, paddingLeft: 8 },
  checkbox: { justifyContent: 'center' },
});
