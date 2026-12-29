// Port of live-repo assets/register/AssetRegisterItemAction.tsx: a row's menu, with web's
// conditions and gates:
// - Activate: a draft, with ASSETS_EDIT (the asset form in activate mode);
// - Edit: any other status, with ASSETS_EDIT;
// - Dispose: active or under maintenance, with ASSETS_DISPOSE (the disposal dialog);
// - Undo disposal: disposed, with ASSETS_DISPOSE, after a confirmation;
// - Delete: with ASSETS_DELETE, after a confirmation.
// No menu when none applies. Mobile keeps a confirmation open until its request has finished.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Icon, IconButton, Menu, Portal, Snackbar } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { assetRegisterApi } from '../../../api/modules/assets/register/services';
import type { AssetDetail } from '../../../api/modules/assets/types';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import AssetDisposalForm from './disposal/AssetDisposalForm';
import AssetForm from './form/AssetForm';
import { invalidateAssetRegister } from './shared/assetRegisterShared';

const t = dictionary.assets.register;
const labels = t.list.actionsTitle.labels;
const disposal = t.disposal.form;

type MenuAction = 'activate' | 'edit' | 'dispose' | 'undo' | 'delete';

type MenuItem = { action: MenuAction; icon: string; title: string; danger?: boolean };

export default function AssetRegisterItemActions({ asset }: { asset: AssetDetail }) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [disposeOpen, setDisposeOpen] = useState(false);
  const [confirming, setConfirming] = useState<'undo' | 'delete' | null>(null);
  const [notice, setNotice] = useState('');

  const canEdit = checkOrganizationPermission([PERMISSIONS.ASSETS_EDIT]);
  const canDispose = checkOrganizationPermission([PERMISSIONS.ASSETS_DISPOSE]);
  const canDelete = checkOrganizationPermission([PERMISSIONS.ASSETS_DELETE]);

  // ---------- Delete (web deleteAsset) ----------
  const deleteAsset = useMutation({
    mutationFn: () => assetRegisterApi.remove(asset.id),
    onSuccess: () => {
      invalidateAssetRegister(queryClient, organizationId);
      // Web shows its own text here, not the server's message.
      setNotice(t.form.messages.deleteSuccess);
    },
    onError: (error) => setNotice(getErrorMessage(error, t.mobile.somethingWentWrong)),
    onSettled: () => setConfirming(null),
  });

  // ---------- Undo disposal (web undoDisposal) ----------
  const undoDisposal = useMutation({
    mutationFn: async () => {
      // Web reads asset.disposal.id; a disposed asset without one would make it throw.
      const disposalId = asset.disposal?.id;
      if (!disposalId) throw new Error(t.mobile.disposalMissing);
      return assetRegisterApi.undoDisposal(disposalId);
    },
    onSuccess: () => {
      invalidateAssetRegister(queryClient, organizationId);
      setNotice(disposal.messages.undoSuccess);
    },
    onError: (error) => setNotice(getErrorMessage(error, t.mobile.somethingWentWrong)),
    onSettled: () => setConfirming(null),
  });

  // ---------- Menu (web menuItems; web draws the undo and delete icons in the error colour) ----------
  const items: MenuItem[] = [];
  if (asset.status === 'draft' && canEdit) {
    items.push({ action: 'activate', icon: 'play-outline', title: labels.activate });
  }
  if (asset.status !== 'draft' && canEdit) {
    items.push({ action: 'edit', icon: 'pencil-outline', title: labels.edit });
  }
  if ((asset.status === 'active' || asset.status === 'under_maintenance') && canDispose) {
    items.push({ action: 'dispose', icon: 'cart-remove', title: labels.dispose });
  }
  if (asset.status === 'disposed' && canDispose) {
    items.push({
      action: 'undo',
      icon: 'backup-restore',
      title: disposal.buttons.undo,
      danger: true,
    });
  }
  if (canDelete) {
    items.push({ action: 'delete', icon: 'delete-outline', title: labels.delete, danger: true });
  }

  if (items.length === 0) return null;

  const choose = (action: MenuAction) => {
    setMenuOpen(false);
    switch (action) {
      case 'activate':
      case 'edit':
        setFormOpen(true);
        break;
      case 'dispose':
        setDisposeOpen(true);
        break;
      case 'undo':
      case 'delete':
        setConfirming(action);
        break;
    }
  };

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
        {items.map((item) => (
          <Menu.Item
            key={item.action}
            leadingIcon={
              item.danger
                ? ({ size }) => <Icon source={item.icon} size={size} color={palette.error} />
                : item.icon
            }
            title={item.title}
            onPress={() => choose(item.action)}
          />
        ))}
      </Menu>

      {formOpen ? (
        <AssetForm
          asset={asset}
          mode={asset.status === 'draft' ? 'activate' : 'edit'}
          onClose={() => setFormOpen(false)}
          onSaved={setNotice}
        />
      ) : null}

      {disposeOpen ? (
        <AssetDisposalForm
          asset={asset}
          onClose={() => setDisposeOpen(false)}
          onSaved={setNotice}
        />
      ) : null}

      <ConfirmDialog
        visible={confirming === 'delete'}
        title={t.list.dialog.showDialog.title}
        message={t.list.dialog.showDialog.content}
        confirmLabel={labels.delete}
        confirming={deleteAsset.isPending}
        onCancel={() => setConfirming(null)}
        onConfirm={() => deleteAsset.mutate()}
      />
      <ConfirmDialog
        visible={confirming === 'undo'}
        title={disposal.buttons.undo}
        message={disposal.messages.undoConfirm}
        confirmLabel={disposal.buttons.undo}
        confirming={undoDisposal.isPending}
        onCancel={() => setConfirming(null)}
        onConfirm={() => undoDisposal.mutate()}
      />

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3000}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  button: { margin: 0, width: 44, height: 44 },
});
