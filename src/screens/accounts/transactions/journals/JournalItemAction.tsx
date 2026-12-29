import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { Icon, IconButton, Menu, Portal, Snackbar } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import { journalsApi } from '../../../../api/modules/accounts/transactions/journals/services';
import type {
  JournalVoucherTransaction,
  TransactionMessage,
} from '../../../../api/modules/accounts/transactions/types';
import { useAuth } from '../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../components/common/ScreenState';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import AttachmentForm from '../../../filesShelf/attachments/AttachmentForm';
import { canRepeatTransaction } from '../../recurringTransactions/recurringUtils';
import RepeatTransactionDialog from '../../recurringTransactions/RepeatTransactionDialog';
import { transactionKeys } from '../transactionHelpers';
import CancelJournalDialog from './CancelJournalDialog';
import JournalDocumentDialog from './JournalDocumentDialog';
import JournalFormDialog from './JournalFormDialog';
import { journalKey, useJournalDetails } from './journalQueries';

const t = dictionary.accountsExtra.journalsRecurring.journalActions;
const types = dictionary.accounts.recurringTransactions.list.types;
const tips = dictionary.tooltips;

export type JournalItemActionProps = {
  transaction: JournalVoucherTransaction;
  // Shows the success and error messages in the caller's snackbar, which outlives this row.
  // Without it the menu shows them itself.
  onNotice?: (message: string) => void;
};

type OpenDialog = 'view' | 'attach' | 'cancel' | 'repeat' | 'delete' | 'reverse';
type FormMode = 'edit' | 'duplicate';

