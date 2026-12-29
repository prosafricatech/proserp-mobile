import { useMutation, useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import {
  posSaleInvoicesApi,
  type SaleInvoice,
} from '../../../../../api/modules/pos/sales/invoices/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import DocumentViewer from '../../../../../components/documents/DocumentViewer';
import { dictionary, format } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import InvoiceDialogShell, { InvoiceDialogFrame, InvoiceDialogLayout } from './InvoiceDialogShell';
import { invoiceHtml } from './invoiceHtml';
import { useInvalidateSaleDocuments, useInvoiceKeys } from './invoiceQueries';
import SalesInvoiceAdjustment from './saleAdjustment/form/SalesInvoiceAdjustment';
import SalesInvoiceEditForm from './SalesInvoiceEditForm';

const t = dictionary.pos.forms.counter;
const x = dictionary.posExtra.invoices;

type DialogKind = 'document' | 'adjustment' | 'edit' | 'delete';

type Props = {
  invoice: SaleInvoice;
  saleId?: number;
  onNotice: (message: string) => void;
};

// Port of the row actions of live-repo SaleInvoices.tsx with their dialogs from
// invoice/SaleInvoiceItemAction.tsx. Each row owns its dialogs instead of sharing lifted state.
export default function SaleInvoiceItemAction({ invoice, saleId, onNotice }: Props) {
  const { palette } = useAppTheme();
  const invalidate = useInvalidateSaleDocuments();
  const [open, setOpen] = useState<DialogKind | null>(null);
  const close = () => setOpen(null);

  // WEB-QUIRK: web compares with `=== null`, so an invoice whose vfd_receipt is missing
  // (undefined) also hides these actions.
  const notPostedToVfd = invoice.vfd_receipt === null;

  // ---------- mutation ----------
  const { mutate: deleteInvoice } = useMutation({
    mutationFn: posSaleInvoicesApi.remove,
    onSuccess: (data) => {
      onNotice(data?.message ?? '');
      // Deleting an invoice frees its delivery notes for invoicing again.
      invalidate({ saleId, invoices: true, deliveryNotes: true });
    },
    onError: (error) => onNotice(getErrorMessage(error, x.common.somethingWentWrong)),
  });

  return (
    <>
      <View style={styles.actions}>
        <IconButton
          icon="clipboard-search-outline"
          size={20}
          accessibilityLabel={format(x.invoices.view, { invoiceNo: invoice.invoiceNo })}
          onPress={() => setOpen('document')}
        />
        {notPostedToVfd ? (
          <>
            <IconButton
              icon="tune"
              size={20}
              accessibilityLabel={format(x.invoices.adjustment, { invoiceNo: invoice.invoiceNo })}
              onPress={() => setOpen('adjustment')}
            />
            <IconButton
              icon="pencil-outline"
              size={20}
              accessibilityLabel={format(x.invoices.edit, { invoiceNo: invoice.invoiceNo })}
              onPress={() => setOpen('edit')}
            />
            <IconButton
              icon="delete-outline"
              size={20}
              iconColor={palette.error}
              accessibilityLabel={format(x.invoices.delete, { invoiceNo: invoice.invoiceNo })}
              onPress={() => setOpen('delete')}
            />
          </>
        ) : null}
      </View>

      {open === 'document' ? <InvoiceDocumentDialog invoice={invoice} onClose={close} /> : null}

      {open === 'adjustment' ? (
        <InvoiceAdjustmentDialog
          invoice={invoice}
          saleId={saleId}
          onClose={close}
          onSaved={onNotice}
        />
      ) : null}

      {open === 'edit' ? (
        <EditInvoiceDialog invoice={invoice} saleId={saleId} onClose={close} onSaved={onNotice} />
      ) : null}

      <ConfirmDialog
        visible={open === 'delete'}
        title={x.invoices.deleteTitle}
        message={x.invoices.deleteMessage}
        confirmLabel={x.common.yes}
        onCancel={close}
        onConfirm={() => {
          close();
          deleteInvoice(invoice.id);
        }}
      />
    </>
  );
}

// Web DocumentDialog: InvoicePDF of GET /accounts/customer-invoices/{id}. Web has no on-screen
// version; mobile shows the same document in the viewer, which shares it as a PDF.
function InvoiceDocumentDialog({
  invoice,
  onClose,
}: {
  invoice: SaleInvoice;
  onClose: () => void;
}) {
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const keys = useInvoiceKeys();
  const title = format(x.invoices.documentTitle, { invoiceNo: invoice.invoiceNo });

  const detailsQuery = useQuery({
    queryKey: keys.invoice(invoice.id),
    queryFn: () => posSaleInvoicesApi.details(invoice.id),
  });
  const html = useMemo(
    () => (detailsQuery.data && organization ? invoiceHtml(detailsQuery.data, organization) : null),
    [detailsQuery.data, organization]
  );

  if (detailsQuery.error && !detailsQuery.data) {
    return (
      <InvoiceDialogShell
        title={title}
        onDismiss={onClose}
        loading={detailsQuery.isFetching}
        error={detailsQuery.error}
        onRetry={() => void detailsQuery.refetch()}
      />
    );
  }

  return (
    <DocumentViewer
      title={title}
      fileName={`Invoice ${invoice.invoiceNo}`}
      html={html}
      onDismiss={onClose}
    />
  );
}

// Web InvoiceAdjustment / EditInvoice: the form opens on details fetched when the dialog opens
// (web waits while isFetching), never on a cached copy.
function useFreshInvoiceDetails(id: number) {
  const keys = useInvoiceKeys();
  const query = useQuery({
    queryKey: keys.invoice(id),
    queryFn: () => posSaleInvoicesApi.details(id),
    refetchOnMount: 'always',
  });
  return { ...query, ready: !!query.data && query.isFetchedAfterMount };
}

type FormDialogProps = {
  invoice: SaleInvoice;
  saleId?: number;
  onClose: () => void;
  onSaved: (message: string) => void;
};

function InvoiceAdjustmentDialog({ invoice, saleId, onClose, onSaved }: FormDialogProps) {
  const details = useFreshInvoiceDetails(invoice.id);

  return (
    <InvoiceDialogFrame onDismiss={onClose}>
      {details.ready && details.data ? (
        <SalesInvoiceAdjustment
          invoiceData={details.data}
          saleId={saleId}
          onClose={onClose}
          onSaved={onSaved}
        />
      ) : (
        <InvoiceDialogLayout
          title={format(t.adjustment.title.note, { invoiceNo: invoice.invoiceNo })}
          onDismiss={onClose}
          loading={details.isFetching || !details.error}
          error={details.error}
          onRetry={() => void details.refetch()}
        />
      )}
    </InvoiceDialogFrame>
  );
}

function EditInvoiceDialog({ invoice, saleId, onClose, onSaved }: FormDialogProps) {
  const details = useFreshInvoiceDetails(invoice.id);

  return (
    <InvoiceDialogFrame onDismiss={onClose}>
      {details.ready && details.data ? (
        <SalesInvoiceEditForm
          invoice={details.data}
          saleId={saleId}
          onClose={onClose}
          onSaved={onSaved}
        />
      ) : (
        <InvoiceDialogLayout
          title={format(t.invoice.editTitle, { invoiceNo: invoice.invoiceNo })}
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
