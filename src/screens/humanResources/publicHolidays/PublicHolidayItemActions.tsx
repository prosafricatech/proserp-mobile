import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton, Menu, Snackbar } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  publicHolidaysApi,
  type PublicHoliday,
} from '../../../api/modules/humanResources/publicHolidays/services';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { dictionary } from '../../../i18n';
import PublicHolidayForm from './PublicHolidayForm';

type Props = { publicHoliday: PublicHoliday };

const t = dictionary.hr.publicHolidays.actions;

// Web PublicHolidayItemAction shows edit and delete to everyone (no permission gates).
export default function PublicHolidayItemActions({ publicHoliday }: Props) {
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState('');

  const deleteMutation = useMutation({
    mutationFn: () => publicHolidaysApi.remove(publicHoliday.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', authOrganization?.organization.id, 'publicHolidays'],
      });
      setNotice(t.deleted);
    },
    onError: (error) => setNotice(getErrorMessage(error)),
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
        <PublicHolidayForm
          publicHoliday={publicHoliday}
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
