import React from 'react';
import PaymentDocumentDialog from './PaymentDocumentDialog';

// Port of live-repo accounts/transactions/payments/PaymentPreviewDialog.tsx: a read-only payment
// voucher opened by its voucher number elsewhere (e.g. the Payments section of a Purchase Bill),
// without the row's action menu. It checks ACCOUNTS_TRANSACTIONS_READ or PAYMENTS_READ itself.

export type PaymentPreviewDialogProps = {
  open: boolean;
  paymentId: number | null;
  onClose: () => void;
};

export default function PaymentPreviewDialog({
  open,
  paymentId,
  onClose,
}: PaymentPreviewDialogProps) {
  if (!open || !paymentId) return null;
  return <PaymentDocumentDialog paymentId={paymentId} onClose={onClose} />;
}
