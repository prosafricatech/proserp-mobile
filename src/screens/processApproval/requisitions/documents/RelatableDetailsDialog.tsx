import { useQuery } from '@tanstack/react-query';
import React, { useRef } from 'react';
import type { KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';
import { Button } from 'react-native-paper';
import { purchaseBillsApi } from '../../../../api/modules/procurement/purchaseBills/services';
import { purchaseOrdersApi } from '../../../../api/modules/procurement/purchaseOrders/services';
import { useAuth } from '../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../components/common/ScreenState';
import { dictionary } from '../../../../i18n';
import PurchaseBillOnScreenPreview from '../../../accounts/purchaseBills/PurchaseBillOnScreenPreview';
import { purchaseBillKeys } from '../../../procurement/grns/grnQueries';
import PurchaseOrderOnScreenPreview from '../../../procurement/purchases/PurchaseOrderOnScreenPreview';
import { purchaseOrderKeys } from '../../../procurement/purchases/purchaseOrderQueries';
import CertificatePreviewDialog from '../../../projectManagement/projects/profile/subcontracts/tabs/certificatesTab/preview/CertificatePreviewDialog';

// Port of FetchRelatableDetails in live-repo processApproval (RequisitionsOnScreen,
// requisitions/form/RequisitionLedgerItemRow, listItem/tabs/ApprovalOnScreen and
// listItem/tabs/form/ApprovalRequisitionLedgerItem) and of listItem/tabs/form/RelatableOrderDetails:
// the purchase order, subcontract certificate or bill a requisition line relates to, on screen
// with a Close button. Web offers no PDF here, unlike the orders and bills lists.

export type RelatableKind = 'order' | 'certificate' | 'bill';

const close = dictionary.processApproval.form.common.close;

// The dialog body's top padding, added to offsets measured inside the bill preview.
const CONTENT_PADDING = 16;

type Props = {
  kind: RelatableKind;
  id: number;
  onClose: () => void;
};

export default function RelatableDetailsDialog({ kind, id, onClose }: Props) {
  if (kind === 'order') return <RelatableOrderDetails orderId={id} onClose={onClose} />;
  if (kind === 'bill') return <RelatableBillDetails billId={id} onClose={onClose} />;
  return <CertificatePreviewDialog certificateId={id} isFromProcessApproval onClose={onClose} />;
}

// RelatableOrderDetails: PurchaseOrderOnScreenPreview. Web orderDetails → GET
// /purchase_orders/{id}, cached with the purchase orders list's document dialog.
function RelatableOrderDetails({ orderId, onClose }: { orderId: number; onClose: () => void }) {
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const scrollRef = useRef<KeyboardAwareScrollViewRef>(null);

  // ---------- order ----------
  const orderQuery = useQuery({
    queryKey: purchaseOrderKeys.details(organization?.id, orderId),
    queryFn: () => purchaseOrdersApi.show(orderId),
  });
  const order = orderQuery.data;

  return (
    <FullScreenDialog
      title={order?.orderNo ?? ''}
      closeLabel={close}
      onDismiss={onClose}
      loading={orderQuery.isPending}
      scrollRef={scrollRef}
      footer={
        <Button mode="outlined" onPress={onClose}>
          {close}
        </Button>
      }
    >
      {orderQuery.isError ? (
        <ErrorState error={orderQuery.error} onRetry={() => void orderQuery.refetch()} />
      ) : null}
      {order && organization ? (
        <PurchaseOrderOnScreenPreview
          order={order}
          organization={organization}
          onJumpTo={(y) => scrollRef.current?.scrollTo({ y, animated: true })}
        />
      ) : null}
    </FullScreenDialog>
  );
}

// The bill branch: PurchaseBillOnScreenPreview. Web purchaseBillServices.details → GET
// /purchase-bills/{id}, cached with the bills list's details dialog.
function RelatableBillDetails({ billId, onClose }: { billId: number; onClose: () => void }) {
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const scrollRef = useRef<KeyboardAwareScrollViewRef>(null);

  // ---------- bill ----------
  const billQuery = useQuery({
    queryKey: purchaseBillKeys.details(organization?.id, billId),
    queryFn: () => purchaseBillsApi.details(billId),
  });
  const bill = billQuery.data;

  return (
    <FullScreenDialog
      title={bill?.invoiceNo ?? ''}
      closeLabel={close}
      onDismiss={onClose}
      loading={billQuery.isPending}
      scrollRef={scrollRef}
      footer={
        <Button mode="outlined" onPress={onClose}>
          {close}
        </Button>
      }
    >
      {billQuery.isError ? (
        <ErrorState error={billQuery.error} onRetry={() => void billQuery.refetch()} />
      ) : null}
      {bill ? (
        <PurchaseBillOnScreenPreview
          bill={bill}
          onScrollTo={(y) =>
            scrollRef.current?.scrollTo({ y: y + CONTENT_PADDING, animated: true })
          }
        />
      ) : null}
    </FullScreenDialog>
  );
}
