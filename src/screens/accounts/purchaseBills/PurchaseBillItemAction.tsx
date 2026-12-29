import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton, Menu, Text, TextInput } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  purchaseBillsApi,
  type PurchaseBill,
} from '../../../api/modules/procurement/purchaseBills/services';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import FullScreenDialog from '../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../components/common/ScreenState';
import DateTimeInput from '../../../components/form/DateTimeInput';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { grnKeys, purchaseBillKeys } from '../../procurement/grns/grnQueries';
import { PurchaseBillFormDialog } from '../../procurement/grns/PurchaseBillFormDialog';
import PurchaseBillDetailsDialog from './PurchaseBillDetailsDialog';

const t = dictionary.accountsExtra.billsInvoices.supplierBills;
const common = dictionary.accountsExtra.billsInvoices.common;
const tips = dictionary.tooltips;

type Notice = (message: string) => void;

// What a bill's cancellation (or its reversal) changes: the bills, the GRNs of an order (their
// billed state) and the purchase orders (web 'purchase-bills', 'purchase-bill-details',
// 'purchaseOrderGrns' and 'purchaseOrders').
function useInvalidateBillCancellation() {
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization?.id;
  return () => {
    void queryClient.invalidateQueries({ queryKey: purchaseBillKeys.all(organizationId) });
    void queryClient.invalidateQueries({ queryKey: [...grnKeys.all(organizationId), 'order'] });
    void queryClient.invalidateQueries({
      queryKey: ['procurement', organizationId, 'purchaseOrders'],
    });
  };
}

