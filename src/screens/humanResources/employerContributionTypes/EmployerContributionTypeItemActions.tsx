import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import React, { useState } from 'react';
import { IconButton, Menu, Snackbar } from 'react-native-paper';
import {
  employerContributionTypesApi,
  type EmployerContributionType,
} from '../../../api/modules/humanResources/employerContributionTypes/services';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { dictionary } from '../../../i18n';
import EmployerContributionTypeForm from './EmployerContributionTypeForm';

type Props = { contributionType: EmployerContributionType };

const t = dictionary.hr.employerContributionTypes.actions;
// Web strips this sentence from the backend message before asking to force-delete.
const FORCE_HINT =
  ' Remove it from their contributions, or confirm to remove it from all of them and delete the type.';

// Web EmployerContributionTypeItemAction shows edit and delete to everyone (no permission gates).
export default function EmployerContributionTypeItemActions({ contributionType }: Props) {
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [inUseMessage, setInUseMessage] = useState('');
  const [notice, setNotice] = useState('');

  const deleteMutation = useMutation({
    mutationFn: (force: boolean) =>
      employerContributionTypesApi.remove({ id: contributionType.id, force }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [
          'humanResources',
          authOrganization?.organization.id,
          'employerContributionTypes',
        ],
      });
      setNotice(t.deleteSuccess);
    },
    onError: (error) => {
      const data = isAxiosError(error)
        ? (error.response?.data as { confirm_required?: boolean; message?: string })
        : undefined;
      // Still assigned to employees: offer to remove it from all of them and delete.
      if (data?.confirm_required) {
        setInUseMessage(
          t.inUseContent.replace('{message}', (data.message ?? '').replace(FORCE_HINT, ''))
        );
        return;
      }
      setNotice(
        typeof data?.message === 'string'
          ? data.message
          : error instanceof Error
            ? error.message
            : t.somethingWrong
      );
    },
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
        <EmployerContributionTypeForm
          contributionType={contributionType}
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
          deleteMutation.mutate(false);
        }}
      />
      <ConfirmDialog
        visible={!!inUseMessage}
        title={t.inUseTitle}
        message={inUseMessage}
        confirmLabel={t.delete}
        onCancel={() => setInUseMessage('')}
        onConfirm={() => {
          setInUseMessage('');
          deleteMutation.mutate(true);
        }}
      />
      <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
        {notice}
      </Snackbar>
    </>
  );
}
