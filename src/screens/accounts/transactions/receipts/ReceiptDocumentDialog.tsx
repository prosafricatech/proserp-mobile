import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Appbar, Button, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import { useAuth } from '../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { useReceiptDetails } from './receiptQueries';
import { receiptHtml } from './receiptHtml';
import ReceiptOnScreen from './ReceiptOnScreen';

const x = dictionary.accountsExtra.receiptsTransfers;
const docs = dictionary.processApproval.form.documents;

type Props = {
  receiptId: number;
  // Shown as the title while the receipt loads.
  voucherNo?: string;
  onClose: () => void;
};

// Port of the DocumentDialog in live-repo accounts/transactions/receipts/ReceiptItemAction.tsx,
// also the body of ReceiptPreviewDialog: ReceiptOnScreen first; the PDF button (web
// FileExportGrid exportPdf) opens the ReceiptPDF layout in the document viewer, where it can be
// shared as a PDF.
export default function ReceiptDocumentDialog({ receiptId, voucherNo, onClose }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const [showPdf, setShowPdf] = useState(false);
  const detailsQuery = useReceiptDetails(receiptId);
  // Web shows its skeleton until the receipt is fetched again.
  const receipt =
    detailsQuery.isFetchedAfterMount && !detailsQuery.isError ? detailsQuery.data : undefined;

  return (
    <FullScreenDialog
      title={receipt?.voucherNo ?? voucherNo ?? ''}
      closeLabel={x.actions.close}
      onDismiss={onClose}
      loading={!detailsQuery.isFetchedAfterMount}
      actions={
        <Appbar.Action
          icon="file-pdf-box"
          accessibilityLabel={docs.pdf}
          disabled={!receipt || !organization}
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
            {getErrorMessage(detailsQuery.error, x.receipt.loadFailed)}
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

      {receipt && organization ? (
        <ReceiptOnScreen receipt={receipt} organization={organization} />
      ) : null}

      {showPdf && receipt && organization ? (
        <DocumentViewer
          title={receipt.voucherNo}
          fileName={receipt.voucherNo}
          html={receiptHtml(receipt, organization)}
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
