import { useMutation, useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Badge, IconButton } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import {
  purchaseOrdersApi,
  type PurchaseOrder,
} from '../../../../api/modules/procurement/purchaseOrders/services';
import { useAuth } from '../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../components/common/ScreenState';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { useInvalidateReceipts } from '../../grns/grnQueries';
import { PurchaseBillFormDialog } from '../../grns/PurchaseBillFormDialog';
import PurchaseOrderDialogForm from '../purchaseOrderForm/PurchaseOrderDialogForm';
import { purchaseOrderKeys } from '../purchaseOrderQueries';
import { PurchaseOrderReceiveForm } from '../receive/PurchaseOrderReceiveForm';
import CloseOrReopenForm from './CloseOrReopenForm';
import PurchaseGrnsReportDialog from './PurchaseGrnsReportDialog';
import PurchaseOrderDocumentDialog from './PurchaseOrderDocumentDialog';

const t = dictionary.procurementExtra.purchases;
const dialogTitles = dictionary.procurement.forms.purchases.orderDialog;

type OpenDialog = 'edit' | 'grnsReport' | 'document' | 'receive' | 'close' | 'reopen' | 'bill';

// Web EditPurchaseOrdeDialog: GET /purchase_orders/{id}/edit, then the order form. The form
// mounts once with fresh values (web waits for the fetch on every open).
function EditPurchaseOrderDialog({
  order,
  onClose,
  onNotice,
}: {
  order: PurchaseOrder;
  onClose: () => void;
  onNotice: (message: string) => void;
}) {
  const { authOrganization } = useAuth();
  const editQuery = useQuery({
    queryKey: purchaseOrderKeys.edit(authOrganization?.organization.id, order.id),
    queryFn: () => purchaseOrdersApi.editComplements(order.id),
    staleTime: 0,
    gcTime: 0,
  });

  if (editQuery.data) {
    return <PurchaseOrderDialogForm order={editQuery.data} onClose={onClose} onNotice={onNotice} />;
  }

  return (
    <FullScreenDialog
      title={format(dialogTitles.titles.edit, { orderNo: order.orderNo })}
      closeLabel={dialogTitles.buttons.cancel}
      onDismiss={onClose}
      loading={editQuery.isPending}
    >
      {editQuery.isError ? (
        <ErrorState error={editQuery.error} onRetry={() => void editQuery.refetch()} />
      ) : null}
    </FullScreenDialog>
  );
}

