import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton, Menu, Portal, Snackbar } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import {
  employeeAllowancesApi,
  type EmployeeAllowance,
} from '../../../../../api/modules/humanResources/employeeAllowances/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import FormDialog from '../../../../../components/common/FormDialog';
import { dictionary } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import EmployeeAllowanceForm from './EmployeeAllowanceForm';

const t = dictionary.hr.employeeAllowances;
const common = dictionary.hr.profileSectionsCommon;

// Web EditEmployeeAllowance: load the record before showing the form.
function EditEmployeeAllowance({
  employeeAllowance,
  onDismiss,
  onSaved,
}: {
  employeeAllowance: EmployeeAllowance;
  onDismiss: () => void;
  onSaved: (message: string) => void;
}) {
  const { authOrganization } = useAuth();
  const detail = useQuery({
    queryKey: [
      'humanResources',
      authOrganization?.organization.id,
      'employeeAllowances',
      'detail',
      employeeAllowance.id,
    ],
    queryFn: () => employeeAllowancesApi.show(employeeAllowance.id),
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
    <EmployeeAllowanceForm
      employeeAllowance={detail.data || employeeAllowance}
      onDismiss={onDismiss}
      onSaved={onSaved}
    />
  );
}

// Port of live-repo employees/profile/employeeAllowances/EmployeeAllowanceItemAction.tsx
// (no permission gates on web).
export default function EmployeeAllowanceItemAction({
  employeeAllowance,
}: {
  employeeAllowance: EmployeeAllowance;
}) {
  const { authOrganization } = useAuth();
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState('');
  const listKey = ['humanResources', authOrganization?.organization.id, 'employeeAllowances'];

  // ---- Delete ----
  const deleteMutation = useMutation({
    mutationFn: () => employeeAllowancesApi.remove(employeeAllowance.id),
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
            setEditOpen(true);
          }}
        />
        <Menu.Item
          leadingIcon="delete-outline"
          title={common.delete}
          titleStyle={{ color: palette.error }}
          onPress={() => {
            setMenuOpen(false);
            setConfirmDelete(true);
          }}
        />
      </Menu>

      {editOpen ? (
        <EditEmployeeAllowance
          employeeAllowance={employeeAllowance}
          onSaved={setNotice}
          onDismiss={() => {
            setEditOpen(false);
            // Web refreshes the list whenever the edit dialog closes.
            void queryClient.invalidateQueries({ queryKey: listKey });
          }}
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
