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

const t = dictionary.hr.loanRequests;

// Same allowedGroups as web's LedgerSelect in the disburse and receipt forms.
export const LOAN_CASH_LEDGER_GROUPS = [
  'Current Assets',
  'Current Liabilities',
  'Cash and Cash Equivalents',
  'Banks',
  'Accounts Payable',
  'Accounts Receivable',
];

type Props = {
  loanRequest: HrLoanRequest;
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo LoanDisburseForm: pay out an approved loan from a cash/bank ledger.
export default function LoanDisburseForm({ loanRequest, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const ledgerOptions = useLedgerOptions(LOAN_CASH_LEDGER_GROUPS, true);
  const [creditLedgerId, setCreditLedgerId] = useState('');
  const [disbursedAt, setDisbursedAt] = useState(new Date().toISOString());
  const [reference, setReference] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const mutation = useMutation({
    mutationFn: loanRequestsApi.disburse,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', organizationId, 'loanRequests'],
      });
      onNotice(t.disburseForm.messages.disbursed);
      onClose();
    },
    onError: (error) => setErrorMessage(getErrorMessage(error, t.common.somethingWentWrong)),
  });

  return (
    <HrDecisionDialog
      title={t.disburseForm.title}
      cancelLabel={t.common.cancel}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      actions={[
        {
          label: t.disburseForm.buttons.disburse,
          color: palette.success,
          disabled: !creditLedgerId,
          onPress: () =>
            mutation.mutate({
              id: loanRequest.id,
              credit_ledger_id: Number(creditLedgerId),
              disbursed_at: disbursedAt || undefined,
              reference: reference || undefined,
            }),
        },
      ]}
    >
      <SelectInput
        label={t.disburseForm.labels.payFrom}
        options={ledgerOptions}
        value={creditLedgerId}
        onChange={(option) => setCreditLedgerId(option.value)}
      />
      <DateTimeInput
        label={t.disburseForm.labels.paymentDateTime}
        value={disbursedAt || null}
        onChange={(value) => setDisbursedAt(value ?? '')}
      />
      <TextInput
        mode="outlined"
        label={t.common.referenceOptional}
        placeholder={t.disburseForm.placeholders.reference}
        value={reference}
        onChangeText={setReference}
      />
    </HrDecisionDialog>
  );
}
