import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton, Menu, Snackbar } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  departmentsApi,
  type Department,
} from '../../../api/modules/humanResources/departments/services';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { dictionary } from '../../../i18n';
import DepartmentForm from './DepartmentForm';

type Props = { department: Department };

const t = dictionary.hr.departments.actions;

// Web DepartmentItemAction shows edit and delete to everyone (no permission gates).
export default function DepartmentItemActions({ department }: Props) {
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState('');

  const deleteMutation = useMutation({
    mutationFn: () => departmentsApi.remove(department.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', authOrganization?.organization.id, 'departments'],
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
        <DepartmentForm
          department={department}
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
