import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Text, TextInput } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import type {
  TransactionCancellation,
  TransactionMessage,
} from '../../../api/modules/accounts/transactions/types';
import { useAuth } from '../../../auth/AuthProvider';
import FullScreenDialog from '../../../components/common/FullScreenDialog';
import DateTimeInput from '../../../components/form/DateTimeInput';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { transactionKeys, useTransactionDateBounds } from './transactionHelpers';

// The Cancel dialog of the transaction item actions (web CancelPaymentDialog in
// PaymentItemAction, and its receipt/transfer/journal twins): a reason and a cancellation date
// within the user's backdate/postdate bounds. Cancelling posts a reversing entry; the
// transaction stays on record.

const t = dictionary.accountsExtra.transactions.paymentActions;

type Props = {
  voucherNo: string;
  // The type's confirm button, e.g. "Cancel Payment".
  confirmLabel: string;
  backdatePermissions: string[];
  postdatePermissions: string[];
  // The type's cancel service call.
  cancel: (body: TransactionCancellation) => Promise<TransactionMessage>;
  // Extra invalidation after a successful cancel (the transactions list is always refreshed).
  onCancelled?: () => void;
  onClose: () => void;
  onNotice?: (message: string) => void;
};

export default function CancelTransactionDialog({
  voucherNo,
  confirmLabel,
  backdatePermissions,
  postdatePermissions,
  cancel,
  onCancelled,
  onClose,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const { minDate, maxDate } = useTransactionDateBounds(backdatePermissions, postdatePermissions);

  const [reason, setReason] = useState('');
  const [cancellationDate, setCancellationDate] = useState(() => dayjs().toISOString());
  const [notice, setNotice] = useState('');

  // ---- Mutation ----

  const cancelMutation = useMutation({
    mutationFn: cancel,
    onSuccess: (data) => {
      if (data?.message) onNotice?.(data.message);
      void queryClient.invalidateQueries({
        queryKey: transactionKeys.all(authOrganization?.organization.id),
      });
      onCancelled?.();
      onClose();
    },
    onError: (error) => setNotice(getErrorMessage(error)),
  });

  return (
    <FullScreenDialog
      title={format(t.cancelTitle, { voucherNo })}
      closeLabel={t.close}
      onDismiss={onClose}
      dismissable={!cancelMutation.isPending}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      footer={
        <>
          <Button onPress={onClose} disabled={cancelMutation.isPending}>
            {t.close}
          </Button>
          <Button
            mode="contained"
            buttonColor={palette.error}
            loading={cancelMutation.isPending}
            disabled={!reason.trim() || cancelMutation.isPending}
            onPress={() => cancelMutation.mutate({ reason, cancellation_date: cancellationDate })}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <View>
        <Text style={[styles.label, { color: palette.textSecondary }]}>{t.reason}</Text>
        <TextInput
          mode="outlined"
          multiline
          numberOfLines={2}
          value={reason}
          onChangeText={setReason}
          accessibilityLabel={t.reason}
          outlineStyle={styles.outline}
          outlineColor={palette.divider}
          activeOutlineColor={palette.primary}
          textColor={palette.textPrimary}
          style={[styles.reason, { backgroundColor: palette.paper }]}
        />
      </View>
      <DateTimeInput
        label={t.cancellationDate}
        value={cancellationDate}
        minDate={minDate}
        maxDate={maxDate}
        onChange={(value) => {
          if (value) setCancellationDate(value);
        }}
      />
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
  reason: { minHeight: 64 },
});
