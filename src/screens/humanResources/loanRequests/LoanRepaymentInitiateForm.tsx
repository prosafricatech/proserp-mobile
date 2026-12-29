import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { View } from 'react-native';
import { HelperText, Text, TextInput } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  loanRequestsApi,
  type HrLoanRequest,
} from '../../../api/modules/humanResources/loanRequests/services';
import { useAuth } from '../../../auth/AuthProvider';
import NumberInput from '../../../components/form/NumberInput';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import HrDecisionDialog from '../HrDecisionDialog';

const t = dictionary.hr.loanRequests;

type Props = {
  loanRequest: HrLoanRequest;
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo LoanRepaymentInitiateForm: HR records a manual repayment amount; Accounts
// receipts it later.
export default function LoanRepaymentInitiateForm({ loanRequest, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState<number | null>(null);
  const [narration, setNarration] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const mutation = useMutation({
    mutationFn: loanRequestsApi.initiateRepayment,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', authOrganization?.organization.id, 'loanRequests'],
      });
      onNotice(t.repaymentInitiate.messages.initiated);
      onClose();
    },
    onError: (error) => setErrorMessage(getErrorMessage(error, t.common.somethingWentWrong)),
  });

  // Same ceiling the backend enforces: outstanding balance net of anything already
  // initiated and awaiting receipt.
  const alreadyInitiated = (loanRequest.repayments || [])
    .filter((repayment) => repayment.status === 'initiated')
    .reduce((sum, repayment) => sum + Number(repayment.amount), 0);
  const requestable = Math.max(0, (loanRequest.outstanding_balance ?? Infinity) - alreadyInitiated);
  const numericAmount = Number(amount ?? 0);
  const exceedsRequestable = Number.isFinite(requestable) && numericAmount > requestable + 0.01;
  const canSubmit = numericAmount > 0 && !exceedsRequestable;

  return (
    <HrDecisionDialog
      title={t.repaymentInitiate.title}
      cancelLabel={t.common.cancel}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      actions={[
        {
          label: t.repaymentInitiate.title,
          color: palette.success,
          disabled: !canSubmit,
          onPress: () =>
            mutation.mutate({
              id: loanRequest.id,
              amount: numericAmount,
              narration: narration || undefined,
            }),
        },
      ]}
    >
      {typeof loanRequest.outstanding_balance === 'number' ? (
        <View style={{ borderWidth: 1, borderRadius: 8, padding: 12, borderColor: palette.info }}>
          <Text style={{ color: palette.textPrimary }}>
            {`${t.repaymentInitiate.outstandingBalance} ${loanRequest.outstanding_balance.toLocaleString()}`}
            {alreadyInitiated > 0
              ? ` ${t.repaymentInitiate.alreadyInitiated
                  .replace('{initiated}', alreadyInitiated.toLocaleString())
                  .replace('{left}', requestable.toLocaleString())}`
              : ''}
          </Text>
        </View>
      ) : null}
      <NumberInput
        label={t.common.amount}
        value={amount}
        error={
          exceedsRequestable
            ? t.repaymentInitiate.cannotExceed.replace('{amount}', requestable.toLocaleString())
            : undefined
        }
        onChange={setAmount}
      />
      <TextInput
        mode="outlined"
        label={t.repaymentInitiate.labels.narrationOptional}
        placeholder={t.repaymentInitiate.placeholders.narration}
        multiline
        numberOfLines={2}
        value={narration}
        onChangeText={setNarration}
      />
      <HelperText type="info">{t.repaymentInitiate.note}</HelperText>
    </HrDecisionDialog>
  );
}
