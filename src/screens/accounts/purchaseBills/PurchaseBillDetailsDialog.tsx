import { useQuery } from '@tanstack/react-query';
import React, { useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import type { KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';
import { Appbar, Button, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { purchaseBillsApi } from '../../../api/modules/procurement/purchaseBills/services';
import { useAuth } from '../../../auth/AuthProvider';
import FullScreenDialog from '../../../components/common/FullScreenDialog';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { purchaseBillKeys } from '../../procurement/grns/grnQueries';
import { purchaseBillHtml } from './purchaseBillHtml';
import PurchaseBillOnScreenPreview from './PurchaseBillOnScreenPreview';

const docs = dictionary.processApproval.form.documents;
const t = dictionary.procurementExtra.grns;

// The dialog body's top padding, added to offsets measured inside the preview.
const CONTENT_PADDING = 16;

// Port of live-repo accounts/purchaseBills/PurchaseBillDetailsDialog.tsx: the bill on screen,
// and the PDF button switches to the PDF layout (shown in the document viewer to share).
export default function PurchaseBillDetailsDialog({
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
  const scrollRef = useRef<KeyboardAwareScrollViewRef>(null);

  const billQuery = useQuery({
    queryKey: purchaseBillKeys.details(organization?.id, id),
    queryFn: () => purchaseBillsApi.details(id),
  });
  const bill = billQuery.data;

  return (
    <FullScreenDialog
      title={bill?.invoiceNo ?? ''}
      closeLabel={docs.close}
      onDismiss={onDismiss}
      loading={billQuery.isPending}
      scrollRef={scrollRef}
      actions={
        bill ? (
          <Appbar.Action
            icon="file-pdf-box"
            accessibilityLabel={docs.pdf}
            onPress={() => setShowPdf(true)}
          />
        ) : null
      }
      footer={
        bill ? (
          <Button mode="outlined" onPress={onDismiss}>
            {t.list.close}
          </Button>
        ) : null
      }
    >
      {billQuery.isError || (!billQuery.isPending && !bill) ? (
        <Text style={[styles.error, { color: palette.error }]}>
          {billQuery.error
            ? getErrorMessage(billQuery.error, t.bill.loadFailed)
            : t.bill.loadFailed}
        </Text>
      ) : null}
      {bill ? (
        <PurchaseBillOnScreenPreview
          bill={bill}
          onScrollTo={(y) =>
            scrollRef.current?.scrollTo({ y: y + CONTENT_PADDING, animated: true })
          }
        />
      ) : null}

      {showPdf && bill && organization ? (
        <DocumentViewer
          title={bill.invoiceNo}
          fileName={bill.invoiceNo}
          html={purchaseBillHtml(bill, organization)}
          onDismiss={() => setShowPdf(false)}
        />
      ) : null}
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  error: { textAlign: 'center', marginTop: 16 },
});
