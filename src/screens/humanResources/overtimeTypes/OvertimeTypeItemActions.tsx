import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton, Menu, Snackbar } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  overtimeTypesApi,
  type OvertimeType,
} from '../../../api/modules/humanResources/overtimeTypes/services';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { dictionary } from '../../../i18n';
import OvertimeTypeForm from './OvertimeTypeForm';

type Props = { overtimeType: OvertimeType };

const t = dictionary.hr.overtimeTypes.actions;

// Web OvertimeTypeItemAction shows edit and delete to everyone (no permission gates).
export default function OvertimeTypeItemActions({ overtimeType }: Props) {
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState('');

  const deleteMutation = useMutation({
    mutationFn: () => overtimeTypesApi.remove(overtimeType.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', authOrganization?.organization.id, 'overtimeTypes'],
      });
      setNotice(t.deleteSuccess);
    },
    onError: (error) => setNotice(getErrorMessage(error, t.somethingWrong)),
  });

  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            accessibilityLabel={dictionary.masters.common.details}
            onPress={() => setMenuOpen(true)}
          />
        }
      >
        <Menu.Item
          leadingIcon="pencil-outline"
          title={t.edit}
          onPress={() => {
            setMenuOpen(false);
            setEditOpen(true);
          }}
        />
        <Menu.Item
          leadingIcon="delete-outline"
          title={t.delete}
          onPress={() => {
            setMenuOpen(false);
            setConfirmDelete(true);
          }}
        />
      </Menu>
      {editOpen ? (
        <OvertimeTypeForm
          overtimeType={overtimeType}
          onDismiss={() => setEditOpen(false)}
          onSaved={setNotice}
        />
      ) : null}
      <ConfirmDialog
        visible={confirmDelete}
        title={t.confirmDeleteTitle}
        message={t.confirmDeleteContent}
        confirmLabel={t.delete}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          deleteMutation.mutate();
        }}
      />
      <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
        {notice}
      </Snackbar>
    </>
  );
}
