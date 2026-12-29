import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { IconButton, Menu } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import { paymentsApi } from '../../../../api/modules/accounts/transactions/payments/services';
import type { PaymentTransaction } from '../../../../api/modules/accounts/transactions/types';
import { useAuth } from '../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../components/common/ScreenState';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import AttachmentForm from '../../../filesShelf/attachments/AttachmentForm';
import UnauthorizedDialog from '../../../pos/counter/UnauthorizedDialog';
import { purchaseBillKeys } from '../../../procurement/grns/grnQueries';
import { canRepeatTransaction } from '../../recurringTransactions/recurringUtils';
import RepeatTransactionDialog from '../../recurringTransactions/RepeatTransactionDialog';
import CancelTransactionDialog from '../CancelTransactionDialog';
import { transactionKeys } from '../transactionHelpers';
import PaymentDocumentDialog from './PaymentDocumentDialog';
import PaymentFormDialog from './PaymentFormDialog';
import { fetchPaymentDetails, type PaymentDetails } from './paymentTypes';

// Port of live-repo accounts/transactions/payments/PaymentItemAction.tsx: the actions menu of a
// payment row (View, Attach, Duplicate, Edit, Delete, Cancel, Reverse Cancellation, Repeat) with
// their dialogs.

const t = dictionary.accountsExtra.transactions.paymentActions;
const tips = dictionary.tooltips;

const READ_PERMISSIONS = [PERMISSIONS.ACCOUNTS_TRANSACTIONS_READ, PERMISSIONS.PAYMENTS_READ];
const CREATE_PERMISSIONS = [PERMISSIONS.ACCOUNTS_TRANSACTIONS_CREATE, PERMISSIONS.PAYMENTS_CREATE];
const EDIT_PERMISSIONS = [PERMISSIONS.ACCOUNTS_TRANSACTIONS_EDIT, PERMISSIONS.PAYMENTS_EDIT];
const DELETE_PERMISSIONS = [PERMISSIONS.ACCOUNTS_TRANSACTIONS_DELETE, PERMISSIONS.PAYMENTS_DELETE];
const CANCEL_PERMISSIONS = [PERMISSIONS.ACCOUNTS_TRANSACTIONS_CANCEL, PERMISSIONS.PAYMENTS_CANCEL];
const BACKDATE_PERMISSIONS = [
  PERMISSIONS.ACCOUNTS_TRANSACTIONS_BACKDATE,
  PERMISSIONS.PAYMENTS_BACKDATE,
];
const POSTDATE_PERMISSIONS = [
  PERMISSIONS.ACCOUNTS_TRANSACTIONS_POSTDATE,
  PERMISSIONS.PAYMENTS_POSTDATE,
];

type OpenDialog =
  'view' | 'attach' | 'duplicate' | 'edit' | 'delete' | 'cancel' | 'reverse' | 'repeat';

type Props = {
  transaction: PaymentTransaction;
  // Success and error messages for the list's snackbar (web enqueueSnackbar).
  onNotice?: (message: string) => void;
};

