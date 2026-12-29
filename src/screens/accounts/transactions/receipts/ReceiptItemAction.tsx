import { useMutation } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button, Icon, IconButton, Menu, Portal, Snackbar, TextInput } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import { receiptsApi } from '../../../../api/modules/accounts/transactions/receipts/services';
import type { ReceiptTransaction } from '../../../../api/modules/accounts/transactions/types';
import { useAuth } from '../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../components/common/ScreenState';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import AttachmentForm from '../../../filesShelf/attachments/AttachmentForm';
import RepeatTransactionDialog from '../../recurringTransactions/RepeatTransactionDialog';
import { canRepeatTransaction } from '../../recurringTransactions/recurringUtils';
import ReceiptDocumentDialog from './ReceiptDocumentDialog';
import ReceiptFormDialog from './ReceiptFormDialog';
import { useInvalidateReceipt, useReceiptDetails } from './receiptQueries';

const x = dictionary.accountsExtra.receiptsTransfers;
const a = x.actions;
const tips = dictionary.tooltips;
const formTitle = dictionary.accounts.forms.receipts.form.title;

type OpenDialog = 'view' | 'attach' | 'edit' | 'cancel' | 'repeat' | null;

export type ReceiptItemActionProps = {
  transaction: ReceiptTransaction;
  // Web's snackbar. Pass the list's notice so a message outlives the row (a deleted row
  // unmounts); without it the row shows the message itself.
  onNotice?: (message: string) => void;
};

