import { useQuery } from '@tanstack/react-query';
import React, { useRef, useState } from 'react';
import type { KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';
import { Appbar, Button } from 'react-native-paper';
import {
  purchaseOrdersApi,
  type PurchaseOrder,
} from '../../../../api/modules/procurement/purchaseOrders/services';
import { useAuth } from '../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../components/common/ScreenState';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { purchaseOrderHtml } from '../../purchaseOrders/purchaseOrderHtml';
import PurchaseOrderOnScreenPreview from '../PurchaseOrderOnScreenPreview';
import { purchaseOrderKeys } from '../purchaseOrderQueries';

const docs = dictionary.processApproval.form.documents;

type Props = {
  order: Pick<PurchaseOrder, 'id' | 'orderNo'>;
  onDismiss: () => void;
};

// Port of the DocumentDialog in live-repo PurchaseOrderListItemAction.jsx: GET
// /purchase_orders/{id}, shown on screen first; the PDF button (web FileExportGrid exportPdf)
// opens PurchaseOrderPDF in the document viewer with its share button.
export default function PurchaseOrderDocumentDialog({ order, onDismiss }: Props) {
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const scrollRef = useRef<KeyboardAwareScrollViewRef>(null);
  const [showPdf, setShowPdf] = useState(false);

  const detailsQuery = useQuery({
    queryKey: purchaseOrderKeys.details(organization?.id, order.id),
    queryFn: () => purchaseOrdersApi.show(order.id),
  });
  const details = detailsQuery.data;

  return (
    <FullScreenDialog
      title={details?.orderNo ?? order.orderNo}
      closeLabel={docs.close}
      onDismiss={onDismiss}
      loading={detailsQuery.isPending}
      scrollRef={scrollRef}
      actions={
        <Appbar.Action
          icon="file-pdf-box"
          accessibilityLabel={docs.pdf}
          disabled={!details}
          onPress={() => setShowPdf(true)}
        />
      }
      footer={
        <Button mode="outlined" onPress={onDismiss}>
          {docs.close}
        </Button>
      }
    >
      {detailsQuery.isError ? (
        <ErrorState error={detailsQuery.error} onRetry={() => void detailsQuery.refetch()} />
      ) : null}
      {details && organization ? (
        <PurchaseOrderOnScreenPreview
          order={details}
          organization={organization}
          onJumpTo={(y) => scrollRef.current?.scrollTo({ y, animated: true })}
        />
      ) : null}

      {showPdf && details && organization ? (
        <DocumentViewer
          title={details.orderNo}
          fileName={details.orderNo}
          html={purchaseOrderHtml(
            details,
            organization,
            checkOrganizationPermission([
              PERMISSIONS.ACCOUNTS_REPORTS,
              PERMISSIONS.PURCHASES_CREATE,
              PERMISSIONS.APPROVED_REQUISITIONS_PURCHASE,
            ])
          )}
          onDismiss={() => setShowPdf(false)}
        />
      ) : null}
    </FullScreenDialog>
  );
}
