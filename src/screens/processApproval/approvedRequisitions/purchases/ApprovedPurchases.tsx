import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Button,
  Card,
  Chip,
  Dialog,
  Divider,
  IconButton,
  Menu,
  Portal,
  Text,
} from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import {
  approvedRequisitionsApi,
  type ApprovedRequisition,
} from '../../../../api/modules/processApproval/approvedRequisitions/services';
import {
  purchaseOrdersApi,
  type ApprovedPurchaseOrderRow,
} from '../../../../api/modules/procurement/purchaseOrders/services';
import { useAuth } from '../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { Loading } from '../../../../components/common/ScreenState';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import AttachmentForm from '../../../filesShelf/attachments/AttachmentForm';
import { purchaseOrderHtml } from '../../../procurement/purchaseOrders/purchaseOrderHtml';
import ApprovedPurchaseForm from './ApprovedPurchaseForm';

const t = dictionary.approvedRequisitions.purchases;

type Props = {
  approved: ApprovedRequisition;
  // ApprovedPurchaseActionTail: APPROVED_REQUISITIONS_PURCHASE and not fully ordered.
  showOrderButton: boolean;
  onNotice: (message: string) => void;
};

// Port of live-repo ApprovedPurchaseActionTail + ApprovedPurchaseListItem.
export default function ApprovedPurchases({ approved, showOrderButton, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const [ordering, setOrdering] = useState(false);

  const ordersQuery = useQuery({
    queryKey: ['processApproval', organizationId, 'approvedPurchaseOrders', approved.id],
    queryFn: () => approvedRequisitionsApi.purchaseOrders(approved.id),
  });
  const detailsQuery = useQuery({
    queryKey: ['processApproval', organizationId, 'approvedRequisitionDetails', approved.id],
    queryFn: () => approvedRequisitionsApi.details(approved.id),
    enabled: ordering,
  });

  const orders = ordersQuery.data ?? [];

  return (
    <View style={styles.wrap}>
      {showOrderButton ? (
        <Button
          mode="outlined"
          icon="cart-outline"
          style={styles.end}
          onPress={() => setOrdering(true)}
        >
          {t.order}
        </Button>
      ) : null}

      {ordersQuery.isFetching ? (
        <Loading />
      ) : ordersQuery.error ? (
        <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
          <Card.Content>
            <Text style={{ color: palette.error }}>{getErrorMessage(ordersQuery.error)}</Text>
          </Card.Content>
        </Card>
      ) : orders.length ? (
        <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
          <Card.Title title={t.title} />
          {orders.map((order) => (
            <View key={order.id}>
              <Divider />
              <OrderRow order={order} approved={approved} onNotice={onNotice} />
            </View>
          ))}
        </Card>
      ) : (
        <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
          <Card.Content>
            <Text style={{ color: palette.info }}>{t.noOrders}</Text>
          </Card.Content>
        </Card>
      )}

      {ordering && detailsQuery.isFetching ? <Loading /> : null}
      {ordering && !detailsQuery.isFetching && detailsQuery.data ? (
        <ApprovedPurchaseForm
          approvedRequisition={approved}
          approvedDetails={detailsQuery.data}
          onDismiss={() => setOrdering(false)}
          onNotice={onNotice}
        />
      ) : null}
    </View>
  );
}

function statusColor(status: string, palette: ReturnType<typeof useAppTheme>['palette']) {
  switch (status) {
    case 'Completed':
    case 'Fully Received':
    case 'Instantly Received':
      return palette.success;
    case 'Partially Received':
      return palette.warning;
    case 'Closed':
      return palette.info;
    default:
      return palette.primary;
  }
}

// One order and ApprovedPurchaseItemAction's menu.
function OrderRow({
  order,
  approved,
  onNotice,
}: {
  order: ApprovedPurchaseOrderRow;
  approved: ApprovedRequisition;
  onNotice: (message: string) => void;
}) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const organizationId = organization?.id;
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mode, setMode] = useState<'view' | 'edit' | 'attachments' | null>(null);
  const [attachmentTarget, setAttachmentTarget] = useState<'order' | 'requisition' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const canBackdate =
    checkOrganizationPermission(PERMISSIONS.PURCHASES_BACKDATE) ||
    !dayjs(order.order_date).isBefore(dayjs().startOf('day'));
  const canManagePurchase =
    checkOrganizationPermission(PERMISSIONS.APPROVED_REQUISITIONS_PURCHASE) &&
    order.status !== 'Fully Received';
  const canDelete = canManagePurchase && !order.has_payment_requisition && canBackdate;
  const canEdit = canManagePurchase && canBackdate;
  const showAmount = checkOrganizationPermission(PERMISSIONS.PURCHASES_CREATE);
  const withPrices = [
    PERMISSIONS.ACCOUNTS_REPORTS,
    PERMISSIONS.PURCHASES_CREATE,
    PERMISSIONS.APPROVED_REQUISITIONS_PURCHASE,
  ].some((permission) => checkOrganizationPermission(permission));

  const documentQuery = useQuery({
    queryKey: ['processApproval', organizationId, 'purchaseOrder', order.id],
    queryFn: () => purchaseOrdersApi.show(order.id),
    enabled: mode === 'view',
  });
  const editQuery = useQuery({
    queryKey: ['processApproval', organizationId, 'editPurchaseOrder', order.id],
    queryFn: () => purchaseOrdersApi.editComplements(order.id),
    enabled: mode === 'edit',
  });
  const detailsQuery = useQuery({
    queryKey: ['processApproval', organizationId, 'approvedRequisitionDetails', approved.id],
    queryFn: () => approvedRequisitionsApi.details(approved.id),
    enabled: mode === 'edit',
  });

  const deleteMutation = useMutation({
    mutationFn: () => purchaseOrdersApi.remove(order.id),
    onSuccess: (data) => {
      setConfirmDelete(false);
      void queryClient.invalidateQueries({
        queryKey: ['processApproval', organizationId, 'approvedPurchaseOrders'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['processApproval', organizationId, 'approvedRequisitions'],
      });
      if (data?.message) onNotice(data.message);
    },
    onError: (error) => {
      setConfirmDelete(false);
      onNotice(getErrorMessage(error));
    },
  });

  const pick = (next: typeof mode | 'delete') => {
    setMenuOpen(false);
    if (next === 'delete') setConfirmDelete(true);
    else setMode(next);
  };
  const close = () => setMode(null);
  const editLoading = editQuery.isFetching || detailsQuery.isFetching;

  return (
    <View style={styles.row}>
      <View style={styles.flex}>
        <View style={styles.rowTop}>
          <Text style={styles.bold} accessibilityHint={t.orderNo}>
            {order.orderNo}
          </Text>
          {showAmount ? (
            <Text style={styles.bold} accessibilityHint={t.amount}>
              {(order.amount + order.vat_amount).toLocaleString('en-US', {
                style: 'currency',
                currency: order.currency?.code || 'USD',
              })}
            </Text>
          ) : null}
        </View>
        <Text
          variant="bodySmall"
          style={{ color: palette.textSecondary }}
          accessibilityHint={t.date}
        >
          {readableDate(order.order_date)}
        </Text>
        <Text accessibilityHint={t.supplier}>{order.stakeholder?.name}</Text>
        <Chip
          compact
          style={[styles.chip, { backgroundColor: statusColor(order.status, palette) }]}
          textStyle={styles.chipText}
          accessibilityHint={t.status}
        >
          {order.status}
        </Chip>
      </View>

      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            size={20}
            accessibilityLabel={t.actions}
            onPress={() => setMenuOpen(true)}
          />
        }
      >
        <Menu.Item leadingIcon="eye-outline" title={t.view} onPress={() => pick('view')} />
        <Menu.Item
          leadingIcon="paperclip"
          title={t.attachments}
          onPress={() => pick('attachments')}
        />
        {canEdit ? (
          <Menu.Item leadingIcon="pencil-outline" title={t.edit} onPress={() => pick('edit')} />
        ) : null}
        {canDelete ? (
          <Menu.Item
            leadingIcon="delete-outline"
            title={t.delete}
            titleStyle={{ color: palette.error }}
            onPress={() => pick('delete')}
          />
        ) : null}
      </Menu>

      {(mode === 'view' && documentQuery.isFetching) || (mode === 'edit' && editLoading) ? (
        <Loading />
      ) : null}

      {mode === 'view' && !documentQuery.isFetching && organization ? (
        <DocumentViewer
          title={order.orderNo}
          fileName={order.orderNo}
          html={
            documentQuery.data
              ? purchaseOrderHtml(documentQuery.data, organization, withPrices)
              : null
          }
          onDismiss={close}
        />
      ) : null}
      {mode === 'edit' && !editLoading && editQuery.data ? (
        <ApprovedPurchaseForm
          order={editQuery.data}
          prevApprovedDetails={detailsQuery.data}
          onDismiss={close}
          onNotice={onNotice}
        />
      ) : null}

      {/* TabbedAttachmentsDialog: the order's own files and the requisition's (read-only). */}
      <Portal>
        <Dialog visible={mode === 'attachments' && !attachmentTarget} onDismiss={close}>
          <Dialog.Title>{t.attachmentsFor.replace('{no}', order.orderNo)}</Dialog.Title>
          <Dialog.Content style={styles.dialogButtons}>
            <Button mode="outlined" icon="paperclip" onPress={() => setAttachmentTarget('order')}>
              {t.purchaseOrderTab}
            </Button>
            <Button
              mode="outlined"
              icon="paperclip"
              onPress={() => setAttachmentTarget('requisition')}
            >
              {t.requisitionTab}
            </Button>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={close}>{t.close}</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
      <AttachmentForm
        visible={attachmentTarget === 'order'}
        onDismiss={() => setAttachmentTarget(null)}
        attachmentable_type="purchase_order"
        attachmentable_id={order.id}
        attachment_sourceNo={order.orderNo}
      />
      <AttachmentForm
        visible={attachmentTarget === 'requisition'}
        onDismiss={() => setAttachmentTarget(null)}
        attachmentable_type="requisition"
        attachmentable_id={approved.requisition.id}
        attachment_sourceNo={approved.requisition.requisitionNo}
        readOnly
      />

      <ConfirmDialog
        visible={confirmDelete}
        title={t.deleteTitle}
        message={t.deleteMessage}
        confirming={deleteMutation.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => deleteMutation.mutate()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  end: { alignSelf: 'flex-end' },
  flex: { flex: 1, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 4 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  bold: { fontFamily: fonts.semiBold },
  chip: { alignSelf: 'flex-start' },
  chipText: { color: '#fff' },
  dialogButtons: { gap: 10 },
});
