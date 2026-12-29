import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { recurringTransactionsApi } from '../../../api/modules/accounts/recurringTransactions/services';
import FullScreenDialog from '../../../components/common/FullScreenDialog';
import { dictionary, format } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { ClosingNotice } from './recurringInputs';
import { useRecurringKeys } from './recurringQueries';
import RecurringScheduleFields from './RecurringScheduleFields';
import {
  defaultStartDate,
  emptyScheduleForm,
  isScheduleFormComplete,
  toSchedulePayload,
  type ScheduleForm,
  type ScheduleTransactionType,
} from './recurringUtils';

const t = dictionary.accounts.recurringTransactions.form;

export type RepeatTransactionSource = {
  id: number;
  voucherNo?: string;
  narration?: string;
  transaction_date?: string;
};

export type RepeatTransactionDialogProps = {
  type: ScheduleTransactionType;
  transaction: RepeatTransactionSource;
  onClose: () => void;
  // Shows web's success snackbar in the caller once the dialog has closed. Without it the dialog
  // shows the message itself before it closes.
  onNotice?: (message: string) => void;
};

// Port of live-repo accounts/recurringTransactions/RepeatTransactionDialogContent.tsx as a whole
// dialog: the "Repeat" row action of payments, receipts, transfers and journals (show it only with
// RECURRING_TRANSACTIONS_CREATE and canRepeatTransaction(transaction)). It sets up a schedule from
// a transaction that already exists: the server copies its lines, ledgers, currency and cost
// centers as they are now, so the user only chooses when and how often.
export default function RepeatTransactionDialog({
  type,
  transaction,
  onClose,
  onNotice,
}: RepeatTransactionDialogProps) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const keys = useRecurringKeys();
  const [notice, setNotice] = useState('');
  const [doneMessage, setDoneMessage] = useState<string | null>(null);

  const [form, setForm] = useState<ScheduleForm>(() =>
    emptyScheduleForm(
      [transaction.voucherNo, transaction.narration].filter(Boolean).join(' - '),
      defaultStartDate(transaction.transaction_date)
    )
  );

  // ---- Create the schedule ----
  const create = useMutation({
    mutationFn: () =>
      recurringTransactionsApi.createFromTransaction({
        type,
        id: transaction.id,
        schedule: toSchedulePayload(form),
      }),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: keys.list });
      const message = data?.message ?? t.messages.created;
      if (onNotice) {
        onNotice(message);
        onClose();
      } else {
        setDoneMessage(message);
      }
    },
    onError: (error) => setNotice(getErrorMessage(error)),
  });

  if (doneMessage !== null) return <ClosingNotice message={doneMessage} onClose={onClose} />;

  return (
    <FullScreenDialog
      title={t.repeatTitle}
      closeLabel={t.buttons.cancel}
      onDismiss={onClose}
      dismissable={!create.isPending}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      footer={
        <>
          <Button onPress={onClose} disabled={create.isPending}>
            {t.buttons.cancel}
          </Button>
          <Button
            mode="contained"
            loading={create.isPending}
            disabled={create.isPending || !isScheduleFormComplete(form)}
            onPress={() => create.mutate()}
          >
            {t.buttons.create}
          </Button>
        </>
      }
    >
      <Text style={[styles.intro, { color: palette.textSecondary }]}>
        {format(t.repeatIntro, { voucherNo: transaction.voucherNo ?? '' })}
      </Text>
      <RecurringScheduleFields form={form} setForm={setForm} />
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  intro: { lineHeight: 20 },
});
