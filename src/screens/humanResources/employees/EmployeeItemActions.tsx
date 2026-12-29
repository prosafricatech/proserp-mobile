import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Icon, IconButton, Menu } from 'react-native-paper';
import { isAxiosError } from 'axios';
import {
  employeesApi,
  type Employee,
} from '../../../api/modules/humanResources/employees/services';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import FormDialog from '../../../components/common/FormDialog';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import EmployeeForm from './EmployeeForm';
import { useEmployeesKey } from './employeesShared';

const t = dictionary.hr.employees;
const l = t.list;

type Confirm = 'deactivate' | 'reactivate' | 'delete';

// Web: error?.response?.data?.message || fallback (the backend explains why, e.g. an
// employee with payslips, loans or leave on record cannot be deleted).
const serverMessage = (error: unknown, fallback: string) =>
  (isAxiosError(error) && (error.response?.data as { message?: string })?.message) || fallback;

// Web EditEmployee: load the full employee before showing the form.
function EditEmployee({
  employee,
  onDismiss,
  onSaved,
}: {
  employee: Employee;
  onDismiss: () => void;
  onSaved: (message: string) => void;
}) {
  const employeesKey = useEmployeesKey();
  const detail = useQuery({
    queryKey: [...employeesKey, 'detail', employee.id],
    queryFn: () => employeesApi.show(employee.id),
  });

  if (detail.isFetching) {
    return (
      <FormDialog
        title={t.form.titleEdit
          .replace('{firstName}', employee.first_name)
          .replace('{lastName}', employee.last_name)}
        cancelLabel={t.form.buttons.cancel}
        submitLabel={t.form.buttons.update}
        loading
        onDismiss={onDismiss}
        onSubmit={() => undefined}
      >
        {null}
      </FormDialog>
    );
  }

  return (
    <EmployeeForm employee={detail.data || employee} onDismiss={onDismiss} onSaved={onSaved} />
  );
}

type Props = {
  employee: Employee;
  onNotice: (message: string) => void;
};

// Port of live-repo employees/EmployeeItemAction.tsx: edit, deactivate / reactivate, delete.
export default function EmployeeItemActions({ employee, onNotice }: Props) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const employeesKey = useEmployeesKey();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirm, setConfirm] = useState<Confirm | null>(null);

  const isActive = employee.is_active !== false;

  // ---- Mutations ----
  // One invalidation covers web's ['employees'] list and ['fetchEmployees'] selector keys.
  const invalidateEmployees = () => queryClient.invalidateQueries({ queryKey: employeesKey });

  const deleteMutation = useMutation({
    mutationFn: () => employeesApi.remove(employee.id),
    onSuccess: () => {
      void invalidateEmployees();
      onNotice(l.messages.deleted);
    },
    onError: (error) => onNotice(serverMessage(error, l.messages.deleteError)),
  });

  const deactivateMutation = useMutation({
    mutationFn: () => employeesApi.deactivate({ id: employee.id }),
    onSuccess: (data) => {
      void invalidateEmployees();
      onNotice(data.message);
    },
    onError: (error) => onNotice(serverMessage(error, l.messages.deactivateError)),
  });

  const reactivateMutation = useMutation({
    mutationFn: () => employeesApi.reactivate(employee.id),
    onSuccess: (data) => {
      void invalidateEmployees();
      onNotice(data.message);
    },
    onError: (error) => onNotice(serverMessage(error, l.messages.reactivateError)),
  });

  const confirmText: Record<Confirm, { title: string; message: string; label: string }> = {
    deactivate: {
      title: l.dialogs.deactivateTitle,
      message: l.dialogs.deactivateContent,
      label: l.actions.deactivate,
    },
    reactivate: {
      title: l.dialogs.reactivateTitle,
      message: l.dialogs.reactivateContent,
      label: l.actions.reactivate,
    },
    delete: {
      title: l.dialogs.deleteTitle,
      message: l.dialogs.deleteContent,
      label: l.actions.delete,
    },
  };

  const runConfirmed = (action: Confirm) => {
    if (action === 'deactivate') deactivateMutation.mutate();
    else if (action === 'reactivate') reactivateMutation.mutate();
    else deleteMutation.mutate();
  };

  const openFromMenu = (open: () => void) => {
    setMenuOpen(false);
    open();
  };

  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            size={20}
            accessibilityLabel={dictionary.tooltips.actions}
            onPress={() => setMenuOpen(true)}
          />
        }
      >
        <Menu.Item
          leadingIcon="pencil-outline"
          title={l.actions.edit}
          onPress={() => openFromMenu(() => setEditOpen(true))}
        />
        {isActive ? (
          <Menu.Item
            leadingIcon={(props) => (
              <Icon source="account-off-outline" size={props.size} color={palette.warning} />
            )}
            title={l.actions.deactivate}
            onPress={() => openFromMenu(() => setConfirm('deactivate'))}
          />
        ) : (
          <Menu.Item
            leadingIcon={(props) => (
              <Icon source="account-outline" size={props.size} color={palette.success} />
            )}
            title={l.actions.reactivate}
            onPress={() => openFromMenu(() => setConfirm('reactivate'))}
          />
        )}
        <Menu.Item
          leadingIcon={(props) => (
            <Icon source="delete-outline" size={props.size} color={palette.error} />
          )}
          title={l.actions.delete}
          onPress={() => openFromMenu(() => setConfirm('delete'))}
        />
      </Menu>

      {editOpen ? (
        <EditEmployee employee={employee} onDismiss={() => setEditOpen(false)} onSaved={onNotice} />
      ) : null}

      <ConfirmDialog
        visible={!!confirm}
        title={confirm ? confirmText[confirm].title : ''}
        message={confirm ? confirmText[confirm].message : ''}
        confirmLabel={confirm ? confirmText[confirm].label : ''}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm) runConfirmed(confirm);
          setConfirm(null);
        }}
      />
    </>
  );
}