type Props = {
  order: PurchaseOrder;
  // The attachments dialog belongs to the list item (its paperclip opens it too).
  onAttachments: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo purchases/listItem/PurchaseOrderListItemAction.jsx: Delete, Re-Open, Close,
// GRNs Report, Attachments, Edit, Receive, Create Purchase Bill and View, with their dialogs.
export default function PurchaseOrderListItemAction({ order, onAttachments, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const invalidateReceipts = useInvalidateReceipts();
  const [openDialog, setOpenDialog] = useState<OpenDialog | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const close = () => setOpenDialog(null);

  const status = order.status;
  const attachmentsCount =
    (order.attachments_count || 0) + (order.requisition_attachments_count || 0);
  // WEB-QUIRK: web compares the order date text with today's ISO string, so the result depends
  // on the backend's date format.
  const withinDateWindow =
    checkOrganizationPermission(PERMISSIONS.PURCHASES_BACKDATE) ||
    String(order.order_date) >= dayjs().startOf('date').toISOString();
  const changeableStatus =
    status === 'Pending' || status === 'Instantly Received' || status === 'Completed';

  const canDelete =
    !order.has_payment_requisition &&
    withinDateWindow &&
    !order.requisition_approval_id &&
    checkOrganizationPermission(PERMISSIONS.PURCHASES_DELETE) &&
    changeableStatus;
  const canEdit =
    withinDateWindow &&
    !order.requisition_approval_id &&
    checkOrganizationPermission(PERMISSIONS.PURCHASES_EDIT) &&
    changeableStatus;
  const canReopen = checkOrganizationPermission(PERMISSIONS.PURCHASES_EDIT) && status === 'Closed';
  const canClose = checkOrganizationPermission(PERMISSIONS.PURCHASES_EDIT) && status !== 'Closed';
  const canReceive =
    (status === 'Pending' || status === 'Partially Received') &&
    checkOrganizationPermission(PERMISSIONS.PURCHASES_RECEIVE);
  const canBill =
    !!organization?.settings?.defer_grn_billing &&
    !order.billed &&
    Number(order.unbilled_amount) > 0 &&
    checkOrganizationPermission(PERMISSIONS.SUPPLIER_BILLS_CREATE);

  // ---------- mutation ----------
  // Web deleteSale. Deleting an instantly received order also removes its GRN and stock, so the
  // receipt queries refresh with the orders.
  const deleteOrder = useMutation({
    mutationFn: () => purchaseOrdersApi.remove(order.id),
    onSuccess: (data) => {
      onNotice(data?.message || t.messages.deleted);
      invalidateReceipts();
    },
    onError: (error) => onNotice(getErrorMessage(error)),
  });

  const action = (icon: string, label: string, onPress: () => void, color?: string) => (
    <IconButton
      key={icon}
      icon={icon}
      iconColor={color}
      accessibilityLabel={label}
      onPress={onPress}
    />
  );
  const orderNo = { orderNo: order.orderNo };

  return (
    <>
      <View style={styles.actions}>
        {canDelete
          ? action(
              'delete-outline',
              format(t.actions.delete, orderNo),
              () => setConfirmDelete(true),
              palette.error
            )
          : null}
        {canReopen
          ? action('restore', format(t.actions.reopen, orderNo), () => setOpenDialog('reopen'))
          : null}
        {canClose
          ? action(
              'close-circle-outline',
              format(t.actions.close, orderNo),
              () => setOpenDialog('close'),
              palette.info
            )
          : null}
        {action('format-list-checks', format(t.actions.grnsReport, orderNo), () =>
          setOpenDialog('grnsReport')
        )}
        <View>
          {action('paperclip', format(t.actions.attachments, orderNo), onAttachments)}
          {attachmentsCount > 0 ? (
            <Badge size={18} style={[styles.badge, { backgroundColor: palette.info }]}>
              {attachmentsCount}
            </Badge>
          ) : null}
        </View>
        {canEdit
          ? action('pencil-outline', format(t.actions.edit, orderNo), () => setOpenDialog('edit'))
          : null}
        {canReceive
          ? action('clipboard-check-outline', format(t.actions.receive, orderNo), () =>
              setOpenDialog('receive')
            )
          : null}
        {canBill
          ? action('receipt-text-outline', format(t.actions.bill, orderNo), () =>
              setOpenDialog('bill')
            )
          : null}
        {action('eye-outline', format(t.actions.view, orderNo), () => setOpenDialog('document'))}
      </View>

      <ConfirmDialog
        visible={confirmDelete}
        title={t.deleteDialog.title}
        message={t.deleteDialog.message}
        confirmLabel={t.deleteDialog.yes}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          deleteOrder.mutate();
        }}
      />

      {openDialog === 'edit' ? (
        <EditPurchaseOrderDialog order={order} onClose={close} onNotice={onNotice} />
      ) : null}
      {openDialog === 'grnsReport' ? (
        <PurchaseGrnsReportDialog order={order} onDismiss={close} />
      ) : null}
      {openDialog === 'document' ? (
        <PurchaseOrderDocumentDialog order={order} onDismiss={close} />
      ) : null}
      {openDialog === 'receive' ? (
        <PurchaseOrderReceiveForm order={order} onClose={close} onNotice={onNotice} />
      ) : null}
      {openDialog === 'close' || openDialog === 'reopen' ? (
        <CloseOrReopenForm
          order={order}
          isReOpen={openDialog === 'reopen'}
          onClose={close}
          onNotice={onNotice}
        />
      ) : null}
      {openDialog === 'bill' ? (
        <PurchaseBillFormDialog order={order} onClose={close} onNotice={onNotice} />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end' },
  badge: { position: 'absolute', top: 4, right: 2 },
});
