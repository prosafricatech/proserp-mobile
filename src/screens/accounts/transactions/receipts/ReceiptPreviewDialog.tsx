import React from 'react';
import { StyleSheet } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { useAuth } from '../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import ReceiptDocumentDialog from './ReceiptDocumentDialog';

const x = dictionary.accountsExtra.receiptsTransfers;

export type ReceiptPreviewDialogProps = {
  open: boolean;
  receiptId: number | null;
  onClose: () => void;
};

// Port of live-repo accounts/transactions/receipts/ReceiptPreviewDialog.tsx: the read-only receipt
// document opened from a voucher number elsewhere (the receipts of a customer invoice or a fuel
// voucher invoice), without the row's action menu. Web gates it like the backend route
// (AccountsTransactions:Read or Receipts:Read), not with the row's AccountsMasters:Read.
export default function ReceiptPreviewDialog({
  open,
  receiptId,
  onClose,
}: ReceiptPreviewDialogProps) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();

  if (!open) return null;

  const canView = checkOrganizationPermission([
    PERMISSIONS.ACCOUNTS_TRANSACTIONS_READ,
    PERMISSIONS.RECEIPTS_READ,
  ]);

  // Web shows the message under its close button; with no receipt it shows the load failure.
  if (!canView || !receiptId) {
    return (
      <FullScreenDialog
        title=""
        closeLabel={x.actions.close}
        onDismiss={onClose}
        footer={
          <Button mode="outlined" onPress={onClose}>
            {x.actions.close}
          </Button>
        }
      >
        <Text style={[styles.message, { color: palette.error }]}>
          {canView ? x.receipt.loadFailed : x.preview.noPermission}
        </Text>
      </FullScreenDialog>
    );
  }

  return <ReceiptDocumentDialog receiptId={receiptId} onClose={onClose} />;
}

const styles = StyleSheet.create({
  message: { textAlign: 'center', marginTop: 16 },
});
