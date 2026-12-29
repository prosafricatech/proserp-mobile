import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton, Menu, Portal, Snackbar } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import { employeesContractsApi } from '../../../../../api/modules/humanResources/employeesContracts/services';
import type { EmployeeContract } from '../../../../../api/modules/humanResources/employeesContracts/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import FormDialog from '../../../../../components/common/FormDialog';
import { dictionary } from '../../../../../i18n';
import EmployeesContractsForm from './EmployeesContractsForm';
import EmployeesContractsTerminateForm from './EmployeesContractsTerminateForm';

const t = dictionary.hr.employeesContracts;
const common = dictionary.hr.profileSectionsCommon;

// Web EditEmployeesContract: load the contract before showing the form.
function EditEmployeesContract({
  contract,
  onDismiss,
  onSaved,
}: {
  contract: EmployeeContract;
  onDismiss: () => void;
  onSaved: (message: string) => void;
}) {
  const { authOrganization } = useAuth();

  // ---- Detail query ----
  const detail = useQuery({
    queryKey: [
      'humanResources',
      authOrganization?.organization.id,
      'employeesContracts',
      'detail',
      contract.id,
    ],
    queryFn: () => employeesContractsApi.show(contract.id),
  });

  if (detail.isFetching) {
    return (
      <FormDialog
        title={t.form.editTitle}
        cancelLabel={common.cancel}
        submitLabel={common.submit}
        loading
        onDismiss={onDismiss}
        onSubmit={() => undefined}
      >
        {null}
      </FormDialog>
    );
  }

  return (
    <EmployeesContractsForm
      contract={detail.data || contract}
      onDismiss={onDismiss}
      onSaved={onSaved}
    />
  );
}

// Port of live-repo employees/profile/employeesContracts/EmployeesContractsItemAction.tsx (no
// permission gates on web). Terminated contracts lose "Terminate" and refuse editing.
export default function EmployeesContractsItemActions({
  contract,
}: {
  contract: EmployeeContract;
}) {
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [terminateOpen, setTerminateOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState('');

  const isTerminated = contract.status === 'terminated';
  const listKey = ['humanResources', authOrganization?.organization.id, 'employeesContracts'];

  // ---- Delete mutation ----
  const deleteMutation = useMutation({
    mutationFn: () => employeesContractsApi.remove(contract.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: listKey });
      setNotice(t.messages.deleted);
    },
    onError: (error) => setNotice(getErrorMessage(error, common.somethingWentWrong)),
  });

  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            accessibilityLabel={dictionary.tooltips.actions}
            onPress={() => setMenuOpen(true)}
          />
        }
      >
        <Menu.Item
          leadingIcon="pencil-outline"
          title={common.edit}
          onPress={() => {
            setMenuOpen(false);
            if (isTerminated) {
              setNotice(t.messages.cannotEditTerminated);
              return;
            }
            setEditOpen(true);
          }}
        />
        {!isTerminated ? (
          <Menu.Item
            leadingIcon="file-cancel-outline"
            title={t.actions.terminate}
            onPress={() => {
              setMenuOpen(false);
              setTerminateOpen(true);
            }}
          />
        ) : null}
        <Menu.Item
          leadingIcon="delete-outline"
          title={common.delete}
          onPress={() => {
            setMenuOpen(false);
            setConfirmDelete(true);
          }}
        />
      </Menu>

      {editOpen ? (
        <EditEmployeesContract
          contract={contract}
          onDismiss={() => {
            // Web invalidates the list whenever the edit dialog closes.
            setEditOpen(false);
            void queryClient.invalidateQueries({ queryKey: listKey });
          }}
          onSaved={setNotice}
        />
      ) : null}

      {terminateOpen ? (
        <EmployeesContractsTerminateForm
          contract={contract}
          onDismiss={() => setTerminateOpen(false)}
          onSaved={setNotice}
        />
      ) : null}

      <ConfirmDialog
        visible={confirmDelete}
        title={common.confirmDelete}
        message={t.messages.deleteConfirm}
        confirmLabel={common.delete}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          deleteMutation.mutate();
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
