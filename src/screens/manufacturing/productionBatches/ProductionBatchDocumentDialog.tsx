// Port of the View dialog of live-repo production/batches/ProductionBatchesItemAction.jsx
// (DocumentDialog): one batch's document, loaded by id (web ['showBatchDetails', id],
// useProductionBatchDetails). Web shows BatchOnScreen, with ONSCREEN / PDF tabs on small screens,
// and BatchPDF in a PDF viewer named after the batch number. Here DocumentViewer shows
// productionBatchHtml (the on-screen layout), and its PDF button shares web's BatchPDF layout as
// "{batchNo}.pdf". Web has no Excel export for a batch. The caller mounts it while open.

import React, { useMemo } from 'react';
import { useAuth } from '../../../auth/AuthProvider';
import FullScreenDialog from '../../../components/common/FullScreenDialog';
import { EmptyState, ErrorState } from '../../../components/common/ScreenState';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { isUnavailableOffline } from '../shared/manufacturingReferenceQueries';
import { productionBatchHtml } from './productionBatchHtml';
import { useProductionBatchDetails } from './useProductionBatchDetails';

const t = dictionary.manufacturing.batchDocument;
const documents = dictionary.processApproval.form.documents;

export type ProductionBatchDocumentDialogProps = {
  batchId: number;
  onClose: () => void;
};

export default function ProductionBatchDocumentDialog({
  batchId,
  onClose,
}: ProductionBatchDocumentDialogProps) {
  const { palette, isDark } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;

  // ---- Query: the batch's details (a loader until this open's first load) ----
  const { query: detailQuery, batch } = useProductionBatchDetails(batchId);

  const html = useMemo(
    () =>
      batch && organization ? productionBatchHtml(batch, { organization, palette, isDark }) : null,
    [batch, organization, palette, isDark]
  );

  const title = batch?.batchNo ?? t.pdf.title;

  // ---- Nothing to show: the error, or offline with nothing loaded (DocumentViewer would spin) ----
  const failed = !batch && !detailQuery.isFetching && detailQuery.isError;
  if (failed || (!batch && isUnavailableOffline(detailQuery))) {
    return (
      <FullScreenDialog title={title} closeLabel={documents.close} onDismiss={onClose}>
        {failed ? (
          <ErrorState error={detailQuery.error} onRetry={() => void detailQuery.refetch()} />
        ) : (
          <EmptyState message={dictionary.offline.notAvailableOffline} />
        )}
      </FullScreenDialog>
    );
  }

  return (
    <DocumentViewer
      title={title}
      fileName={batch?.batchNo ?? String(batchId)}
      html={html}
      onDismiss={onClose}
    />
  );
}
