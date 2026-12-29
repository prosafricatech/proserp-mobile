import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton, Menu, Portal, Snackbar } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import {
  leaveAllocationsApi,
  type LeaveAllocation,
} from '../../../../../api/modules/humanResources/leaveAllocations/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import FormDialog from '../../../../../components/common/FormDialog';
import { PERMISSIONS } from '../../../../../constants/permissions';
import { dictionary } from '../../../../../i18n';
import LeaveAllocationForm from './LeaveAllocationForm';

const t = dictionary.hr.leaveAllocations;
const common = dictionary.hr.profileSectionsCommon;

// Web EditLeaveAllocation: load the record before showing the form.
function EditLeaveAllocation({
  leaveAllocation,
  onDismiss,
  onSaved,
}: {
  leaveAllocation: LeaveAllocation;
  onDismiss: () => void;
  onSaved: (message: string) => void;
}) {
  const { authOrganization } = useAuth();

  // ---- Detail query ----
  const detail = useQuery({
    queryKey: [
      'humanResources',
      authOrganization?.organization.id,
      'leaveAllocations',
      'detail',
      leaveAllocation.id,
    ],
    queryFn: () => leaveAllocationsApi.show(leaveAllocation.id),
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
    <LeaveAllocationForm
      leaveAllocation={detail.data || leaveAllocation}
      onDismiss={onDismiss}
      onSaved={onSaved}
    />
  );
}

// Port of live-repo employees/profile/leaveAllocations/LeaveAllocationItemAction.tsx: edit and
// delete are gated by LEAVE_ALLOCATIONS_EDIT / LEAVE_ALLOCATIONS_DELETE.
export default function LeaveAllocationItemActions({
  leaveAllocation,
}: {
  leaveAllocation: LeaveAllocation;
}) {
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const queryClient = useQueryClient();
  const canEdit = checkOrganizationPermission(PERMISSIONS.LEAVE_ALLOCATIONS_EDIT);
  const canDelete = checkOrganizationPermission(PERMISSIONS.LEAVE_ALLOCATIONS_DELETE);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState('');

  const listKey = ['humanResources', authOrganization?.organization.id, 'leaveAllocations'];

  // ---- Delete mutation ----
  const deleteMutation = useMutation({
    mutationFn: () => leaveAllocationsApi.remove(leaveAllocation.id),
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
        {canEdit ? (
          <Menu.Item
            leadingIcon="pencil-outline"
            title={common.edit}
            onPress={() => {
              setMenuOpen(false);
              setEditOpen(true);
            }}
          />
        ) : null}
        {canDelete ? (
          <Menu.Item
            leadingIcon="delete-outline"
            title={common.delete}
            onPress={() => {
              setMenuOpen(false);
              setConfirmDelete(true);
            }}
          />
        ) : null}
      </Menu>

      {editOpen ? (
        <EditLeaveAllocation
          leaveAllocation={leaveAllocation}
          onDismiss={() => {
            // Web invalidates the list whenever the edit dialog closes.
            setEditOpen(false);
            void queryClient.invalidateQueries({ queryKey: listKey });
          }}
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
