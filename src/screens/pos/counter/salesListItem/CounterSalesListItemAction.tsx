import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import { posSalesApi } from '../../../../api/modules/pos/sales/services';
import type { SalesOrder } from '../../../../api/modules/pos/sales/types';
import { useAuth } from '../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../components/common/ScreenState';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import AttachmentForm from '../../../filesShelf/attachments/AttachmentForm';
import { useCounter } from '../CounterProvider';
import { counterKeys, useSaleDetails } from '../counterQueries';
import { SaleDialogForm } from '../saleForm/SaleDialogForm';
import SaleReceiptDialog from '../saleReceipt/SaleReceiptDialog';
import UnauthorizedDialog from '../UnauthorizedDialog';
import SaleDocumentDialog from './SaleDocumentDialog';

const t = dictionary.posExtra.counter.actions;

type OpenDialog = 'receipt' | 'document' | 'attachments' | 'edit' | null;

// Web EditSales: the form opens with the sale fetched again (GET /pos/sale/{id}).
function EditSale({
  saleId,
  saleNo,
  onClose,
  onNotice,
}: {
  saleId: number;
  saleNo: string;
  onClose: () => void;
  onNotice: (message: string) => void;
}) {
  const saleQuery = useSaleDetails(saleId);
  const sale = saleQuery.isFetching ? undefined : saleQuery.data;

  if (sale) return <SaleDialogForm sale={sale} onClose={onClose} onNotice={onNotice} />;

  return (
    <FullScreenDialog
      title={format(t.edit, { saleNo })}
      closeLabel={dictionary.posExtra.counter.access.close}
      onDismiss={onClose}
      loading={saleQuery.isFetching}
    >
      {saleQuery.isError ? (
        <ErrorState error={saleQuery.error} onRetry={() => void saleQuery.refetch()} />
      ) : null}
    </FullScreenDialog>
  );
}

type Props = {
  sale: SalesOrder;
  onNotice: (message: string) => void;
};

// Port of live-repo pos/counter/salesListItem/CounterSalesListItemAction.tsx: receipt, view,
// attachments, edit and delete, each with web's permission and status rules. Its MUI dialogs
// become full-screen modals; tooltips become accessibility labels.
export default function CounterSalesListItemAction({ sale, onNotice }: Props) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const organizationId = organization?.id;
  // Read here, outside the dialogs' portals, which sit above the counter provider.
  const { activeCounter } = useCounter();
  const [openDialog, setOpenDialog] = useState<OpenDialog>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const saleId = Number(sale.id);
  const closeDialog = () => setOpenDialog(null);

  // ---- Delete (web deleteSale) ----
  const deleteSale = useMutation({
    mutationFn: () => posSalesApi.remove(saleId),
    onSuccess: (data) => {
      onNotice(data?.message || t.deleted);
      void queryClient.invalidateQueries({ queryKey: counterKeys.counterSales(organizationId) });
    },
    onError: (error) => onNotice(getErrorMessage(error)),
  });

  // ---- Which actions the row offers (web conditions, in web order) ----
  const fulfilment =
    sale.status === 'Partially Fulfilled' ||
    sale.status === 'Fulfilled' ||
    sale.status === 'Over Fulfilled';

  const canReceipt =
    checkOrganizationPermission(PERMISSIONS.SALES_CREATE) &&
    (!!sale.vfd_receipt ||
      (!sale.is_invoiced &&
        ((!!sale.is_instant_sale && sale.status === 'Complete') ||
          ((sale.status === 'Ordered' || fulfilment) && sale.is_fully_paid))));

  const canEdit =
    activeCounter?.id !== 'all' &&
    checkOrganizationPermission(PERMISSIONS.SALES_EDIT) &&
    !sale.vfd_receipt &&
    !sale.is_invoiced;

  const canDelete =
    checkOrganizationPermission(PERMISSIONS.SALES_DELETE) &&
    (checkOrganizationPermission(PERMISSIONS.SALES_BACKDATE) ||
      // WEB-QUIRK: compares the backend's transaction_date string with today's start as a
      // UTC ISO string (a plain string comparison, kept as on web).
      sale.transaction_date >= dayjs().startOf('date').toISOString() ||
      sale.status === 'Pending' ||
      sale.status === 'Ordered') &&
    !sale.vfd_receipt &&
    !sale.is_invoiced &&
    !fulfilment;

  const action = (icon: string, label: string, onPress: () => void, color?: string) => (
    <IconButton
      key={icon}
      icon={icon}
      iconColor={color ?? palette.textSecondary}
      accessibilityLabel={label}
      onPress={onPress}
    />
  );

  return (
    <View style={styles.row}>
      {canReceipt
        ? action('receipt-text-outline', format(t.receipt, { saleNo: sale.saleNo }), () =>
            setOpenDialog('receipt')
          )
        : null}
      {action('eye-outline', format(t.view, { saleNo: sale.saleNo }), () =>
        setOpenDialog('document')
      )}
      {action('paperclip', format(t.attachments, { saleNo: sale.saleNo }), () =>
        setOpenDialog('attachments')
      )}
      {canEdit
        ? action('pencil-outline', format(t.edit, { saleNo: sale.saleNo }), () =>
            setOpenDialog('edit')
          )
        : null}
      {canDelete
        ? action(
            'delete-outline',
            format(t.delete, { saleNo: sale.saleNo }),
            () => setConfirmDelete(true),
            palette.error
          )
        : null}

      {/* Dialogs (each re-checks its permission like web) */}
      {openDialog === 'edit' ? (
        checkOrganizationPermission([PERMISSIONS.SALES_EDIT]) ? (
          <EditSale
            saleId={saleId}
            saleNo={sale.saleNo}
            onClose={closeDialog}
            onNotice={onNotice}
          />
        ) : (
          <UnauthorizedDialog onDismiss={closeDialog} />
        )
      ) : null}

      {openDialog === 'document' && organization ? (
        checkOrganizationPermission(PERMISSIONS.SALES_READ) ? (
          <SaleDocumentDialog
            saleId={saleId}
            saleNo={sale.saleNo}
            organization={organization}
            onClose={closeDialog}
          />
        ) : (
          <UnauthorizedDialog onDismiss={closeDialog} />
        )
      ) : null}

      <AttachmentForm
        visible={openDialog === 'attachments'}
        onDismiss={closeDialog}
        attachment_sourceNo={sale.saleNo}
        attachmentable_type="sale"
        attachment_name="Sale"
        attachmentable_id={saleId}
      />

      {openDialog === 'receipt' && organization ? (
        checkOrganizationPermission(PERMISSIONS.SALES_CREATE) ? (
          <SaleReceiptDialog
            saleId={saleId}
            saleNo={sale.saleNo}
            organization={organization}
            onClose={closeDialog}
          />
        ) : (
          <UnauthorizedDialog onDismiss={closeDialog} />
        )
      ) : null}

      <ConfirmDialog
        visible={confirmDelete}
        title={t.deleteTitle}
        message={t.deleteMessage}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          deleteSale.mutate();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end' },
});
