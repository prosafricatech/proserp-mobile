import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton, Menu } from 'react-native-paper';
import { storesApi } from '../../../api/modules/procurement/stores/services';
import type { Store } from '../../../api/modules/procurement/stores/types';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import Notice, { type NoticeState } from './shared/Notice';
import { storesKey } from './shared/storeKeys';
import StoreForm from './StoreForm';

const t = dictionary.procurement.stores;

// Port of live-repo procurement/stores/StoreItemAction.jsx: Edit and Delete for a store row.
// Web gates neither action, so mobile does not either.
export default function StoreItemActions({ store }: { store: Store }) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState<NoticeState>({ message: '' });

  const deleteStore = useMutation({
    mutationFn: () => storesApi.remove(store.id),
    onSuccess: () => {
      setNotice({ message: t.form.messages.deleteSuccess });
      void queryClient.invalidateQueries({
        queryKey: storesKey(authOrganization?.organization.id),
      });
    },
    onError: () => setNotice({ message: t.form.errors.messages.deleteResponse, isError: true }),
  });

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
          leadingIcon="delete-outline"
          title={t.list.actionsTitle.labels.delete}
          titleStyle={{ color: palette.error }}
          onPress={() => {
            setMenuOpen(false);
            setConfirmDelete(true);
          }}
        />
      </Menu>

      {editOpen ? (
        <StoreForm
          store={store}
          onClose={() => setEditOpen(false)}
          onSaved={(message) => setNotice({ message })}
        />
      ) : null}

      <ConfirmDialog
        visible={confirmDelete}
        title={t.list.dialog.showDialog.title}
        message={t.list.dialog.showDialog.content}
        confirmLabel={t.list.actionsTitle.labels.delete}
        confirming={deleteStore.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          // Web hides the confirm dialog before the request runs.
          setConfirmDelete(false);
          deleteStore.mutate();
        }}
      />
      <Notice
        message={notice.message}
        isError={notice.isError}
        onDismiss={() => setNotice({ message: '' })}
      />
    </>
  );
}