export default function PaymentItemAction({ transaction, onNotice }: Props) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const [menuOpen, setMenuOpen] = useState(false);
  const [openDialog, setOpenDialog] = useState<OpenDialog | null>(null);
  const close = () => setOpenDialog(null);

  // A payment change refreshes the list, the cached vouchers and the supplier bills (they show
  // the payments linked to them).
  const invalidatePayments = () => {
    void queryClient.invalidateQueries({ queryKey: transactionKeys.all(organizationId) });
    void queryClient.invalidateQueries({
      queryKey: transactionKeys.payment(organizationId, transaction.id),
    });
    void queryClient.invalidateQueries({ queryKey: purchaseBillKeys.all(organizationId) });
  };

  // ---- Mutations ----

  const deletePayment = useMutation({
    mutationFn: () => paymentsApi.remove(transaction.id),
    onSuccess: (data) => {
      onNotice?.(data?.message ?? '');
      invalidatePayments();
    },
    onError: (error) => onNotice?.(getErrorMessage(error)),
  });

  const reverseCancellation = useMutation({
    mutationFn: () => paymentsApi.reverseCancellation(transaction.id),
    onSuccess: (data) => {
      onNotice?.(data?.message ?? '');
      invalidatePayments();
    },
    onError: (error) => onNotice?.(getErrorMessage(error)),
  });

  // ---- Menu (web menuItems) ----

  const canRead = checkOrganizationPermission(READ_PERMISSIONS);
  const canCreate = checkOrganizationPermission(CREATE_PERMISSIONS);
  const canEdit = checkOrganizationPermission(EDIT_PERMISSIONS);
  const canDelete = checkOrganizationPermission(DELETE_PERMISSIONS);
  const canCancel = checkOrganizationPermission(CANCEL_PERMISSIONS);

  // WEB-QUIRK: web compares the transaction date string with today's ISO string (not dates), so
  // the result depends on the backend's date format; kept as is.
  const withinDateRights =
    checkOrganizationPermission(BACKDATE_PERMISSIONS) ||
    transaction.transaction_date >= dayjs().startOf('date').toISOString();
  const changeable =
    !transaction.requisition_approval_id && !!transaction.editable && !transaction.cancelled_at;

  const showEdit = changeable && canEdit && withinDateRights;
  const showDelete = changeable && !transaction.is_reconciled && canDelete && withinDateRights;
  const showCancel = !!transaction.cancellable && !transaction.is_reconciled && canCancel;
  const showReverse = !!transaction.cancelled_at && canCancel;
  // Scheduling posts automatically, so it has its own permission on top of the payment's.
  const showRepeat =
    checkOrganizationPermission([PERMISSIONS.RECURRING_TRANSACTIONS_CREATE]) &&
    canRepeatTransaction(transaction);

  const run = (dialog: OpenDialog) => {
    setMenuOpen(false);
    setOpenDialog(dialog);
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
            accessibilityLabel={tips.actions}
            onPress={() => setMenuOpen(true)}
          />
        }
      >
        {canRead ? (
          <Menu.Item leadingIcon="eye-outline" title={t.view} onPress={() => run('view')} />
        ) : null}
        <Menu.Item leadingIcon="paperclip" title={t.attach} onPress={() => run('attach')} />
        {canCreate ? (
          <Menu.Item
            leadingIcon="content-copy"
            title={t.duplicate}
            onPress={() => run('duplicate')}
          />
        ) : null}
        {showEdit ? (
          <Menu.Item leadingIcon="pencil-outline" title={t.edit} onPress={() => run('edit')} />
        ) : null}
        {showDelete ? (
          <Menu.Item
            leadingIcon="delete-outline"
            title={t.delete}
            titleStyle={{ color: palette.error }}
            onPress={() => run('delete')}
          />
        ) : null}
        {showCancel ? (
          <Menu.Item
            leadingIcon="cancel"
            title={t.cancel}
            titleStyle={{ color: palette.error }}
            onPress={() => run('cancel')}
          />
        ) : null}
        {showReverse ? (
          <Menu.Item
            leadingIcon="backup-restore"
            title={t.reverseCancellation}
            onPress={() => run('reverse')}
          />
        ) : null}
        {showRepeat ? (
          <Menu.Item leadingIcon="calendar-sync" title={t.repeat} onPress={() => run('repeat')} />
        ) : null}
      </Menu>

      {openDialog === 'view' ? (
        canRead ? (
          <PaymentDocumentDialog
            paymentId={transaction.id}
            voucherNo={transaction.voucherNo}
            onClose={close}
          />
        ) : (
          <UnauthorizedDialog onDismiss={close} />
        )
      ) : null}

      <AttachmentForm
        visible={openDialog === 'attach'}
        onDismiss={() => {
          close();
          // The row's attachment count.
          void queryClient.invalidateQueries({ queryKey: transactionKeys.all(organizationId) });
        }}
        attachmentable_id={transaction.id}
        attachmentable_type="payment"
        attachment_name="Payment"
        attachment_sourceNo={transaction.voucherNo}
      />

      {openDialog === 'duplicate' ? (
        canCreate ? (
          <PaymentFormLoader
            transaction={transaction}
            isDuplicate
            onClose={close}
            onNotice={onNotice}
          />
        ) : (
          <UnauthorizedDialog onDismiss={close} />
        )
      ) : null}

      {openDialog === 'edit' ? (
        canEdit ? (
          <PaymentFormLoader transaction={transaction} onClose={close} onNotice={onNotice} />
        ) : (
          <UnauthorizedDialog onDismiss={close} />
        )
      ) : null}

      {openDialog === 'cancel' ? (
        canCancel ? (
          <CancelTransactionDialog
            voucherNo={transaction.voucherNo}
            confirmLabel={t.confirmCancel}
            backdatePermissions={BACKDATE_PERMISSIONS}
            postdatePermissions={POSTDATE_PERMISSIONS}
            cancel={(body) => paymentsApi.cancel(transaction.id, body)}
            onCancelled={invalidatePayments}
            onClose={close}
            onNotice={onNotice}
          />
        ) : (
          <UnauthorizedDialog onDismiss={close} />
        )
      ) : null}

      {openDialog === 'repeat' ? (
        <RepeatTransactionDialog
          type="payment"
          transaction={transaction}
          onClose={close}
          onNotice={onNotice}
        />
      ) : null}

      <ConfirmDialog
        visible={openDialog === 'delete'}
        title={t.deleteTitle}
        message={t.deleteContent}
        confirmLabel={t.yes}
        confirming={deletePayment.isPending}
        onCancel={close}
        onConfirm={() => {
          close();
          deletePayment.mutate();
        }}
      />
      <ConfirmDialog
        visible={openDialog === 'reverse'}
        title={t.reverseTitle}
        message={t.reverseContent}
        confirmLabel={t.yes}
        confirming={reverseCancellation.isPending}
        onCancel={close}
        onConfirm={() => {
          close();
          reverseCancellation.mutate();
        }}
      />
    </>
  );
}

