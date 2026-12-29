import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { Button } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import { journalsApi } from '../../../../api/modules/accounts/transactions/journals/services';
import type {
  JournalVoucherTransaction,
  TransactionCancellation,
} from '../../../../api/modules/accounts/transactions/types';
import { useAuth } from '../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { LabeledInput } from '../../recurringTransactions/recurringInputs';
import { transactionKeys, useTransactionDateBounds } from '../transactionHelpers';

const t = dictionary.accountsExtra.journalsRecurring.journalActions;

type Props = {
  transaction: JournalVoucherTransaction;
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Port of CancelJournalVoucherDialog in live-repo accounts/transactions/journals/
// JournalItemAction.tsx: a reason and a cancellation date (within the backdate / postdate range).
export default function CancelJournalDialog({ transaction, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const [reason, setReason] = useState('');
  const [cancellationDate, setCancellationDate] = useState(() => dayjs().toISOString());
  const [notice, setNotice] = useState('');
  const { minDate, maxDate } = useTransactionDateBounds(
    [PERMISSIONS.ACCOUNTS_TRANSACTIONS_BACKDATE, PERMISSIONS.JOURNAL_VOUCHERS_BACKDATE],
    [PERMISSIONS.ACCOUNTS_TRANSACTIONS_POSTDATE, PERMISSIONS.JOURNAL_VOUCHERS_POSTDATE]
  );

  const cancelJournal = useMutation({
    mutationFn: (vars: TransactionCancellation) => journalsApi.cancel(transaction.id, vars),
    onSuccess: (data) => {
      if (data?.message) onNotice(data.message);
      void queryClient.invalidateQueries({
        queryKey: transactionKeys.all(authOrganization?.organization.id),
      });
      onClose();
    },
    // Web shows the error in a snackbar and keeps the dialog open.
    onError: (error) => setNotice(getErrorMessage(error)),
  });

  return (
    <FullScreenDialog
      title={format(t.cancelTitle, { voucherNo: transaction.voucherNo })}
      closeLabel={t.close}
      onDismiss={onClose}
      dismissable={!cancelJournal.isPending}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      footer={
        <>
          <Button onPress={onClose} disabled={cancelJournal.isPending}>
            {t.close}
          </Button>
          <Button
            mode="contained"
            buttonColor={palette.error}
            loading={cancelJournal.isPending}
            disabled={!reason.trim() || cancelJournal.isPending}
            onPress={() => cancelJournal.mutate({ reason, cancellation_date: cancellationDate })}
          >
            {t.confirmCancel}
          </Button>
        </>
      }
    >
      <LabeledInput label={t.reason} value={reason} multiline onChangeText={setReason} />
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