// Port of live-repo accounts/transactions/receipts/ReceiptItemAction.tsx: the receipt row's
// menu (View, Attach, Edit, Delete, Cancel, Reverse Cancellation, Repeat) with web's gates.
export default function ReceiptItemAction({ transaction, onNotice }: ReceiptItemActionProps) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const { transactions, receiptChanged } = useInvalidateReceipt();
  const [menuOpen, setMenuOpen] = useState(false);
  const [openDialog, setOpenDialog] = useState<OpenDialog>(null);
  const [confirm, setConfirm] = useState<'delete' | 'reverse' | null>(null);
  const [ownNotice, setOwnNotice] = useState('');

  const notify = (message?: string) => {
    if (!message) return;
    if (onNotice) onNotice(message);
    else setOwnNotice(message);
  };

  // ---- Gates (web menuItems) ----
  // WEB-QUIRK: View checks AccountsMasters:Read (not AccountsTransactions:Read) or Receipts:Read.
  const canView = checkOrganizationPermission([
    PERMISSIONS.ACCOUNTS_MASTERS_READ,
    PERMISSIONS.RECEIPTS_READ,
  ]);
  // WEB-QUIRK: "today or later" compares the backend's transaction_date text with an ISO string.
  const withinDateRule =
    checkOrganizationPermission([
      PERMISSIONS.ACCOUNTS_TRANSACTIONS_BACKDATE,
      PERMISSIONS.RECEIPTS_BACKDATE,
    ]) || transaction.transaction_date >= dayjs().startOf('day').toISOString();
  const canEdit =
    checkOrganizationPermission([
      PERMISSIONS.ACCOUNTS_TRANSACTIONS_EDIT,
      PERMISSIONS.RECEIPTS_EDIT,
    ]) &&
    !!transaction.editable &&
    !transaction.cancelled_at &&
    withinDateRule;
  const canDelete =
    checkOrganizationPermission([
      PERMISSIONS.ACCOUNTS_TRANSACTIONS_DELETE,
      PERMISSIONS.RECEIPTS_DELETE,
    ]) &&
    !!transaction.editable &&
    !transaction.cancelled_at &&
    !transaction.is_reconciled &&
    withinDateRule;
  const hasCancelPermission = checkOrganizationPermission([
    PERMISSIONS.ACCOUNTS_TRANSACTIONS_CANCEL,
    PERMISSIONS.RECEIPTS_CANCEL,
  ]);
  const canCancel = !!transaction.cancellable && !transaction.is_reconciled && hasCancelPermission;
  const canReverse = !!transaction.cancelled_at && hasCancelPermission;
  // Scheduling posts automatically, so it has its own permission on top of the receipt's.
  const canRepeat =
    checkOrganizationPermission([PERMISSIONS.RECURRING_TRANSACTIONS_CREATE]) &&
    canRepeatTransaction(transaction);

  // ---- Delete and reverse cancellation ----
  const deleteReceipt = useMutation({
    mutationFn: () => receiptsApi.remove(transaction.id),
    onSuccess: (data) => {
      notify(data?.message);
      receiptChanged({ id: transaction.id });
    },
    onError: (error) => notify(getErrorMessage(error)),
  });

  const reverseCancellation = useMutation({
    mutationFn: () => receiptsApi.reverseCancellation(transaction.id),
    onSuccess: (data) => {
      notify(data?.message);
      receiptChanged({ id: transaction.id });
    },
    onError: (error) => notify(getErrorMessage(error)),
  });

  const open = (dialog: Exclude<OpenDialog, null>) => {
    setMenuOpen(false);
    setOpenDialog(dialog);
  };
  const close = () => setOpenDialog(null);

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
            disabled={deleteReceipt.isPending || reverseCancellation.isPending}
            onPress={() => setMenuOpen(true)}
          />
        }
      >
        {canView ? (
          <Menu.Item leadingIcon="eye-outline" title={a.view} onPress={() => open('view')} />
        ) : null}
        <Menu.Item leadingIcon="paperclip" title={a.attach} onPress={() => open('attach')} />
        {canEdit ? (
          <Menu.Item leadingIcon="pencil-outline" title={a.edit} onPress={() => open('edit')} />
        ) : null}
        {canDelete ? (
          <Menu.Item
            leadingIcon={({ size }) => (
              <Icon source="delete-outline" size={size} color={palette.error} />
            )}
            title={a.delete}
            onPress={() => {
              setMenuOpen(false);
              setConfirm('delete');
            }}
          />
        ) : null}
        {canCancel ? (
          <Menu.Item
            leadingIcon={({ size }) => <Icon source="cancel" size={size} color={palette.error} />}
            title={a.cancel}
            onPress={() => open('cancel')}
          />
        ) : null}
        {canReverse ? (
          <Menu.Item
            leadingIcon="backup-restore"
            title={a.reverseCancellation}
            onPress={() => {
              setMenuOpen(false);
              setConfirm('reverse');
            }}
          />
        ) : null}
        {canRepeat ? (
          <Menu.Item leadingIcon="calendar-sync" title={a.repeat} onPress={() => open('repeat')} />
        ) : null}
      </Menu>

      {openDialog === 'view' ? (
        <ReceiptDocumentDialog
          receiptId={transaction.id}
          voucherNo={transaction.voucherNo}
          onClose={close}
        />
      ) : null}

      {openDialog === 'edit' ? (
        <EditReceiptDialog transaction={transaction} onClose={close} onNotice={notify} />
      ) : null}

      {openDialog === 'cancel' ? (
        <CancelReceiptDialog transaction={transaction} onClose={close} onDone={notify} />
      ) : null}

      {openDialog === 'repeat' ? (
        <RepeatTransactionDialog
          type="receipt"
          transaction={transaction}
          onClose={close}
          onNotice={notify}
        />
      ) : null}

      <AttachmentForm
        visible={openDialog === 'attach'}
        onDismiss={() => {
          close();
          transactions();
        }}
        attachment_sourceNo={transaction.voucherNo}
        attachmentable_type="receipt"
        attachment_name={x.receipt.attachmentName}
        attachmentable_id={transaction.id}
      />

      <ConfirmDialog
        visible={confirm === 'delete'}
        title={a.deleteTitle}
        message={x.receipt.deleteContent}
        confirmLabel={a.yes}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          // Web hides the dialog first, then deletes.
          setConfirm(null);
          deleteReceipt.mutate();
        }}
      />

      <ConfirmDialog
        visible={confirm === 'reverse'}
        title={a.reverseTitle}
        message={x.receipt.reverseContent}
        confirmLabel={a.yes}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          reverseCancellation.mutate();
        }}
      />

      {!onNotice ? (
        <Portal>
          <Snackbar visible={!!ownNotice} onDismiss={() => setOwnNotice('')} duration={4000}>
            {ownNotice}
          </Snackbar>
        </Portal>
      ) : null}
    </>
  );
}

