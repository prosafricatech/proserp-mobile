import { useMutation } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button, Icon, IconButton, Menu, Portal, Snackbar, TextInput } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import { fundTransfersApi } from '../../../../api/modules/accounts/transactions/transfers/services';
import type { TransferTransaction } from '../../../../api/modules/accounts/transactions/types';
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
import TransferDocumentDialog from './TransferDocumentDialog';
import TransferFormDialog from './TransferFormDialog';
import { useInvalidateTransfer, useTransferDetails } from './transferQueries';

const x = dictionary.accountsExtra.receiptsTransfers;
const a = x.actions;
const tips = dictionary.tooltips;
const formTitle = dictionary.accounts.forms.transfers.form.title;

type OpenDialog = 'view' | 'attach' | 'edit' | 'cancel' | 'repeat' | null;

export type TransferItemActionProps = {
  transaction: TransferTransaction;
  // Web's snackbar. Pass the list's notice so a message outlives the row (a deleted row
  // unmounts); without it the row shows the message itself.
  onNotice?: (message: string) => void;
};

// Port of live-repo accounts/transactions/tranfers/TransferItemAction.tsx: the transfer row's
// menu (View, Attach, Edit, Delete, Cancel, Reverse Cancellation, Repeat) with web's gates.
export default function TransferItemAction({ transaction, onNotice }: TransferItemActionProps) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const { transactions, transferChanged } = useInvalidateTransfer();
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
  const canView = checkOrganizationPermission([
    PERMISSIONS.ACCOUNTS_TRANSACTIONS_READ,
    PERMISSIONS.FUND_TRANSFERS_READ,
  ]);
  // WEB-QUIRK: "today or later" compares the backend's transaction_date text with an ISO string.
  const withinDateRule =
    checkOrganizationPermission([
      PERMISSIONS.ACCOUNTS_TRANSACTIONS_BACKDATE,
      PERMISSIONS.FUND_TRANSFERS_BACKDATE,
    ]) || transaction.transaction_date >= dayjs().startOf('day').toISOString();
  const canEdit =
    checkOrganizationPermission([
      PERMISSIONS.ACCOUNTS_TRANSACTIONS_EDIT,
      PERMISSIONS.FUND_TRANSFERS_EDIT,
    ]) &&
    !!transaction.editable &&
    !transaction.cancelled_at &&
    withinDateRule;
  const canDelete =
    checkOrganizationPermission([
      PERMISSIONS.ACCOUNTS_TRANSACTIONS_DELETE,
      PERMISSIONS.FUND_TRANSFERS_DELETE,
    ]) &&
    !!transaction.editable &&
    !transaction.cancelled_at &&
    !transaction.is_reconciled &&
    withinDateRule;
  const hasCancelPermission = checkOrganizationPermission([
    PERMISSIONS.ACCOUNTS_TRANSACTIONS_CANCEL,
    PERMISSIONS.FUND_TRANSFERS_CANCEL,
  ]);
  const canCancel = !!transaction.cancellable && !transaction.is_reconciled && hasCancelPermission;
  const canReverse = !!transaction.cancelled_at && hasCancelPermission;
  // Scheduling posts automatically, so it has its own permission on top of the transfer's.
  const canRepeat =
    checkOrganizationPermission([PERMISSIONS.RECURRING_TRANSACTIONS_CREATE]) &&
    canRepeatTransaction(transaction);

  // ---- Delete and reverse cancellation ----
  const deleteTransfer = useMutation({
    mutationFn: () => fundTransfersApi.remove(transaction.id),
    onSuccess: (data) => {
      notify(data?.message);
      transferChanged({ id: transaction.id });
    },
    onError: (error) => notify(getErrorMessage(error)),
  });

  const reverseCancellation = useMutation({
    mutationFn: () => fundTransfersApi.reverseCancellation(transaction.id),
    onSuccess: (data) => {
      notify(data?.message);
      transferChanged({ id: transaction.id });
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
            disabled={deleteTransfer.isPending || reverseCancellation.isPending}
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
        <TransferDocumentDialog
          transferId={transaction.id}
          voucherNo={transaction.voucherNo}
          onClose={close}
        />
      ) : null}

      {openDialog === 'edit' ? (
        <EditTransferDialog transaction={transaction} onClose={close} onNotice={notify} />
      ) : null}

      {openDialog === 'cancel' ? (
        <CancelTransferDialog transaction={transaction} onClose={close} onDone={notify} />
      ) : null}

      {openDialog === 'repeat' ? (
        <RepeatTransactionDialog
          type="fund_transfer"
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
        attachmentable_type="fund_transfer"
        attachment_name={x.transfer.attachmentName}
        attachmentable_id={transaction.id}
      />

      <ConfirmDialog
        visible={confirm === 'delete'}
        title={a.deleteTitle}
        message={x.transfer.deleteContent}
        confirmLabel={a.yes}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          // Web hides the dialog first, then deletes.
          setConfirm(null);
          deleteTransfer.mutate();
        }}
      />

      <ConfirmDialog
        visible={confirm === 'reverse'}
        title={a.reverseTitle}
        message={x.transfer.reverseContent}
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

type EditTransferDialogProps = {
  transaction: TransferTransaction;
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Web EditTransferDialog: the transfer is fetched again before its form opens.
function EditTransferDialog({ transaction, onClose, onNotice }: EditTransferDialogProps) {
  const detailsQuery = useTransferDetails(transaction.id);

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

  return <TransferFormDialog transfer={detailsQuery.data} onClose={onClose} onNotice={onNotice} />;
}

type CancelTransferDialogProps = {
  transaction: TransferTransaction;
  onClose: () => void;
  onDone: (message?: string) => void;
};

// Web CancelTransferDialog: a reason and a cancellation date (within the user's back/post-dating
// limits) post a reversing entry for the transfer.
function CancelTransferDialog({ transaction, onClose, onDone }: CancelTransferDialogProps) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const { transferChanged } = useInvalidateTransfer();
  const [reason, setReason] = useState('');
  const [cancellationDate, setCancellationDate] = useState(() => dayjs().toISOString());
  const [notice, setNotice] = useState('');

  const canBackdate = checkOrganizationPermission([
    PERMISSIONS.ACCOUNTS_TRANSACTIONS_BACKDATE,
    PERMISSIONS.FUND_TRANSFERS_BACKDATE,
  ]);
  const canPostdate = checkOrganizationPermission([
    PERMISSIONS.ACCOUNTS_TRANSACTIONS_POSTDATE,
    PERMISSIONS.FUND_TRANSFERS_POSTDATE,
  ]);

  const cancelTransfer = useMutation({
    mutationFn: () =>
      fundTransfersApi.cancel(transaction.id, { reason, cancellation_date: cancellationDate }),
    onSuccess: (data) => {
      transferChanged({ id: transaction.id });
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
      dismissable={!cancelTransfer.isPending}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      footer={
        <>
          <Button onPress={onClose} disabled={cancelTransfer.isPending}>
            {a.close}
          </Button>
          <Button
            mode="contained"
            buttonColor={palette.error}
            loading={cancelTransfer.isPending}
            disabled={cancelTransfer.isPending || !reason.trim()}
            onPress={() => cancelTransfer.mutate()}
          >
            {x.transfer.confirmCancel}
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
