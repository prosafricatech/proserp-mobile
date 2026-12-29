// Port of live-repo assets/glMappings/AssetGlMappingItemAction.tsx: a mapping's Edit (the form,
// filled from the row) and Delete (after web's confirmation), shown with ASSETS_SETUP only. The
// screen shows the notices, so a deleted row's notice outlives the row.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Icon, IconButton, Menu } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  assetGlMappingsApi,
  type AssetGlMapping,
} from '../../../api/modules/assets/glMappings/services';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { assetKeys } from '../assetQueries';
import AssetGlMappingForm from './AssetGlMappingForm';

const t = dictionary.assets.glMappings;

type Props = {
  mapping: AssetGlMapping;
  onNotice: (message: string) => void;
};

export default function AssetGlMappingItemActions({ mapping, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // ---------- Delete (web deleteMapping) ----------
  const deleteMapping = useMutation({
    mutationFn: () => assetGlMappingsApi.remove(mapping.id),
    onSuccess: () => {
      // Web shows its own text here, not the server's message.
      onNotice(t.form.messages.deleteSuccess);
      // Web ['assetGlMappings'].
      void queryClient.invalidateQueries({ queryKey: assetKeys.glMappings.list(organizationId) });
    },
    onError: (error) => onNotice(getErrorMessage(error, t.mobile.deleteFailed)),
  });

  if (!checkOrganizationPermission([PERMISSIONS.ASSETS_SETUP])) return null;

  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            accessibilityLabel={t.list.labels.actions}
            onPress={() => setMenuOpen(true)}
            style={styles.button}
          />
        }
      >
        <Menu.Item
          leadingIcon="pencil-outline"
          title={t.list.actionsTitle.labels.edit}
          onPress={() => {
            setMenuOpen(false);
            setEditOpen(true);
          }}
        />
        <Menu.Item
          // Web paints only the delete icon in the error colour.
          leadingIcon={({ size }) => (
            <Icon source="delete-outline" size={size} color={palette.error} />
          )}
          title={t.list.actionsTitle.labels.delete}
          onPress={() => {
            setMenuOpen(false);
            setConfirmDelete(true);
          }}
        />
      </Menu>

      {editOpen ? (
        <AssetGlMappingForm
          mapping={mapping}
          onClose={() => setEditOpen(false)}
          onSaved={onNotice}
        />
      ) : null}

      <ConfirmDialog
        visible={confirmDelete}
        title={t.list.dialog.showDialog.title}
        message={t.list.dialog.showDialog.content}
        confirmLabel={t.list.actionsTitle.labels.delete}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          // Web hides the confirmation before the request runs.
          setConfirmDelete(false);
          deleteMapping.mutate();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  // 44pt touch target.
  button: { margin: 0, width: 44, height: 44 },
});
