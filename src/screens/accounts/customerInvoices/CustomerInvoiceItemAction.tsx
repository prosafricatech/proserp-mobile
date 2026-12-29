import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton, Menu, Text, TextInput } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  customerInvoicesApi,
  type CustomerInvoice,
} from '../../../api/modules/accounts/customerInvoices/services';
import { fuelVoucherInvoicesApi } from '../../../api/modules/fuelStations/fuelVoucherInvoices/services';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import FullScreenDialog from '../../../components/common/FullScreenDialog';
import DateTimeInput from '../../../components/form/DateTimeInput';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import ReportNotice from '../../pos/reports/shared/ReportNotice';
import CustomerInvoiceDetailsDialog from './CustomerInvoiceDetailsDialog';
import { customerInvoiceKeys } from './customerInvoiceQueries';
import FuelVoucherInvoiceDetailsDialog from './FuelVoucherInvoiceDetailsDialog';

const t = dictionary.accountsExtra.billsInvoices.customerInvoices;
const common = dictionary.accountsExtra.billsInvoices.common;
const tips = dictionary.tooltips;

type Notice = (message: string) => void;

// Cancelling reverses the invoice's revenue and VAT with offsetting entries dated on the
// cancellation date; the invoice itself stays on record.
function CancelInvoiceDialog({
  invoice,
  onClose,
  onNotice,
}: {
  invoice: CustomerInvoice;
  onClose: () => void;
  onNotice: Notice;
}) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const { checkOrganizationPermission, authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const [reason, setReason] = useState('');
  const [cancellationDate, setCancellationDate] = useState(() => dayjs().toISOString());
  const [notice, setNotice] = useState('');

  const canBackdate = checkOrganizationPermission(PERMISSIONS.ACCOUNTS_TRANSACTIONS_BACKDATE);
  const canPostdate = checkOrganizationPermission(PERMISSIONS.ACCOUNTS_TRANSACTIONS_POSTDATE);

  const cancelInvoice = useMutation({
    mutationFn: (vars: { reason: string; cancellation_date: string }) =>
      customerInvoicesApi.cancel(invoice.id, vars),
    onSuccess: (data) => {
      if (data?.message) onNotice(data.message);
      void queryClient.invalidateQueries({ queryKey: customerInvoiceKeys.all(organization?.id) });
      onClose();
    },
    onError: (error) => setNotice(getErrorMessage(error, t.cancelFailed)),
  });

  return (
    <FullScreenDialog
      title={format(t.cancelTitle, { invoiceNo: invoice.invoiceNo })}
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
            loading={cancelInvoice.isPending}
            disabled={!reason.trim() || cancelInvoice.isPending}
            onPress={() => cancelInvoice.mutate({ reason, cancellation_date: cancellationDate })}
          >
            {t.cancelInvoice}
          </Button>
        </>
      }
    >
      <ReportNotice
        message={
          invoice.source?.type === 'ProjectPaymentClaim'
            ? format(t.cancelInfoClaim, { claim: invoice.source.no ?? t.theClaim })
            : t.cancelInfo
        }
      />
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
          canBackdate ? organization?.recording_start_date : dayjs().startOf('day').toISOString()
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

type OpenDialog = 'details' | 'cancel' | 'delete';

// Port of live-repo accounts/customerInvoices/CustomerInvoiceItemAction.tsx: View, Mark /
// Unmark as Paid, Cancel / Reverse Cancellation and (Fuel Voucher invoices) Delete.
export default function CustomerInvoiceItemAction({
  invoice,
  onNotice,
}: {
  invoice: CustomerInvoice;
  onNotice: Notice;
}) {
  const queryClient = useQueryClient();
  const { authOrganization, checkOrganizationPermission, organizationHasSubscribed } = useAuth();
  const organizationId = authOrganization?.organization?.id;
  const [menuOpen, setMenuOpen] = useState(false);
  const [openDialog, setOpenDialog] = useState<OpenDialog | null>(null);

  const onSettled = () =>
    queryClient.invalidateQueries({ queryKey: customerInvoiceKeys.all(organizationId) });
  const succeed = (data?: { message?: string }) => {
    if (data?.message) onNotice(data.message);
    void onSettled();
  };

  // Fuel Voucher invoices share this list but have their own endpoints.
  const isFuelVoucherInvoice = invoice.kind === 'fuel_voucher_invoice';

  // ---- Mutations ---------------------------------------------------------------------------

  const markPaidMutation = useMutation({
    mutationFn: isFuelVoucherInvoice
      ? customerInvoicesApi.markFuelVoucherInvoicePaid
      : customerInvoicesApi.markPaid,
    onSuccess: succeed,
    onError: (error) => onNotice(getErrorMessage(error, t.markPaidFailed)),
  });

  const unmarkPaidMutation = useMutation({
    mutationFn: isFuelVoucherInvoice
      ? customerInvoicesApi.unmarkFuelVoucherInvoicePaid
      : customerInvoicesApi.unmarkPaid,
    onSuccess: succeed,
    onError: (error) => onNotice(getErrorMessage(error, t.unmarkFailed)),
  });

  const reverseCancellationMutation = useMutation({
    mutationFn: customerInvoicesApi.reverseCancellation,
    onSuccess: succeed,
    onError: (error) => onNotice(getErrorMessage(error, common.reverseFailed)),
  });

  const deleteFuelInvoiceMutation = useMutation({
    mutationFn: fuelVoucherInvoicesApi.remove,
    onSuccess: () => {
      onNotice(t.fuelInvoiceDeleted);
      setOpenDialog(null);
      void onSettled();
    },
    onError: (error) => {
      setOpenDialog(null);
      onNotice(getErrorMessage(error, t.deleteFailed));
    },
  });

  // ---- Permissions -------------------------------------------------------------------------

  const canEdit = checkOrganizationPermission(PERMISSIONS.ACCOUNTS_TRANSACTIONS_CREATE);
  const canCancel = checkOrganizationPermission(PERMISSIONS.ACCOUNTS_TRANSACTIONS_CANCEL);
  const isCancelled = !!invoice.cancelled_at;
  // Fuel Voucher invoices are raised and removed with the same access as the fuel reports, but
  // once a receipt is linked to one it is part of the payment record and stays.
  const canDeleteFuelInvoice =
    isFuelVoucherInvoice &&
    !invoice.has_receipts &&
    organizationHasSubscribed(MODULES.FUEL_STATION) &&
    checkOrganizationPermission([PERMISSIONS.STORES_REPORTS, PERMISSIONS.FUEL_STATIONS_REPORTS]);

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
        {canEdit && !isCancelled && !invoice.manually_paid_at ? (
          <Menu.Item
            leadingIcon="check-circle-outline"
            title={tips.markAsPaid}
            disabled={markPaidMutation.isPending}
            onPress={() => run(() => markPaidMutation.mutate(invoice.id))}
          />
        ) : null}
        {canEdit && !isCancelled && !!invoice.manually_paid_at ? (
          <Menu.Item
            leadingIcon="minus-circle-outline"
            title={t.unmarkAsPaid}
            disabled={unmarkPaidMutation.isPending}
            onPress={() => run(() => unmarkPaidMutation.mutate(invoice.id))}
          />
        ) : null}
        {/* Fuel Voucher invoices have no cancel: they are deleted and their vouchers re-invoiced. */}
        {canCancel && !isFuelVoucherInvoice && !isCancelled && invoice.cancellable !== false ? (
          <Menu.Item
            leadingIcon="cancel"
            title={tips.cancel}
            onPress={() => run(() => setOpenDialog('cancel'))}
          />
        ) : null}
        {canCancel && !isFuelVoucherInvoice && isCancelled ? (
          <Menu.Item
            leadingIcon="restore"
            title={tips.reverseCancellation}
            disabled={reverseCancellationMutation.isPending}
            onPress={() => run(() => reverseCancellationMutation.mutate(invoice.id))}
          />
        ) : null}
        {canDeleteFuelInvoice ? (
          <Menu.Item
            leadingIcon="delete-outline"
            title={tips.delete}
            onPress={() => run(() => setOpenDialog('delete'))}
          />
        ) : null}
      </Menu>

      {openDialog === 'details' && !isFuelVoucherInvoice ? (
        <CustomerInvoiceDetailsDialog id={invoice.id} onDismiss={() => setOpenDialog(null)} />
      ) : null}
      {openDialog === 'details' && isFuelVoucherInvoice ? (
        <FuelVoucherInvoiceDetailsDialog id={invoice.id} onDismiss={() => setOpenDialog(null)} />
      ) : null}
      {openDialog === 'cancel' ? (
        <CancelInvoiceDialog
          invoice={invoice}
          onClose={() => setOpenDialog(null)}
          onNotice={onNotice}
        />
      ) : null}
      {/* Web window.confirm. */}
      <ConfirmDialog
        visible={openDialog === 'delete'}
        title={tips.delete}
        message={format(t.deleteConfirm, { invoiceNo: invoice.invoiceNo })}
        confirmLabel={tips.delete}
        confirming={deleteFuelInvoiceMutation.isPending}
        onCancel={() => setOpenDialog(null)}
        onConfirm={() => deleteFuelInvoiceMutation.mutate(invoice.id)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
  reason: { minHeight: 64 },
});
