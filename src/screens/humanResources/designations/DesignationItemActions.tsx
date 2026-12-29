import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton, Menu, Snackbar } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  designationsApi,
  type Designation,
} from '../../../api/modules/humanResources/designations/services';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { dictionary } from '../../../i18n';
import DesignationForm from './DesignationForm';

type Props = { designation: Designation };

const t = dictionary.hr.designations.actions;

// Web DesignationItemAction shows edit and delete to everyone (no permission gates).
export default function DesignationItemActions({ designation }: Props) {
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState('');

  const deleteMutation = useMutation({
    mutationFn: () => designationsApi.remove(designation.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', authOrganization?.organization.id, 'designations'],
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
        <DesignationForm
          designation={designation}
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