// Port of live-repo accounts/transactions/journals/JournalItemAction.tsx: View, Attach, Duplicate,
// Edit, Delete, Cancel, Reverse Cancellation and Repeat, with web's permission and state gates.
export default function JournalItemAction({ transaction, onNotice }: JournalItemActionProps) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const [menuOpen, setMenuOpen] = useState(false);
  const [openDialog, setOpenDialog] = useState<OpenDialog | null>(null);
  const [formMode, setFormMode] = useState<FormMode | null>(null);
  const [ownNotice, setOwnNotice] = useState('');
  const notify = onNotice ?? setOwnNotice;

  // Edit and duplicate open the form with the whole voucher (web enables this query for them).
  const journalQuery = useJournalDetails(transaction.id, formMode !== null);

  // ---- Delete and reverse cancellation ----

  const succeed = (data: TransactionMessage) => {
    if (data?.message) notify(data.message);
    void queryClient.invalidateQueries({ queryKey: transactionKeys.all(organizationId) });
  };
  const fail = (error: unknown) => notify(getErrorMessage(error));

  const deleteJournal = useMutation({
    mutationFn: () => journalsApi.remove(transaction.id),
    onSuccess: succeed,
    onError: fail,
  });
  const reverseCancellation = useMutation({
    mutationFn: () => journalsApi.reverseCancellation(transaction.id),
    onSuccess: succeed,
    onError: fail,
  });

  // ---- Permissions (web menuItems) ----

  const can = (...permissions: string[]) => checkOrganizationPermission(permissions);
  const canCreate = can(
    PERMISSIONS.ACCOUNTS_TRANSACTIONS_CREATE,
    PERMISSIONS.JOURNAL_VOUCHERS_CREATE
  );
  const canCancel = can(
    PERMISSIONS.ACCOUNTS_TRANSACTIONS_CANCEL,
    PERMISSIONS.JOURNAL_VOUCHERS_CANCEL
  );
  // WEB-QUIRK: web compares the date strings, so "from today" depends on the backend's format.
  const dateAllowsChanges =
    can(PERMISSIONS.ACCOUNTS_TRANSACTIONS_BACKDATE, PERMISSIONS.JOURNAL_VOUCHERS_BACKDATE) ||
    transaction.transaction_date >= dayjs().startOf('day').toISOString();

  const showView = can(PERMISSIONS.ACCOUNTS_TRANSACTIONS_READ, PERMISSIONS.JOURNAL_VOUCHERS_READ);
  const showEdit =
    can(PERMISSIONS.ACCOUNTS_TRANSACTIONS_EDIT, PERMISSIONS.JOURNAL_VOUCHERS_EDIT) &&
    !transaction.cancelled_at &&
    !transaction.is_system_generated &&
    dateAllowsChanges;
  const showDelete =
    can(PERMISSIONS.ACCOUNTS_TRANSACTIONS_DELETE, PERMISSIONS.JOURNAL_VOUCHERS_DELETE) &&
    !transaction.cancelled_at &&
    !transaction.is_reconciled &&
    !transaction.is_system_generated &&
    dateAllowsChanges;
  const showCancel = !!transaction.cancellable && !transaction.is_reconciled && canCancel;
  const showReverse = !!transaction.cancelled_at && canCancel;
  // Scheduling posts automatically, so it has its own permission on top of the transaction's;
  // the server checks both again.
  const showRepeat =
    can(PERMISSIONS.RECURRING_TRANSACTIONS_CREATE) && canRepeatTransaction(transaction);

  // ---- Handlers ----

  const choose = (action: () => void) => () => {
    setMenuOpen(false);
    action();
  };

  const openForm = (mode: FormMode) => {
    setFormMode(mode);
    // Web refetches the voucher every time the edit dialog opens.
    if (mode === 'edit') {
      void queryClient.invalidateQueries({ queryKey: journalKey(organizationId, transaction.id) });
    }
  };

  const closeDialog = () => setOpenDialog(null);

  const formJournal = journalQuery.data;

  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            size={20}
            accessibilityLabel={tips.actions}
            onPress={() => setMenuOpen(true)}
          />
        }
      >
        {showView ? (
          <Menu.Item
            leadingIcon="eye-outline"
            title={t.view}
            onPress={choose(() => setOpenDialog('view'))}
          />
        ) : null}
        <Menu.Item
          leadingIcon="paperclip"
          title={t.attach}
          onPress={choose(() => setOpenDialog('attach'))}
        />
        {canCreate ? (
          <Menu.Item
            leadingIcon="content-copy"
            title={t.duplicate}
            onPress={choose(() => openForm('duplicate'))}
          />
        ) : null}
        {showEdit ? (
          <Menu.Item
            leadingIcon="pencil-outline"
            title={t.edit}
            onPress={choose(() => openForm('edit'))}
          />
        ) : null}
        {showDelete ? (
          <Menu.Item
            leadingIcon={({ size }) => (
              <Icon source="delete-outline" size={size} color={palette.error} />
            )}
            title={t.delete}
            onPress={choose(() => setOpenDialog('delete'))}
          />
        ) : null}
        {showCancel ? (
          <Menu.Item
            leadingIcon={({ size }) => <Icon source="cancel" size={size} color={palette.error} />}
            title={t.cancel}
            onPress={choose(() => setOpenDialog('cancel'))}
          />
        ) : null}
        {showReverse ? (
          <Menu.Item
            leadingIcon="restore"
            title={t.reverseCancellation}
            onPress={choose(() => setOpenDialog('reverse'))}
          />
        ) : null}
        {showRepeat ? (
          <Menu.Item
            leadingIcon="calendar-refresh-outline"
            title={t.repeat}
            onPress={choose(() => setOpenDialog('repeat'))}
          />
        ) : null}
      </Menu>

      {openDialog === 'view' ? (
        <JournalDocumentDialog
          journalId={transaction.id}
          voucherNo={transaction.voucherNo}
          onDismiss={closeDialog}
        />
      ) : null}

      <AttachmentForm
        visible={openDialog === 'attach'}
        onDismiss={() => {
          closeDialog();
          // The list shows each voucher's attachment count.
          void queryClient.invalidateQueries({ queryKey: transactionKeys.all(organizationId) });
        }}
        attachmentable_id={transaction.id}
        attachmentable_type="journal_voucher"
        attachment_name={types.journal_voucher}
        attachment_sourceNo={transaction.voucherNo}
      />

      {openDialog === 'cancel' ? (
        <CancelJournalDialog transaction={transaction} onClose={closeDialog} onNotice={notify} />
      ) : null}

      {openDialog === 'repeat' ? (
        <RepeatTransactionDialog
          type="journal_voucher"
          transaction={transaction}
          onClose={closeDialog}
          onNotice={notify}
        />
      ) : null}

      {/* Web confirm dialogs: "yes" closes the dialog and runs the action. */}
      <ConfirmDialog
        visible={openDialog === 'delete'}
        title={t.deleteTitle}
        message={t.deleteContent}
        confirmLabel={t.delete}
        onCancel={closeDialog}
        onConfirm={() => {
          closeDialog();
          deleteJournal.mutate();
        }}
      />
      <ConfirmDialog
        visible={openDialog === 'reverse'}
        title={t.reverseTitle}
        message={t.reverseContent}
        confirmLabel={t.reverseCancellation}
        onCancel={closeDialog}
        onConfirm={() => {
          closeDialog();
          reverseCancellation.mutate();
        }}
      />

      {formMode && journalQuery.isError && !formJournal ? (
        <FullScreenDialog title="" closeLabel={t.close} onDismiss={() => setFormMode(null)}>
          <ErrorState error={journalQuery.error} onRetry={() => void journalQuery.refetch()} />
        </FullScreenDialog>
      ) : null}
      {formMode && !(journalQuery.isError && !formJournal) ? (
        <JournalFormDialog
          journal={formJournal}
          loading={!formJournal || journalQuery.isFetching}
          isEdit={formMode === 'edit'}
          isDuplicate={formMode === 'duplicate'}
          onClose={() => setFormMode(null)}
          onNotice={notify}
        />
      ) : null}

      {!onNotice ? (
        <Portal>
          <Snackbar visible={!!ownNotice} onDismiss={() => setOwnNotice('')} duration={2800}>
            {ownNotice}
          </Snackbar>
        </Portal>
      ) : null}
    </>
  );
}