type EditReceiptDialogProps = {
  transaction: ReceiptTransaction;
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Web EditReceiptDialog: the receipt is fetched again before its form opens.
function EditReceiptDialog({ transaction, onClose, onNotice }: EditReceiptDialogProps) {
  const detailsQuery = useReceiptDetails(transaction.id);

  if (!detailsQuery.isFetchedAfterMount || detailsQuery.isError || !detailsQuery.data) {
    return (
      <FullScreenDialog
        title={format(formTitle.edit, { voucherNo: transaction.voucherNo })}
        closeLabel={a.close}
        onDismiss={onClose}
        loading={!detailsQuery.isFetchedAfterMount}
      >
        {detailsQuery.isError ? (
          <ErrorState error={detailsQuery.error} onRetry={() => void detailsQuery.refetch()} />
        ) : null}
      </FullScreenDialog>
    );
  }

  return <ReceiptFormDialog receipt={detailsQuery.data} onClose={onClose} onNotice={onNotice} />;
}

type CancelReceiptDialogProps = {
  transaction: ReceiptTransaction;
  onClose: () => void;
  onDone: (message?: string) => void;
};

// Web CancelReceiptDialog: a reason and a cancellation date (within the user's back/post-dating
// limits) post a reversing entry for the receipt.
function CancelReceiptDialog({ transaction, onClose, onDone }: CancelReceiptDialogProps) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const { receiptChanged } = useInvalidateReceipt();
  const [reason, setReason] = useState('');
  const [cancellationDate, setCancellationDate] = useState(() => dayjs().toISOString());
  const [notice, setNotice] = useState('');

  const canBackdate = checkOrganizationPermission([
    PERMISSIONS.ACCOUNTS_TRANSACTIONS_BACKDATE,
    PERMISSIONS.RECEIPTS_BACKDATE,
  ]);
  const canPostdate = checkOrganizationPermission([
    PERMISSIONS.ACCOUNTS_TRANSACTIONS_POSTDATE,
    PERMISSIONS.RECEIPTS_POSTDATE,
  ]);

  const cancelReceipt = useMutation({
    mutationFn: () =>
      receiptsApi.cancel(transaction.id, { reason, cancellation_date: cancellationDate }),
    onSuccess: (data) => {
      receiptChanged({ id: transaction.id });
      onDone(data?.message);
      onClose();
    },
    onError: (error) => setNotice(getErrorMessage(error)),
  });

  return (
    <FullScreenDialog
      title={format(a.cancelTitle, { voucherNo: transaction.voucherNo })}
      closeLabel={a.close}
      onDismiss={onClose}
      dismissable={!cancelReceipt.isPending}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      footer={
        <>
          <Button onPress={onClose} disabled={cancelReceipt.isPending}>
            {a.close}
          </Button>
          <Button
            mode="contained"
            buttonColor={palette.error}
            loading={cancelReceipt.isPending}
            disabled={cancelReceipt.isPending || !reason.trim()}
            onPress={() => cancelReceipt.mutate()}
          >
            {x.receipt.confirmCancel}
          </Button>
        </>
      }
    >
      <TextInput
        mode="outlined"
        label={a.reason}
        value={reason}
        multiline
        style={styles.reason}
        onChangeText={setReason}
      />
      <DateTimeInput
        label={a.cancellationDate}
        value={cancellationDate}
        minDate={
          canBackdate
            ? authOrganization?.organization.recording_start_date
            : dayjs().startOf('day').toISOString()
        }
        maxDate={
          canPostdate
            ? dayjs().add(10, 'year').endOf('year').toISOString()
            : dayjs().endOf('day').toISOString()
        }
        onChange={(value) => {
          if (value) setCancellationDate(value);
        }}
      />
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  reason: { minHeight: 72 },
});
