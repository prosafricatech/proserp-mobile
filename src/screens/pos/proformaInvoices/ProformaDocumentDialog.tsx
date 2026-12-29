import React, { useState } from 'react';
import { Appbar, Button } from 'react-native-paper';
import type { Proforma } from '../../../api/modules/pos/proformas/types';
import { useAuth } from '../../../auth/AuthProvider';
import FullScreenDialog from '../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../components/common/ScreenState';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import { dictionary } from '../../../i18n';
import ProformaOnScreen from '../onScreenPreviews/ProformaOnScreen';
import { proformaInvoiceHtml } from './proformaInvoiceHtml';
import { useProformaDetails } from './proformaQueries';

const docs = dictionary.processApproval.form.documents;

type Props = {
  proforma: Proforma;
  onDismiss: () => void;
};

// Port of the DocumentDialog in live-repo pos/proformaInvoices/ProformaItemAction.tsx: the
// on-screen proforma first; the PDF button (web FileExportGrid exportPdf) opens the
// ProformaInvoicePDF layout in the document viewer with its share/export button.
export default function ProformaDocumentDialog({ proforma, onDismiss }: Props) {
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const [showPdf, setShowPdf] = useState(false);
  const detailsQuery = useProformaDetails(proforma.id);
  const details = detailsQuery.data;

  return (
    <FullScreenDialog
      title={details?.proformaNo ?? proforma.proformaNo ?? ''}
      closeLabel={docs.close}
      onDismiss={onDismiss}
      loading={detailsQuery.isPending}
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
        <ProformaOnScreen proforma={details} organization={organization} />
      ) : null}

      {showPdf && details && organization ? (
        <DocumentViewer
          title={details.proformaNo ?? ''}
          fileName={proforma.proformaNo ?? details.proformaNo ?? 'proforma'}
          html={proformaInvoiceHtml(details, organization)}
          onDismiss={() => setShowPdf(false)}
        />
      ) : null}
    </FullScreenDialog>
  );
}
