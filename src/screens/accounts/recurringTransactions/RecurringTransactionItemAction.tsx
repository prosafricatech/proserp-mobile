import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Icon, IconButton, Menu, Portal, Snackbar } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { recurringTransactionsApi } from '../../../api/modules/accounts/recurringTransactions/services';
import type { TransactionMessage } from '../../../api/modules/accounts/transactions/types';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { useRecurringKeys } from './recurringQueries';
import RecurringTransactionEditDialog from './RecurringTransactionEditDialog';
import RecurringTransactionViewDialog from './RecurringTransactionViewDialog';
import type { RecurringScheduleRow } from './recurringUtils';

const t = dictionary.accounts.recurringTransactions;

type Confirm = 'resume' | 'delete';

// Port of live-repo accounts/recurringTransactions/RecurringTransactionItemAction.tsx: view, edit,
// pause, resume (confirmed) and delete (confirmed), gated like web by
// RECURRING_TRANSACTIONS_EDIT / _DELETE and the schedule's status.
export default function RecurringTransactionItemAction({
  schedule,
}: {
  schedule: RecurringScheduleRow;
}) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const queryClient = useQueryClient();
  const keys = useRecurringKeys();
  const [menuOpen, setMenuOpen] = useState(false);
  const [openView, setOpenView] = useState(false);
  const [openEdit, setOpenEdit] = useState(false);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [notice, setNotice] = useState('');

  // ---- Pause, resume and delete ----
  const refresh = (data: TransactionMessage) => {
    setNotice(data?.message ?? '');
    void queryClient.invalidateQueries({ queryKey: keys.list });
    void queryClient.invalidateQueries({ queryKey: keys.detail(schedule.id) });
  };
  const onError = (error: unknown) => setNotice(getErrorMessage(error));

  const pause = useMutation({
    mutationFn: recurringTransactionsApi.pause,
    onSuccess: refresh,
    onError,
  });
  const resume = useMutation({
    mutationFn: recurringTransactionsApi.resume,
    onSuccess: refresh,
    onError,
  });
  const remove = useMutation({
    mutationFn: recurringTransactionsApi.remove,
    onSuccess: refresh,
    onError,
  });

  const canEdit = checkOrganizationPermission([PERMISSIONS.RECURRING_TRANSACTIONS_EDIT]);
  const canDelete = checkOrganizationPermission([PERMISSIONS.RECURRING_TRANSACTIONS_DELETE]);

  const choose = (action: () => void) => () => {
    setMenuOpen(false);
    action();
  };

  const confirmText: Record<Confirm, { title: string; message: string; label: string }> = {
    resume: {
      title: t.list.dialog.resume.title,
      message: t.list.dialog.resume.content,
      label: t.list.actionsTitle.resume,
    },
    delete: {
      title: t.list.dialog.delete.title,
      message: t.list.dialog.delete.content,
      label: t.list.actionsTitle.delete,
    },
  };

  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            accessibilityLabel={t.list.labels.actions}
            onPress={() => setMenuOpen(true)}
          />
        }
      >
        <Menu.Item
          leadingIcon="eye-outline"
          title={t.list.actionsTitle.view}
          onPress={choose(() => setOpenView(true))}
        />
        {canEdit && schedule.status !== 'completed' ? (
          <Menu.Item
            leadingIcon="pencil-outline"
            title={t.list.actionsTitle.edit}
            onPress={choose(() => setOpenEdit(true))}
          />
        ) : null}
        {canEdit && schedule.status === 'active' ? (
          <Menu.Item
            leadingIcon="pause-circle-outline"
            title={t.list.actionsTitle.pause}
            onPress={choose(() => pause.mutate(schedule))}
          />
        ) : null}
        {canEdit && schedule.status === 'paused' ? (
          <Menu.Item
            leadingIcon="play-circle-outline"
            title={t.list.actionsTitle.resume}
            onPress={choose(() => setConfirm('resume'))}
          />
        ) : null}
        {canDelete ? (
          <Menu.Item
            // Web colours only the delete icon (DeleteOutlined color="error").
            leadingIcon={({ size }) => (
              <Icon source="delete-outline" size={size} color={palette.error} />
            )}
            title={t.list.actionsTitle.delete}
            onPress={choose(() => setConfirm('delete'))}
          />
        ) : null}
      </Menu>

      {openView ? (
        <RecurringTransactionViewDialog
          scheduleId={schedule.id}
          onClose={() => setOpenView(false)}
        />
      ) : null}
      {openEdit ? (
        <RecurringTransactionEditDialog
          scheduleId={schedule.id}
          onClose={() => setOpenEdit(false)}
          onNotice={setNotice}
        />
      ) : null}

      <ConfirmDialog
        visible={!!confirm}
        title={confirm ? confirmText[confirm].title : ''}
        message={confirm ? confirmText[confirm].message : ''}
        confirmLabel={confirm ? confirmText[confirm].label : ''}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          const action = confirm;
          setConfirm(null);
          if (action === 'resume') resume.mutate(schedule);
          if (action === 'delete') remove.mutate(schedule);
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
