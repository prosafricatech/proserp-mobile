// Port of live-repo bioProduction/BioItemActions.tsx as the unit group rows use it: the edit /
// delete menu (each item only with its permission, nothing without either), UnitGroupForm to
// edit, and the delete confirmation.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Icon, IconButton, Menu } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import type { BioUnitGroup } from '../../../api/modules/bioProduction/types';
import { unitGroupsApi } from '../../../api/modules/bioProduction/unitGroups/services';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { bioKeys } from '../bioQueries';
import { useBioAccess } from '../shared/useBioAccess';
import UnitGroupForm from './UnitGroupForm';

const text = dictionary.bioProduction.unitGroups;
const common = dictionary.bioProduction.common;
const masters = dictionary.masters.common;

type Props = { group: BioUnitGroup; onNotice: (message: string) => void };

export default function UnitGroupItemActions({ group, onNotice }: Props) {
  const { palette } = useAppTheme();
  const access = useBioAccess().master('unitGroups');
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  // ---- Delete ----
  const removal = useMutation({
    mutationFn: () => unitGroupsApi.remove(group.id),
    onSuccess: (data) => {
      // Web refreshes the list; mobile also the group pickers saved on the device.
      void queryClient.invalidateQueries({ queryKey: bioKeys.unitGroups.all(organizationId) });
      onNotice(data?.message || masters.deleted);
    },
    onError: (error) => onNotice(getErrorMessage(error, masters.failed)),
  });

  if (!access.edit && !access.delete) return null;

  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            style={styles.button}
            accessibilityLabel={common.actions}
            onPress={() => setMenuOpen(true)}
          />
        }
      >
        {access.edit ? (
          <Menu.Item
            leadingIcon="pencil-outline"
            title={common.edit}
            onPress={() => {
              setMenuOpen(false);
              setEditOpen(true);
            }}
          />
        ) : null}
        {access.delete ? (
          <Menu.Item
            leadingIcon={({ size }) => (
              <Icon source="delete-outline" size={size} color={palette.error} />
            )}
            title={common.delete}
            onPress={() => {
              setMenuOpen(false);
              setConfirmOpen(true);
            }}
          />
        ) : null}
      </Menu>

      {editOpen ? (
        <UnitGroupForm group={group} onClose={() => setEditOpen(false)} onSaved={onNotice} />
      ) : null}

      <ConfirmDialog
        visible={confirmOpen}
        title={common.confirmDeleteTitle}
        message={text.messages.deleteContent}
        confirmLabel={common.delete}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          removal.mutate();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  button: { margin: 0, width: 44, height: 44 },
});
