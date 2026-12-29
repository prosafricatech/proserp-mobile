import React, { useState } from 'react';
import { Appbar, Button } from 'react-native-paper';
import { useAuth } from '../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../components/common/ScreenState';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import { dictionary } from '../../../../i18n';
import { journalHtml } from './journalHtml';
import JournalOnScreen from './JournalOnScreen';
import { useJournalDetails } from './journalQueries';

const docs = dictionary.processApproval.form.documents;
const actions = dictionary.accountsExtra.journalsRecurring.journalActions;

type Props = {
  journalId: number;
  voucherNo: string;
  onDismiss: () => void;
};

// Port of the DocumentDialog in live-repo accounts/transactions/journals/JournalItemAction.tsx:
// the journal on screen first; the PDF button (web FileExportGrid exportPdf) opens the JournalPDF
// layout in the document viewer, where it can be shared.
export default function JournalDocumentDialog({ journalId, voucherNo, onDismiss }: Props) {
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const [showPdf, setShowPdf] = useState(false);
  const journalQuery = useJournalDetails(journalId);
  const journal = journalQuery.data;

  return (
    <FullScreenDialog
      title={voucherNo}
      closeLabel={docs.close}
      onDismiss={onDismiss}
      loading={journalQuery.isPending}
      actions={
        <Appbar.Action
          icon="file-pdf-box"
          accessibilityLabel={docs.pdf}
          disabled={!journal}
          onPress={() => setShowPdf(true)}
        />
      }
      footer={
        <Button mode="outlined" onPress={onDismiss}>
          {actions.close}
        </Button>
      }
    >
      {journalQuery.isError ? (
        <ErrorState error={journalQuery.error} onRetry={() => void journalQuery.refetch()} />
      ) : null}
      {journal && organization ? (
        <JournalOnScreen journal={journal} organization={organization} />
      ) : null}

      {showPdf && journal && organization ? (
        <DocumentViewer
          title={voucherNo}
          fileName={voucherNo}
          html={journalHtml(journal, organization)}
          onDismiss={() => setShowPdf(false)}
        />
      ) : null}
    </FullScreenDialog>
  );
}