// Web EditPaymentDialog / DuplicatePaymentDialog: the form opens once a fresh
// GET /accounts/payments/{id} has come back.
function PaymentFormLoader({
  transaction,
  isDuplicate = false,
  onClose,
  onNotice,
}: {
  transaction: PaymentTransaction;
  isDuplicate?: boolean;
  onClose: () => void;
  onNotice?: (message: string) => void;
}) {
  const { authOrganization } = useAuth();
  const paymentQuery = useQuery({
    queryKey: transactionKeys.payment(authOrganization?.organization.id, transaction.id),
    queryFn: () => fetchPaymentDetails(transaction.id),
    refetchOnMount: 'always',
  });

  // The form starts from the first fresh copy and keeps it (adjust state while rendering), so a
  // later refetch never resets what the user is typing.
  const [payment, setPayment] = useState<PaymentDetails | null>(null);
  if (!payment && paymentQuery.data && !paymentQuery.isFetching) {
    setPayment(paymentQuery.data);
  }

  if (!payment) {
    return (
      <FullScreenDialog
        title={transaction.voucherNo}
        closeLabel={t.close}
        onDismiss={onClose}
        loading={!paymentQuery.isError}
      >
        {paymentQuery.isError ? (
          <ErrorState error={paymentQuery.error} onRetry={() => void paymentQuery.refetch()} />
        ) : null}
      </FullScreenDialog>
    );
  }

  return (
    <PaymentFormDialog
      payment={payment}
      isDuplicate={isDuplicate}
      onClose={onClose}
      onNotice={onNotice}
    />
  );
}
