import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Appbar, Button } from 'react-native-paper';
import { posDeliveryNotesApi } from '../../../../../api/modules/pos/sales/deliveryNotes/services';
import type { SalesOrder } from '../../../../../api/modules/pos/sales/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../../components/common/ScreenState';
import DocumentViewer from '../../../../../components/documents/DocumentViewer';
import { dictionary, format } from '../../../../../i18n';
import { deliveryKeys } from '../dispatch/deliveryQueries';
import { DispatchReportOnScreen } from './DispatchReportOnScreen';
import { salesDispatchReportHtml, salesDispatchReportPageSize } from './salesDispatchReportHtml';

const docs = dictionary.processApproval.form.documents;
const x = dictionary.posExtra.deliveries;

type Props = {
  sale: SalesOrder;
  onClose: () => void;
};

// Port of the dispatch report dialog of live-repo pos/counter/salesListItem/SalesListItemTabs.tsx
// (its Sales:Read gate stays with the tabs): GET /pos/sale/{id}/dispatch-report on screen
// (web's ONSCREEN tab), and its PDF (SalesDispatchReport) in the document viewer.
export function SaleDispatchReportDialog({ sale, onClose }: Props) {
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const [showPdf, setShowPdf] = useState(false);
  const saleId = Number(sale.id);

  // Web ['saleDispatchReport', { saleId }], fetched again every time the dialog opens.
  const reportQuery = useQuery({
    queryKey: deliveryKeys.saleDispatchReport(organization?.id, saleId),
    queryFn: () => posDeliveryNotesApi.dispatchReport(saleId),
    staleTime: 0,
  });
  const saleDispatchReport = reportQuery.isFetchedAfterMount ? reportQuery.data : undefined;
  const title = format(x.dispatchReport.dialogTitle, { saleNo: sale.saleNo });

  return (
    <FullScreenDialog
      title={title}
      closeLabel={x.common.close}
      onDismiss={onClose}
      loading={!reportQuery.isFetchedAfterMount}
      actions={
        <Appbar.Action
          icon="file-pdf-box"
          accessibilityLabel={docs.pdf}
          disabled={!saleDispatchReport}
          onPress={() => setShowPdf(true)}
        />
      }
      footer={
        <Button mode="outlined" onPress={onClose}>
          {dictionary.pos.forms.counter.dispatch.buttons.cancel}
        </Button>
      }
    >
      {reportQuery.isError ? (
        <ErrorState error={reportQuery.error} onRetry={() => void reportQuery.refetch()} />
      ) : null}
      {saleDispatchReport && organization ? (
        <DispatchReportOnScreen organization={organization} dispatchReport={saleDispatchReport} />
      ) : null}

      {showPdf && saleDispatchReport && organization ? (
        <DocumentViewer
          title={title}
          // Web PDFContent fileName.
          fileName={`Dispatch Report For ${saleDispatchReport.saleNo}`}
          html={salesDispatchReportHtml(saleDispatchReport, organization)}
          printSize={salesDispatchReportPageSize(saleDispatchReport).printSize}
          onDismiss={() => setShowPdf(false)}
        />
      ) : null}
    </FullScreenDialog>
  );
}
