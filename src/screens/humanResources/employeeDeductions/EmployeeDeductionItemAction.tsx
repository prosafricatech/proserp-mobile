// Port of live-repo humanResources/employeeDeductions/EmployeeDeductionItemAction.tsx
// (edit loads the record first; delete asks for confirmation; no permission gates on web).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton, Menu, Portal, Snackbar } from 'react-native-paper';
import { payrollEmployeeDeductionsApi } from '../../../api/modules/humanResources/payrollEmployeeDeductions/services';
import type { EmployeeDeduction } from '../../../api/modules/humanResources/payrollEmployeeDeductions/types';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import FormDialog from '../../../components/common/FormDialog';
import EmployeeDeductionForm from './EmployeeDeductionForm';

const t = dictionary.hr.employeeDeductions;

function EditEmployeeDeduction({
  employeeDeduction,
  onClose,
  onSaved,
}: {
  employeeDeduction: EmployeeDeduction;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const organizationId = authOrganization?.organization.id;
  const detail = useQuery({
    queryKey: [
      'humanResources',
      organizationId,
      'employeeDeductions',
      'detail',
      employeeDeduction.id,
    ],
    queryFn: () => payrollEmployeeDeductionsApi.show(employeeDeduction.id),
  });

  // Web refreshes the list whenever the edit dialog closes (saved or cancelled).
  const close = () => {
    onClose();
    void queryClient.invalidateQueries({
      queryKey: ['humanResources', organizationId, 'employeeDeductions'],
    });
  };

  if (detail.isFetching) {
    return (
      <FormDialog
        title={t.form.title.edit}
        cancelLabel={t.form.buttons.cancel}
        submitLabel={t.form.buttons.submit}
        loading
        onDismiss={close}
        onSubmit={() => undefined}
      >
        {null}
      </FormDialog>
    );
  }
  return (
    <EmployeeDeductionForm
      employeeDeduction={detail.data || employeeDeduction}
      onClose={close}
      onSaved={onSaved}
    />
  );
}

export default function EmployeeDeductionItemAction({
  employeeDeduction,
}: {
  employeeDeduction: EmployeeDeduction;
}) {
  const { authOrganization } = useAuth();
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState('');

  // ---- Delete ----
  const deleteMutation = useMutation({
    mutationFn: () => payrollEmployeeDeductionsApi.remove(employeeDeduction.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', authOrganization?.organization.id, 'employeeDeductions'],
      });
      setNotice(t.messages.deleted);
    },
    onError: () => setNotice(t.messages.deleteError),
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
          title={t.menu.edit}
          onPress={() => {
            setMenuOpen(false);
            setEditOpen(true);
          }}
        />
        <Menu.Item
          leadingIcon="delete-outline"
          title={t.menu.delete}
          titleStyle={{ color: palette.error }}
          onPress={() => {
            setMenuOpen(false);
            setConfirmDelete(true);
          }}
        />
      </Menu>
      {editOpen ? (
        <EditEmployeeDeduction
          employeeDeduction={employeeDeduction}
          onClose={() => setEditOpen(false)}
          onSaved={setNotice}
        />
      ) : null}
      <ConfirmDialog
        visible={confirmDelete}
        title={t.dialog.confirmDeleteTitle}
        message={t.dialog.confirmDeleteContent}
        confirmLabel={t.menu.delete}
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
