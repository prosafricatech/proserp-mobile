import { useMutation, useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Appbar, Button, IconButton } from 'react-native-paper';
import { getErrorMessage } from '../../../../../../api/client';
import {
  posSaleAdjustmentsApi,
  type AdjustmentNoteType,
  type SaleAdjustment,
} from '../../../../../../api/modules/pos/sales/adjustments/services';
import { useAuth } from '../../../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../../../components/common/ConfirmDialog';
import DocumentViewer from '../../../../../../components/documents/DocumentViewer';
import { dictionary, format } from '../../../../../../i18n';
import { useAppTheme } from '../../../../../../theme/ThemeProvider';
import InvoiceDialogShell, { InvoiceDialogFrame, InvoiceDialogLayout } from '../InvoiceDialogShell';
import { useInvalidateSaleDocuments, useInvoiceKeys } from '../invoiceQueries';
import { adjustmentHtml } from './adjustmentHtml';
import AdjustmentOnScreen from './AdjustmentOnScreen';
import SalesInvoiceAdjustment from './form/SalesInvoiceAdjustment';

const a = dictionary.pos.forms.counter.adjustment;
const x = dictionary.posExtra.invoices;

type DialogKind = 'document' | 'edit' | 'delete';

type Props = {
  adjustment: SaleAdjustment;
  saleId?: number;
  onNotice: (message: string) => void;
};

// Port of the row actions of live-repo SaleAdjustments.tsx with their dialogs from
// invoice/saleAdjustment/SaleAdjustmentAction.tsx. Web shows them without extra permission
// gates (the Adjustments tab itself needs accounts personnel).
export default function SaleAdjustmentAction({ adjustment, saleId, onNotice }: Props) {
  const { palette } = useAppTheme();
  const keys = useInvoiceKeys();
  const invalidate = useInvalidateSaleDocuments();
  const [open, setOpen] = useState<DialogKind | null>(null);
  const close = () => setOpen(null);

  // ---------- mutation ----------
  const deleteSaleInvoiceAdjustment = useMutation({
    mutationFn: posSaleAdjustmentsApi.remove,
    onSuccess: (data) => {
      onNotice(data?.message ?? '');
      invalidate({
        saleId,
        invoices: true,
        adjustments: true,
        transactions: true,
        extra: [keys.adjustment(adjustment.type, adjustment.id)],
      });
    },
    onError: (error) => onNotice(getErrorMessage(error, x.adjustments.deleteFailed)),
  });

  return (
    <>
      <View style={styles.actions}>
        <IconButton
          icon="clipboard-search-outline"
          size={20}
          // WEB-QUIRK: web reads adjustment.VoucherNo (capital V), which the list does not send.
          accessibilityLabel={format(x.adjustments.view, {
            voucherNo: String(adjustment.VoucherNo ?? adjustment.adjustmentableNo),
          })}
          onPress={() => setOpen('document')}
        />
        <IconButton
          icon="pencil-outline"
          size={20}
          accessibilityLabel={format(x.adjustments.edit, {
            adjustmentNo: adjustment.adjustmentableNo,
          })}
          onPress={() => setOpen('edit')}
        />
        <IconButton
          icon="delete-outline"
          size={20}
          iconColor={palette.error}
          accessibilityLabel={format(x.adjustments.delete, {
            adjustmentNo: adjustment.adjustmentableNo,
          })}
          onPress={() => setOpen('delete')}
        />
      </View>

      {open === 'document' ? (
        <AdjustmentDocumentDialog id={adjustment.id} type={adjustment.type} onClose={close} />
      ) : null}

      {open === 'edit' ? (
        <EditAdjustmentDialog
          id={adjustment.id}
          type={adjustment.type}
          saleId={saleId}
          onClose={close}
          onSaved={onNotice}
        />
      ) : null}

      <ConfirmDialog
        visible={open === 'delete'}
        title={x.adjustments.deleteTitle}
        message={x.adjustments.deleteMessage}
        confirmLabel={x.common.yes}
        onCancel={close}
        onConfirm={() => {
          close();
          deleteSaleInvoiceAdjustment.mutate({ id: adjustment.id, type: adjustment.type });
        }}
      />
    </>
  );
}

// Web reads the note again every time one of its dialogs opens (it waits while isFetching).
function useFreshAdjustmentDetails(id: number, type: AdjustmentNoteType) {
  const keys = useInvoiceKeys();
  const query = useQuery({
    queryKey: keys.adjustment(type, id),
    queryFn: () => posSaleAdjustmentsApi.details(id, type),
    refetchOnMount: 'always',
  });
  return { ...query, ready: !!query.data && query.isFetchedAfterMount };
}

type DialogProps = {
  id: number;
  type: AdjustmentNoteType;
  onClose: () => void;
};

// Web DocumentDialog: below the lg breakpoint it has ONSCREEN and PDF tabs. Mobile shows the
// on-screen note, and the PDF button opens the PDF layout in the viewer, which shares it.
export function AdjustmentDocumentDialog({ id, type, onClose }: DialogProps) {
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const details = useFreshAdjustmentDetails(id, type);
  const [showPdf, setShowPdf] = useState(false);
  const adjustment = details.ready ? details.data : undefined;
  const pdfHtml = useMemo(
    () => (showPdf && adjustment && organization ? adjustmentHtml(adjustment, organization) : null),
    [showPdf, adjustment, organization]
  );

  return (
    <InvoiceDialogShell
      title={
        adjustment
          ? format(x.adjustments.documentTitle, { voucherNo: adjustment.voucherNo })
          : a.noteTypes[type]
      }
      onDismiss={onClose}
      loading={!adjustment && (details.isFetching || !details.error)}
      error={adjustment ? undefined : details.error}
      onRetry={() => void details.refetch()}
      actions={
        <Appbar.Action
          icon="file-pdf-box"
          accessibilityLabel={x.common.pdf}
          disabled={!adjustment || !organization}
          onPress={() => setShowPdf(true)}
        />
      }
      footer={
        <Button mode="outlined" onPress={onClose}>
          {x.common.close}
        </Button>
      }
    >
      {adjustment ? <AdjustmentOnScreen adjustment={adjustment} /> : null}

      {showPdf && adjustment ? (
        <DocumentViewer
          title={format(x.adjustments.documentTitle, { voucherNo: adjustment.voucherNo })}
          fileName={`Adjustment ${adjustment.voucherNo}`}
          html={pdfHtml}
          onDismiss={() => setShowPdf(false)}
        />
      ) : null}
    </InvoiceDialogShell>
  );
}

// Web EditSaleAdjustment / EditAdjustment: the note form on freshly loaded details.
export function EditAdjustmentDialog({
  id,
  type,
  saleId,
  onClose,
  onSaved,
}: DialogProps & { saleId?: number; onSaved: (message: string) => void }) {
  const details = useFreshAdjustmentDetails(id, type);

  return (
    <InvoiceDialogFrame onDismiss={onClose}>
      {details.ready && details.data ? (
        <SalesInvoiceAdjustment
          invoiceData={details.data}
          isEdit
          saleId={saleId}
          onClose={onClose}
          onSaved={onSaved}
        />
      ) : (
        <InvoiceDialogLayout
          title={a.noteTypes[type]}
          onDismiss={onClose}
          loading={details.isFetching || !details.error}
          error={details.error}
          onRetry={() => void details.refetch()}
        />
      )}
    </InvoiceDialogFrame>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap' },
});