// Cancelling reverses the bill's journals with offsetting entries dated on the cancellation
// date; the bill itself stays on record.
function CancelBillDialog({
  purchaseBill,
  onClose,
  onNotice,
}: {
  purchaseBill: PurchaseBill;
  onClose: () => void;
  onNotice: Notice;
}) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission, authOrganization } = useAuth();
  const invalidate = useInvalidateBillCancellation();
  const [reason, setReason] = useState('');
  const [cancellationDate, setCancellationDate] = useState(() => dayjs().toISOString());
  const [notice, setNotice] = useState('');

  const canBackdate = checkOrganizationPermission([
    PERMISSIONS.ACCOUNTS_TRANSACTIONS_BACKDATE,
    PERMISSIONS.PURCHASES_BACKDATE,
  ]);
  const canPostdate = checkOrganizationPermission([
    PERMISSIONS.ACCOUNTS_TRANSACTIONS_POSTDATE,
    PERMISSIONS.PURCHASES_POSTDATE,
  ]);

  const cancelBill = useMutation({
    mutationFn: (vars: { reason: string; cancellation_date: string }) =>
      purchaseBillsApi.cancel(purchaseBill.id, vars),
    onSuccess: (data) => {
      if (data?.message) onNotice(data.message);
      invalidate();
      onClose();
    },
    onError: (error) => setNotice(getErrorMessage(error, t.cancelFailed)),
  });

  return (
    <FullScreenDialog
      title={format(t.cancelTitle, { invoiceNo: purchaseBill.invoiceNo })}
      closeLabel={common.close}
      onDismiss={onClose}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      footer={
        <>
          <Button onPress={onClose}>{common.close}</Button>
          <Button
            mode="contained"
            buttonColor={palette.error}
            loading={cancelBill.isPending}
            disabled={!reason.trim() || cancelBill.isPending}
            onPress={() => cancelBill.mutate({ reason, cancellation_date: cancellationDate })}
          >
            {t.cancelBill}
          </Button>
        </>
      }
    >
      <View>
        <Text style={[styles.label, { color: palette.textSecondary }]}>
          {common.reasonForCancellation}
        </Text>
        <TextInput
          mode="outlined"
          multiline
          numberOfLines={2}
          value={reason}
          onChangeText={setReason}
          accessibilityLabel={common.reasonForCancellation}
          outlineStyle={styles.outline}
          outlineColor={palette.divider}
          activeOutlineColor={palette.primary}
          textColor={palette.textPrimary}
          style={[styles.reason, { backgroundColor: palette.paper }]}
        />
      </View>
      <DateTimeInput
        label={common.cancellationDate}
        value={cancellationDate}
        minDate={
          canBackdate
            ? authOrganization?.organization?.recording_start_date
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

// Web opens the bill form only once a fresh GET /purchase-bills/{id} has come back (it waits
// out the refetch of a cached bill), then edits the bill against its own GRN or order.
function EditPurchaseBillDialog({
  purchaseBill,
  onClose,
  onNotice,
}: {
  purchaseBill: PurchaseBill;
  onClose: () => void;
  onNotice: Notice;
}) {
  const { authOrganization } = useAuth();
  const billQuery = useQuery({
    queryKey: purchaseBillKeys.details(authOrganization?.organization?.id, purchaseBill.id),
    queryFn: () => purchaseBillsApi.details(purchaseBill.id),
    // The app's default staleTime would skip the fresh fetch the form waits for.
    refetchOnMount: 'always',
  });
  // Kept once loaded, so a later refetch does not reset the open form.
  const [editableBill, setEditableBill] = useState<PurchaseBill | null>(null);
  if (!editableBill && billQuery.data && billQuery.isFetchedAfterMount && !billQuery.isFetching) {
    setEditableBill(billQuery.data);
  }

  if (editableBill) {
    const source = editableBill.source;
    return (
      <PurchaseBillFormDialog
        grn={source?.grnNo ? { id: source.id, grnNo: source.grnNo } : undefined}
        order={source?.orderNo ? { id: source.id, orderNo: source.orderNo } : undefined}
        existingBill={editableBill}
        onClose={onClose}
        onNotice={onNotice}
      />
    );
  }

  return (
    <FullScreenDialog
      title={purchaseBill.invoiceNo}
      closeLabel={common.close}
      onDismiss={onClose}
      loading={!billQuery.isError}
    >
      {billQuery.isError ? (
        <ErrorState error={billQuery.error} onRetry={() => void billQuery.refetch()} />
      ) : null}
    </FullScreenDialog>
  );
}

type OpenDialog = 'details' | 'edit' | 'cancel' | 'delete';

// Port of live-repo accounts/purchaseBills/PurchaseBillItemAction.tsx: View, Edit, Cancel /
// Reverse Cancellation and Delete, with their dialogs.
export default function PurchaseBillItemAction({
  purchaseBill,
  onNotice,
}: {
  purchaseBill: PurchaseBill;
  onNotice: Notice;
}) {
  const queryClient = useQueryClient();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization?.id;
  const invalidateCancellation = useInvalidateBillCancellation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [openDialog, setOpenDialog] = useState<OpenDialog | null>(null);
  const close = () => setOpenDialog(null);

  // ---- Mutations ---------------------------------------------------------------------------

  const deleteMutation = useMutation({
    mutationFn: purchaseBillsApi.remove,
    onSuccess: (data) => {
      if (data?.message) onNotice(data.message);
      close();
      void queryClient.invalidateQueries({ queryKey: purchaseBillKeys.all(organizationId) });
    },
    onError: (error) => {
      close();
      onNotice(getErrorMessage(error, t.deleteFailed));
    },
  });

  const reverseCancellation = useMutation({
    mutationFn: purchaseBillsApi.reverseCancellation,
    onSuccess: (data) => {
      if (data?.message) onNotice(data.message);
      invalidateCancellation();
    },
    onError: (error) => onNotice(getErrorMessage(error, common.reverseFailed)),
  });

  // ---- Permissions -------------------------------------------------------------------------

  const canEdit = checkOrganizationPermission(PERMISSIONS.SUPPLIER_BILLS_EDIT);
  const canCancel = checkOrganizationPermission(PERMISSIONS.SUPPLIER_BILLS_CANCEL);
  const canDelete = checkOrganizationPermission(PERMISSIONS.SUPPLIER_BILLS_DELETE);
  const isCancelled = !!purchaseBill.cancelled_at;

  const run = (action: () => void) => {
    setMenuOpen(false);
    action();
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
        <Menu.Item
          leadingIcon="eye-outline"
          title={tips.view}
          onPress={() => run(() => setOpenDialog('details'))}
        />
        {canEdit && !isCancelled ? (
          <Menu.Item
            leadingIcon="pencil-outline"
            title={tips.edit}
            onPress={() => run(() => setOpenDialog('edit'))}
          />
        ) : null}
        {canCancel && purchaseBill.cancellable !== false && !isCancelled ? (
          <Menu.Item
            leadingIcon="cancel"
            title={tips.cancel}
            onPress={() => run(() => setOpenDialog('cancel'))}
          />
        ) : null}
        {canCancel && isCancelled ? (
          <Menu.Item
            leadingIcon="restore"
            title={tips.reverseCancellation}
            disabled={reverseCancellation.isPending}
            onPress={() => run(() => reverseCancellation.mutate(purchaseBill.id))}
          />
        ) : null}
        {canDelete && !isCancelled ? (
          <Menu.Item
            leadingIcon="delete-outline"
            title={tips.delete}
            onPress={() => run(() => setOpenDialog('delete'))}
          />
        ) : null}
      </Menu>

      {openDialog === 'details' ? (
        <PurchaseBillDetailsDialog id={purchaseBill.id} onDismiss={close} />
      ) : null}
      {openDialog === 'edit' ? (
        <EditPurchaseBillDialog purchaseBill={purchaseBill} onClose={close} onNotice={onNotice} />
      ) : null}
      {openDialog === 'cancel' ? (
        <CancelBillDialog purchaseBill={purchaseBill} onClose={close} onNotice={onNotice} />
      ) : null}
      <ConfirmDialog
        visible={openDialog === 'delete'}
        title={t.deleteTitle}
        message={format(t.deleteMessage, { invoiceNo: purchaseBill.invoiceNo })}
        confirmLabel={common.yes}
        confirming={deleteMutation.isPending}
        onCancel={close}
        onConfirm={() => deleteMutation.mutate(purchaseBill.id)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
  reason: { minHeight: 64 },
});
