import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { TextInput } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  loanRequestsApi,
  type HrLoanRequest,
} from '../../../api/modules/humanResources/loanRequests/services';
import { useAuth } from '../../../auth/AuthProvider';
import DateTimeInput from '../../../components/form/DateTimeInput';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { useLedgerOptions } from '../../accounts/ledgers/forms/useLedgerOptions';
import HrDecisionDialog from '../HrDecisionDialog';
import { LOAN_CASH_LEDGER_GROUPS } from './LoanDisburseForm';

const t = dictionary.hr.loanRequests;

type Props = {
  loanRequest: HrLoanRequest;
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo LoanReceiptForm: Accounts receipts a repayment HR initiated.
export default function LoanReceiptForm({ loanRequest, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const ledgerOptions = useLedgerOptions(LOAN_CASH_LEDGER_GROUPS, true);
  const initiatedRepayments = (loanRequest.repayments || []).filter(
    (repayment) => repayment.status === 'initiated'
  );
  const [repaymentId, setRepaymentId] = useState(
    initiatedRepayments.length === 1 ? String(initiatedRepayments[0].id) : ''
  );
  const [debitLedgerId, setDebitLedgerId] = useState('');
  const [receiptedAt, setReceiptedAt] = useState(new Date().toISOString());
  const [reference, setReference] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const mutation = useMutation({
    mutationFn: loanRequestsApi.receiptRepayment,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', organizationId, 'loanRequests'],
      });
      void queryClient.invalidateQueries({ queryKey: ['accounts', organizationId] });
      onNotice(t.receiptForm.messages.receipted);
      onClose();
    },
    onError: (error) => setErrorMessage(getErrorMessage(error, t.common.somethingWentWrong)),
  });

  const canSubmit = !!repaymentId && !!debitLedgerId;

  return (
    <HrDecisionDialog
      title={t.receiptForm.title}
      cancelLabel={t.common.cancel}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      actions={[
        {
          label: t.receiptForm.buttons.receipt,
          color: palette.success,
          disabled: !canSubmit,
          onPress: () =>
            mutation.mutate({
              id: Number(repaymentId),
              debit_ledger_id: Number(debitLedgerId),
              receipted_at: receiptedAt || undefined,
              reference: reference || undefined,
            }),
        },
      ]}
    >
      {initiatedRepayments.length > 1 ? (
        <SelectInput
          label={t.receiptForm.labels.initiatedRepayment}
          options={initiatedRepayments.map((repayment) => ({
            value: String(repayment.id),
            label: `${repayment.amount.toLocaleString()}${
              repayment.narration ? ` — ${repayment.narration}` : ''
            }`,
          }))}
          value={repaymentId}
          onChange={(option) => setRepaymentId(option.value)}
        />
      ) : initiatedRepayments[0] ? (
        <TextInput
          mode="outlined"
          label={t.common.amount}
          disabled
          value={initiatedRepayments[0].amount.toLocaleString()}
        />
      ) : null}
      <SelectInput
        label={t.receiptForm.labels.receivedInto}
        options={ledgerOptions}
        value={debitLedgerId}
        onChange={(option) => setDebitLedgerId(option.value)}
      />
      <DateTimeInput
        label={t.receiptForm.labels.receiptDateTime}
        value={receiptedAt || null}
        onChange={(value) => setReceiptedAt(value ?? '')}
      />
      <TextInput
        mode="outlined"
        label={t.common.referenceOptional}
        placeholder={t.receiptForm.placeholders.reference}
        value={reference}
        onChangeText={setReference}
      />
    </HrDecisionDialog>
  );
}
