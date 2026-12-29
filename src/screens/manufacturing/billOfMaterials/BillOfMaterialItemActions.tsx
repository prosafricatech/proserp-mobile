// Port of live-repo production/boms/BillOfMaterialItemAction.jsx: a BOM row's View (its
// document), Edit (the form, with the BOM loaded first) and Delete (after a confirmation). Web
// checks no permission for any of them, so neither does mobile: the server decides.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { IconButton, Menu, Portal, Snackbar } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { billOfMaterialsApi } from '../../../api/modules/manufacturing/billOfMaterials/services';
import type { BillOfMaterial } from '../../../api/modules/manufacturing/types';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { mfgKeys } from '../manufacturingQueries';
import BillOfMaterialDocument from './BillOfMaterialDocument';
import BillOfMaterialForm from './form/BillOfMaterialForm';

const t = dictionary.manufacturing.boms;
const tips = dictionary.tooltips;

export default function BillOfMaterialItemActions({
  billOfMaterial,
}: {
  billOfMaterial: BillOfMaterial;
}) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState('');

  // ---------- Delete (web deleteBillOfMaterial) ----------
  const deleteBillOfMaterial = useMutation({
    mutationFn: () => billOfMaterialsApi.remove(billOfMaterial.id),
    onSuccess: (data) => {
      // Web ['billOfMaterials']. Mobile also refreshes the BOM's details and the batch form's
      // "Use BOM" options.
      void queryClient.invalidateQueries({
        queryKey: mfgKeys.billOfMaterials.list(organizationId),
      });
      void queryClient.invalidateQueries({
        queryKey: mfgKeys.billOfMaterials.options(organizationId),
      });
      void queryClient.invalidateQueries({
        queryKey: mfgKeys.billOfMaterials.detail(organizationId, billOfMaterial.id),
      });
      setNotice(data?.message || dictionary.masters.common.deleted);
    },
    // Web shows the server's message.
    onError: (error) => setNotice(getErrorMessage(error, t.actions.deleteFailed)),
  });

  const open = (show: (value: boolean) => void) => {
    setMenuOpen(false);
    show(true);
  };

  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            accessibilityLabel={tips.actions}
            onPress={() => setMenuOpen(true)}
            style={styles.button}
          />
        }
      >
        <Menu.Item leadingIcon="eye-outline" title={tips.view} onPress={() => open(setViewOpen)} />
        <Menu.Item
          leadingIcon="pencil-outline"
          title={tips.edit}
          onPress={() => open(setEditOpen)}
        />
        <Menu.Item
          leadingIcon="delete-outline"
          title={tips.delete}
          titleStyle={{ color: palette.error }}
          onPress={() => open(setConfirmDelete)}
        />
      </Menu>

      {viewOpen ? (
        <BillOfMaterialDocument
          billOfMaterial={billOfMaterial}
          onClose={() => setViewOpen(false)}
        />
      ) : null}

      {editOpen ? (
        <BillOfMaterialForm
          billOfMaterial={billOfMaterial}
          onClose={() => setEditOpen(false)}
          onSaved={setNotice}
        />
      ) : null}

      <ConfirmDialog
        visible={confirmDelete}
        title={t.actions.confirmDeleteTitle}
        message={t.actions.confirmDelete}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          // Web hides the confirmation before the request runs.
          setConfirmDelete(false);
          deleteBillOfMaterial.mutate();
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

const styles = StyleSheet.create({
  button: { margin: 0, width: 44, height: 44 },
});
