// Port of the DocumentDialog in live-repo production/boms/BillOfMaterialItemAction.jsx: a BOM's
// document. Web loads the BOM (['billOfMaterialDetails', { id }], placeholders while it loads or
// reloads) and shows BillOfMaterialOnScreen, with BillOfMaterialPDF behind its PDF tab. Mobile
// shows bomHtml in DocumentViewer, whose PDF button shares web's PDF layout, named after the BOM
// number as web names it.

import React, { useMemo } from 'react';
import type { BillOfMaterial } from '../../../api/modules/manufacturing/types';
import { useAuth } from '../../../auth/AuthProvider';
import FullScreenDialog from '../../../components/common/FullScreenDialog';
import { EmptyState, ErrorState } from '../../../components/common/ScreenState';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { isUnavailableOffline, useBomDetails } from '../shared/manufacturingReferenceQueries';
import { bomHtml } from './bomHtml';

const documents = dictionary.processApproval.form.documents;

type Props = {
  /** The list row; the document loads the BOM with its items and alternatives. */
  billOfMaterial: BillOfMaterial;
  onClose: () => void;
};

export default function BillOfMaterialDocument({ billOfMaterial, onClose }: Props) {
  const { palette, isDark } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;

  const detail = useBomDetails(billOfMaterial.id);

  // Web waits while the BOM (re)loads.
  const html = useMemo(
    () =>
      detail.data && !detail.isFetching && organization
        ? bomHtml(detail.data, { organization, palette, isDark })
        : null,
    [detail.data, detail.isFetching, organization, palette, isDark]
  );

  const title = billOfMaterial.bomNo || dictionary.manufacturing.boms.document.pdfTitle;

  // Offline with nothing loaded, or the BOM could not be loaded: DocumentViewer would spin.
  if (isUnavailableOffline(detail) || (detail.isError && !detail.data)) {
    return (
      <FullScreenDialog title={title} closeLabel={documents.close} onDismiss={onClose}>
        {detail.isError ? (
          <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />
        ) : (
          <EmptyState message={dictionary.offline.notAvailableOffline} />
        )}
      </FullScreenDialog>
    );
  }

  return <DocumentViewer title={title} fileName={title} html={html} onDismiss={onClose} />;
}
