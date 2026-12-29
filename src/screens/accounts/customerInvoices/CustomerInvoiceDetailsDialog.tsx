import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Appbar, Button, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  customerInvoicesApi,
  type CustomerInvoiceDetails,
} from '../../../api/modules/accounts/customerInvoices/services';
import { useAuth } from '../../../auth/AuthProvider';
import FullScreenDialog from '../../../components/common/FullScreenDialog';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { customerInvoiceHtml } from './customerInvoiceHtml';
import CustomerInvoiceOnScreenPreview from './CustomerInvoiceOnScreenPreview';
import { customerInvoiceKeys } from './customerInvoiceQueries';

const docs = dictionary.processApproval.form.documents;
const common = dictionary.accountsExtra.billsInvoices.common;
const t = dictionary.accountsExtra.billsInvoices.customerInvoices;

// Port of live-repo accounts/customerInvoices/CustomerInvoiceDetailsDialog.tsx: the invoice on
// screen, and the PDF button switches to the PDF layout (shown in the document viewer to share).
export default function CustomerInvoiceDetailsDialog({
  id,
  onDismiss,
}: {
  id: number;
  onDismiss: () => void;
}) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const [showPdf, setShowPdf] = useState(false);

  const invoiceQuery = useQuery({
    queryKey: customerInvoiceKeys.details(organization?.id, id),
    queryFn: () => customerInvoicesApi.details<CustomerInvoiceDetails>(id),
  });
  const invoice = invoiceQuery.data;

  return (
    <FullScreenDialog
      title={invoice?.invoiceNo ?? ''}
      closeLabel={docs.close}
      onDismiss={onDismiss}
      loading={invoiceQuery.isPending}
      actions={
        invoice ? (
          <Appbar.Action
            icon="file-pdf-box"
            accessibilityLabel={docs.pdf}
            onPress={() => setShowPdf(true)}
          />
        ) : null
      }
      footer={
        <Button mode="outlined" onPress={onDismiss}>
          {common.close}
        </Button>
      }
    >
      {invoiceQuery.isError || (!invoiceQuery.isPending && !invoice) ? (
        <Text style={[styles.error, { color: palette.error }]}>
          {invoiceQuery.error ? getErrorMessage(invoiceQuery.error, t.loadFailed) : t.loadFailed}
        </Text>
      ) : null}
      {invoice ? <CustomerInvoiceOnScreenPreview invoice={invoice} /> : null}

      {showPdf && invoice && organization ? (
        <DocumentViewer
          title={invoice.invoiceNo}
          fileName={invoice.invoiceNo}
          html={customerInvoiceHtml(invoice, organization)}
          onDismiss={() => setShowPdf(false)}
        />
      ) : null}
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  error: { textAlign: 'center', marginTop: 16 },
});
