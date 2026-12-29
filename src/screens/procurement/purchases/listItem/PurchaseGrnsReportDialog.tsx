import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { ActivityIndicator, Appbar, Button } from 'react-native-paper';
import {
  purchaseOrdersApi,
  type PurchaseOrder,
} from '../../../../api/modules/procurement/purchaseOrders/services';
import { useAuth } from '../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../components/common/ScreenState';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import { dictionary, format } from '../../../../i18n';
import { shareExcel } from '../../../../lib/files/share';
import { purchaseOrderKeys } from '../purchaseOrderQueries';
import {
  purchaseGrnsReportHtml,
  purchaseGrnsReportPageSize,
} from './purchaseGrnsReport/purchaseGrnsReportHtml';
import PurchaseGrnsReportOnScreen from './purchaseGrnsReport/PurchaseGrnsReportOnScreen';

const docs = dictionary.processApproval.form.documents;
const extra = dictionary.procurementExtra.purchases;

type Props = {
  order: Pick<PurchaseOrder, 'id' | 'orderNo'>;
  onDismiss: () => void;
  // Web's Purchase Orders dialog has the Excel export; the project dashboard's copy
  // (ProjectDashboard.jsx PurchaseGrnsReportDialogContent) has only On-screen and PDF.
  showExcel?: boolean;
};

// Port of the PurchaseGrnsReport dialog in live-repo PurchaseOrderListItemAction.jsx: GET
// /purchase_orders/{id}/grns-report on screen, with the Excel export and the PDF
// (PurchaseGrnsReportPDF) in the document viewer.
export default function PurchaseGrnsReportDialog({ order, onDismiss, showExcel = true }: Props) {
  const { authOrganization, authUser } = useAuth();
  const organization = authOrganization?.organization;
  const [showPdf, setShowPdf] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [notice, setNotice] = useState('');

  const reportQuery = useQuery({
    queryKey: purchaseOrderKeys.grnsReport(organization?.id, order.id),
    queryFn: () => purchaseOrdersApi.grnsReport(order.id),
  });
  const purchaseGrnsReport = reportQuery.data;
  const title = format(extra.actions.grnsReport, { orderNo: order.orderNo });

  // Web handlExcelExport.
  const exportExcel = async () => {
    if (!purchaseGrnsReport || !organization) return;
    setIsExporting(true);
    try {
      // exceljs is large: load the exporter only when it is needed.
      const { exportPurchaseGrnsReportToExcel } =
        await import('../../../../lib/excel/exporters/purchaseGrnsReport');
      const buffer = await exportPurchaseGrnsReportToExcel({
        organization,
        user: authUser?.user,
        purchaseGrnsReport,
      });
      // WEB-QUIRK: the file name keeps web's stray "}" before the extension.
      await shareExcel(buffer, `Purchase-Grn-${purchaseGrnsReport.orderNo}}.xlsx`);
    } catch {
      setNotice(docs.exportFailed);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <FullScreenDialog
      title={title}
      closeLabel={docs.close}
      onDismiss={onDismiss}
      loading={reportQuery.isPending}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      actions={
        <>
          {!showExcel ? null : isExporting ? (
            <ActivityIndicator style={styles.exporting} />
          ) : (
            <Appbar.Action
              icon="microsoft-excel"
              accessibilityLabel={docs.excel}
              disabled={!purchaseGrnsReport}
              onPress={() => void exportExcel()}
            />
          )}
          <Appbar.Action
            icon="file-pdf-box"
            accessibilityLabel={docs.pdf}
            disabled={!purchaseGrnsReport}
            onPress={() => setShowPdf(true)}
          />
        </>
      }
      footer={
        <Button mode="outlined" onPress={onDismiss}>
          {dictionary.masters.common.cancel}
        </Button>
      }
    >
      {reportQuery.isError ? (
        <ErrorState error={reportQuery.error} onRetry={() => void reportQuery.refetch()} />
      ) : null}
      {purchaseGrnsReport && organization ? (
        <PurchaseGrnsReportOnScreen
          organization={organization}
          purchaseGrnsReport={purchaseGrnsReport}
        />
      ) : null}

      {showPdf && purchaseGrnsReport && organization ? (
        <DocumentViewer
          title={title}
          // Web PDFContent fileName.
          fileName={`${purchaseGrnsReport.orderNo} GRNs Report`}
          html={purchaseGrnsReportHtml(purchaseGrnsReport, organization)}
          printSize={purchaseGrnsReportPageSize(purchaseGrnsReport).printSize}
          onDismiss={() => setShowPdf(false)}
        />
      ) : null}
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  exporting: { marginHorizontal: 14 },
});
