import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Appbar, Button, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import { useAuth } from '../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { transferHtml } from './transferHtml';
import TransferOnScreen from './TransferOnScreen';
import { useTransferDetails } from './transferQueries';

const x = dictionary.accountsExtra.receiptsTransfers;
const docs = dictionary.processApproval.form.documents;

type Props = {
  transferId: number;
  // Shown as the title while the transfer loads.
  voucherNo?: string;
  onClose: () => void;
};

// Port of the DocumentDialog in live-repo accounts/transactions/tranfers/TransferItemAction.tsx:
// TransferOnScreen first; the PDF button (web FileExportGrid exportPdf) opens the TransferPDF
// layout in the document viewer, where it can be shared as a PDF.
export default function TransferDocumentDialog({ transferId, voucherNo, onClose }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const [showPdf, setShowPdf] = useState(false);
  const detailsQuery = useTransferDetails(transferId);
  // Web shows its skeleton until the transfer is fetched again.
  const transfer =
    detailsQuery.isFetchedAfterMount && !detailsQuery.isError ? detailsQuery.data : undefined;

  return (
    <FullScreenDialog
      title={transfer?.voucherNo ?? voucherNo ?? ''}
      closeLabel={x.actions.close}
      onDismiss={onClose}
      loading={!detailsQuery.isFetchedAfterMount}
      actions={
        <Appbar.Action
          icon="file-pdf-box"
          accessibilityLabel={docs.pdf}
          disabled={!transfer || !organization}
          onPress={() => setShowPdf(true)}
        />
      }
      footer={
        <Button mode="outlined" onPress={onClose}>
          {x.actions.close}
        </Button>
      }
    >
      {detailsQuery.isError ? (
        <View style={styles.error}>
          <Text style={[styles.errorText, { color: palette.error }]}>
            {getErrorMessage(detailsQuery.error, x.transfer.loadFailed)}
          </Text>
          <Button
            mode="contained"
            loading={detailsQuery.isFetching}
            disabled={detailsQuery.isFetching}
            onPress={() => void detailsQuery.refetch()}
          >
            {dictionary.shell.retry}
          </Button>
        </View>
      ) : null}

      {transfer && organization ? (
        <TransferOnScreen transfer={transfer} organization={organization} />
      ) : null}

      {showPdf && transfer && organization ? (
        <DocumentViewer
          title={transfer.voucherNo}
          fileName={transfer.voucherNo}
          html={transferHtml(transfer, organization)}
          onDismiss={() => setShowPdf(false)}
        />
      ) : null}
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  error: { alignItems: 'center', gap: 12, paddingVertical: 24 },
  errorText: { textAlign: 'center' },
});
