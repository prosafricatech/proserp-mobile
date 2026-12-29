import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton, Menu, Portal, Snackbar } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import {
  employeeEmployerContributionsApi,
  type EmployeeEmployerContribution,
} from '../../../../../api/modules/humanResources/employeeEmployerContributions/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import FormDialog from '../../../../../components/common/FormDialog';
import { dictionary } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import EmployeeEmployerContributionForm from './EmployeeEmployerContributionForm';

const t = dictionary.hr.employeeEmployerContributions;
const common = dictionary.hr.profileSectionsCommon;

// Web EditEmployeeEmployerContribution: load the record before showing the form.
function EditEmployeeEmployerContribution({
  employeeEmployerContribution,
  onDismiss,
  onSaved,
}: {
  employeeEmployerContribution: EmployeeEmployerContribution;
  onDismiss: () => void;
  onSaved: (message: string) => void;
}) {
  const { authOrganization } = useAuth();
  const detail = useQuery({
    queryKey: [
      'humanResources',
      authOrganization?.organization.id,
      'employeeEmployerContributions',
      'detail',
      employeeEmployerContribution.id,
    ],
    queryFn: () => employeeEmployerContributionsApi.show(employeeEmployerContribution.id),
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
    <EmployeeEmployerContributionForm
      employeeEmployerContribution={detail.data || employeeEmployerContribution}
      onDismiss={onDismiss}
      onSaved={onSaved}
    />
  );
}

// Port of live-repo employees/profile/employeeEmployerContributions/EmployeeEmployerContributionItemAction.tsx
// (no permission gates on web).
export default function EmployeeEmployerContributionItemAction({
  employeeEmployerContribution,
}: {
  employeeEmployerContribution: EmployeeEmployerContribution;
}) {
  const { authOrganization } = useAuth();
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState('');
  const listKey = [
    'humanResources',
    authOrganization?.organization.id,
    'employeeEmployerContributions',
  ];

  // ---- Delete ----
  const deleteMutation = useMutation({
    mutationFn: () => employeeEmployerContributionsApi.remove(employeeEmployerContribution.id),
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
        <EditEmployeeEmployerContribution
          employeeEmployerContribution={employeeEmployerContribution}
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
