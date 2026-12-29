import { useMutation } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import {
  posSaleReceiptsApi,
  type SaleReceipt,
} from '../../../../../api/modules/pos/sales/receipts/services';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import { dictionary, format } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import AttachmentForm from '../../../../filesShelf/attachments/AttachmentForm';
import { ReceiptDocumentDialog } from './ReceiptDialogs';
import { useInvalidateReceipts } from './receiptQueries';

const x = dictionary.posExtra.deliveries;

type Dialog = 'document' | 'attachments' | 'delete';

type Props = {
  receipt: SaleReceipt;
  saleId: number;
  onNotice: (message: string) => void;
};

// Port of live-repo pos/counter/salesListItem/receipt/SaleReceiptItemAction.tsx with the row
// buttons web keeps in SaleReceipts.tsx: view the voucher, attachments and delete. Web's
// EditReceipt dialog is never opened (no button sets it), so it is not ported.
export default function SaleReceiptItemAction({ receipt, saleId, onNotice }: Props) {
  const { palette } = useAppTheme();
  const invalidateReceipts = useInvalidateReceipts();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);
  const number = { number: receipt.voucherNo };

  // ---------- delete ----------
  const deleteReceipt = useMutation({
    mutationFn: () => posSaleReceiptsApi.remove(receipt.id),
    onSuccess: (data) => {
      onNotice(data?.message || x.receipts.deleted);
      invalidateReceipts(saleId);
    },
    onError: (error) => onNotice(getErrorMessage(error, x.common.failed)),
  });

  return (
    <View style={styles.actions}>
      <IconButton
        icon="clipboard-search-outline"
        size={20}
        accessibilityLabel={format(x.receipts.view, { voucherNo: receipt.voucherNo })}
        onPress={() => setDialog('document')}
      />
      <IconButton
        icon="paperclip"
        size={20}
        accessibilityLabel={format(x.common.attachments, number)}
        onPress={() => setDialog('attachments')}
      />
      {/* WEB-QUIRK: web offers Delete without checking a Receipts permission. */}
      <IconButton
        icon="delete-outline"
        size={20}
        iconColor={palette.error}
        accessibilityLabel={format(x.common.delete, number)}
        disabled={deleteReceipt.isPending}
        onPress={() => setDialog('delete')}
      />

      {dialog === 'document' ? <ReceiptDocumentDialog receipt={receipt} onDismiss={close} /> : null}

      <AttachmentForm
        visible={dialog === 'attachments'}
        onDismiss={close}
        attachmentable_id={Number(receipt.id)}
        attachmentable_type="receipt"
        attachment_name="Receipt"
        attachment_sourceNo={receipt.voucherNo}
      />

      {/* Web closes the confirmation at once and deletes in the background. */}
      <ConfirmDialog
        visible={dialog === 'delete'}
        title={x.common.deleteTitle}
        message={x.receipts.deleteMessage}
        confirmLabel={x.common.yes}
        onCancel={close}
        onConfirm={() => {
          close();
          deleteReceipt.mutate();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap' },
});
