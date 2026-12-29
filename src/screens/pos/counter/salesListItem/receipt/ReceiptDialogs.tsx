import { useQuery } from '@tanstack/react-query';
import React from 'react';
import type { CounterLedger } from '../../../../../api/modules/pos/counter/types';
import {
  posSaleReceiptsApi,
  type SaleReceipt,
} from '../../../../../api/modules/pos/sales/receipts/services';
import type { SalesOrder } from '../../../../../api/modules/pos/sales/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../../components/common/ScreenState';
import DocumentViewer from '../../../../../components/documents/DocumentViewer';
import { PERMISSIONS } from '../../../../../constants/permissions';
import { dictionary } from '../../../../../i18n';
import { receiptHtml } from '../../../../accounts/transactions/receipts/receiptHtml';
import { useSaleDetails } from '../../counterQueries';
import UnauthorizedDialog from '../../UnauthorizedDialog';
import { receiptKeys } from './receiptQueries';
import SaleReceiptForm from './SaleReceiptForm';

const r = dictionary.pos.forms.counter.receipt;
const x = dictionary.posExtra.deliveries;

type ReceiptDialogProps = {
  sale: SalesOrder;
  ledgers: CounterLedger[];
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Port of the ReceiptDialog of live-repo pos/counter/salesListItem/SalesListItemTabs.tsx.
// WEB-QUIRK: web gates the new receipt dialog with Sales:Edit (not a Receipts permission).
export function ReceiptDialog(props: ReceiptDialogProps) {
  const { checkOrganizationPermission } = useAuth();
  if (!checkOrganizationPermission(PERMISSIONS.SALES_EDIT)) {
    return <UnauthorizedDialog onDismiss={props.onClose} />;
  }
  return <ReceiptSaleDialog {...props} />;
}

// Web ['sale', { id }] → posServices.saleDetails, then SaleReceiptForm with the sale.
function ReceiptSaleDialog({ sale, ledgers, onClose, onNotice }: ReceiptDialogProps) {
  const saleQuery = useSaleDetails(Number(sale.id));

  if (!saleQuery.isFetchedAfterMount || !saleQuery.data) {
    return (
      <FullScreenDialog
        title={r.title}
        closeLabel={r.buttons.cancel}
        onDismiss={onClose}
        loading={!saleQuery.isFetchedAfterMount}
      >
        <ErrorState error={saleQuery.error} onRetry={() => void saleQuery.refetch()} />
      </FullScreenDialog>
    );
  }

  return (
    <SaleReceiptForm
      sale={saleQuery.data}
      ledgers={ledgers}
      onClose={onClose}
      onNotice={onNotice}
    />
  );
}

// Port of the DocumentDialog of live-repo receipt/SaleReceiptItemAction.tsx: the receipt
// voucher (accounts ReceiptPDF) of GET /accounts/receipts/{id} in the document viewer.
export function ReceiptDocumentDialog({
  receipt,
  onDismiss,
}: {
  receipt: SaleReceipt;
  onDismiss: () => void;
}) {
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const detailsQuery = useQuery({
    queryKey: receiptKeys.receipt(organization?.id, receipt.id),
    queryFn: () => posSaleReceiptsApi.show(receipt.id),
  });

  if (detailsQuery.isError) {
    return (
      <FullScreenDialog title={receipt.voucherNo} closeLabel={x.common.close} onDismiss={onDismiss}>
        <ErrorState error={detailsQuery.error} onRetry={() => void detailsQuery.refetch()} />
      </FullScreenDialog>
    );
  }

  return (
    <DocumentViewer
      title={receipt.voucherNo}
      // Web PDFContent fileName.
      fileName={`Receipt ${receipt.voucherNo}`}
      html={detailsQuery.data && organization ? receiptHtml(detailsQuery.data, organization) : null}
      onDismiss={onDismiss}
    />
  );
}
