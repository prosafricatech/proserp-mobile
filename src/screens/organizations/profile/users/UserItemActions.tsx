// Port of the actions menu in live-repo organizations/profile/users/UserListItem.tsx: Edit Roles
// and Detach User for USERS_MANAGE in the loaded organization (never detach yourself), and Leave
// Organization on your own row. Detach and Leave ask first.

import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Icon, IconButton, Menu, Portal, Snackbar } from 'react-native-paper';
import {
  organizationUsersApi,
  type OrganizationProfileUser,
} from '../../../../api/modules/organizations/users/services';
import { useAuth } from '../../../../auth/AuthProvider';
import type { Organization } from '../../../../auth/types';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import type { RootStackParamList } from '../../../../navigation/RootNavigator';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { orgProfileKeys } from '../orgProfileQueries';
import ChangeUserRoles from './ChangeUserRoles';

const t = dictionary.organizationProfile.users.listItem;

const sameId = (a?: string | number | null, b?: string | number | null) =>
  a !== null && a !== undefined && b !== null && b !== undefined && String(a) === String(b);

export default function UserItemActions({
  user,
  organization,
}: {
  user: OrganizationProfileUser;
  organization: Organization;
}) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { palette } = useAppTheme();
  const { authUser, authOrganization, checkOrganizationPermission } = useAuth();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [rolesOpen, setRolesOpen] = useState(false);
  const [confirm, setConfirm] = useState<'detach' | 'leave' | null>(null);
  const [notice, setNotice] = useState('');

  // ---------- gates (web) ----------
  const canManageUsers =
    sameId(authOrganization?.organization?.id, organization.id) &&
    checkOrganizationPermission(PERMISSIONS.USERS_MANAGE);
  const isAuthUser = sameId(authUser?.user?.id, user.id);
  const canEditRoles = canManageUsers;
  const canDetach = canManageUsers && !isAuthUser;
  const canLeave = isAuthUser;

  // ---------- detach ----------
  const detach = useMutation({
    mutationFn: () => organizationUsersApi.detach(organization.id, user.id),
    onSuccess: (data) => {
      // Web shows the server's message, or "User detached successfully".
      setNotice(data?.message || t.messages.detachSuccess);
      void queryClient.invalidateQueries({ queryKey: orgProfileKeys.users.list(organization.id) });
    },
    // Web reads error.response.message, which axios never sets, so the generic text shows.
    onError: () => setNotice(t.messages.detachError),
  });

  // ---------- leave ----------
  const leave = useMutation({
    mutationFn: () => organizationUsersApi.leave(organization.id, authUser?.user?.id ?? ''),
    onSuccess: () => {
      // Web shows its message and opens /organizations (no reload). This screen closes, so
      // the Organizations screen shows the message.
      navigation.popTo('Organizations', { notice: t.messages.leaveSuccess });
    },
    onError: () => setNotice(t.messages.leaveError),
  });

  // Deviation: web renders the menu button even with no items; mobile hides it.
  if (!canEditRoles && !canDetach && !canLeave) return null;

  const open = (action: 'editRoles' | 'detach' | 'leave') => {
    setMenuOpen(false);
    if (action === 'editRoles') setRolesOpen(true);
    else setConfirm(action);
  };

  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            accessibilityLabel={dictionary.tooltips.actions}
            disabled={detach.isPending || leave.isPending}
            onPress={() => setMenuOpen(true)}
          />
        }
      >
        {canEditRoles ? (
          <Menu.Item
            leadingIcon={({ size }) => (
              <Icon source="shield-account-outline" size={size} color={palette.primary} />
            )}
            title={t.actions.editRoles}
            onPress={() => open('editRoles')}
          />
        ) : null}
        {canDetach ? (
          <Menu.Item
            leadingIcon={({ size }) => (
              <Icon source="account-multiple-remove-outline" size={size} color={palette.error} />
            )}
            title={t.actions.detach}
            onPress={() => open('detach')}
          />
        ) : null}
        {canLeave ? (
          <Menu.Item
            leadingIcon={({ size }) => (
              <Icon source="account-remove-outline" size={size} color={palette.error} />
            )}
            title={t.actions.leave}
            onPress={() => open('leave')}
          />
        ) : null}
      </Menu>

      {rolesOpen ? (
        <ChangeUserRoles
          user={user}
          organization={organization}
          onDismiss={() => setRolesOpen(false)}
          onSaved={setNotice}
        />
      ) : null}

      <ConfirmDialog
        visible={confirm !== null}
        title={
          confirm === 'leave'
            ? format(t.actions.confirmLeaveTitle, { organizationName: organization.name ?? '' })
            : format(t.actions.confirmDetachTitle, { userName: user.name })
        }
        message={
          confirm === 'leave' ? t.actions.confirmLeaveContent : t.actions.confirmDetachContent
        }
        confirmLabel={confirm === 'leave' ? t.actions.leave : t.actions.detach}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          // Web closes the confirmation, then runs the request.
          const action = confirm;
          setConfirm(null);
          if (action === 'leave') leave.mutate();
          else if (action === 'detach') detach.mutate();
        }}
      />

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}
