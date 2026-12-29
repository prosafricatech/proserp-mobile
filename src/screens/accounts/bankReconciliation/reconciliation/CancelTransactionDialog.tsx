import React, { useState } from 'react';
import { Button } from 'react-native-paper';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import LabeledInput from './LabeledInput';

const t = dictionary.accounts.forms.bankReconciliation.cancelTransaction;

type Props = {
  loading: boolean;
  // The cancel request's error, shown inside the dialog (web's snackbar over the open dialog).
  notice?: string;
  onNoticeDismiss?: () => void;
  onClose: () => void;
  onConfirm: (reason: string) => void;
};

// Port of live-repo accounts/bankReconciliation/reconciliation/CancelTransactionDialog.tsx: asks
// for the reason; the row that opens it runs the cancel request.
export default function CancelTransactionDialog({
  loading,
  notice,
  onNoticeDismiss,
  onClose,
  onConfirm,
}: Props) {
  const { palette } = useAppTheme();
  const [reason, setReason] = useState('');

  return (
    <FullScreenDialog
      title={t.title}
      closeLabel={t.buttons.back}
      onDismiss={onClose}
      dismissable={!loading}
      notice={notice}
      onNoticeDismiss={onNoticeDismiss}
      footer={
        <>
          <Button onPress={onClose} disabled={loading}>
            {t.buttons.back}
          </Button>
          <Button
            mode="contained"
            buttonColor={palette.error}
            disabled={!reason.trim() || loading}
            loading={loading}
            onPress={() => onConfirm(reason)}
          >
            {t.buttons.cancelTransaction}
          </Button>
        </>
      }
    >
      <LabeledInput
        label={t.labels.reason}
        value={reason}
        onChangeText={setReason}
        multiline
        numberOfLines={2}
        autoFocus
      />
    </FullScreenDialog>
  );
}
