import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import { useAuth } from '../../../auth/AuthProvider';
import { dictionary } from '../../../i18n';
import JournalFormDialog from './journals/JournalFormDialog';
import PaymentFormDialog from './payments/PaymentFormDialog';
import ReceiptFormDialog from './receipts/ReceiptFormDialog';
import { TRANSACTIONS_PAGE_PERMISSIONS, type TransactionListType } from './transactionHelpers';
import TransferFormDialog from './transfers/TransferFormDialog';

// Port of live-repo accounts/transactions/TransactionsActionTail.tsx: the "new" button of the
// list, opening the form of the selected type (debit and credit notes have none here).

export default function TransactionsActionTail({
  type,
  onNotice,
}: {
  type: TransactionListType;
  onNotice: (message: string) => void;
}) {
  const { checkOrganizationPermission } = useAuth();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  // WEB-QUIRK: web shows the button to anyone holding any transaction permission (read
  // included), not the type's CREATE permission; the backend refuses the rest.
  if (!checkOrganizationPermission(TRANSACTIONS_PAGE_PERMISSIONS)) return null;

  return (
    <>
      <IconButton
        icon="plus"
        mode="contained"
        accessibilityLabel={dictionary.tooltips.new}
        onPress={() => setOpen(true)}
      />

      {open && type === 'payments' ? (
        <PaymentFormDialog onClose={close} onNotice={onNotice} />
      ) : null}
      {open && type === 'receipts' ? (
        <ReceiptFormDialog onClose={close} onNotice={onNotice} />
      ) : null}
      {open && type === 'transfers' ? (
        <TransferFormDialog onClose={close} onNotice={onNotice} />
      ) : null}
      {open && type === 'journal_vouchers' ? (
        <JournalFormDialog onClose={close} onNotice={onNotice} />
      ) : null}
    </>
  );
}
