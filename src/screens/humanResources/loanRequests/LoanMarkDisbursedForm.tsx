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
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import HrDecisionDialog from '../HrDecisionDialog';

const t = dictionary.hr.loanRequests;

type Props = {
  loanRequest: HrLoanRequest;
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo LoanMarkDisbursedForm: record a disbursement made outside Accounts (for
// organizations without the Accounts & Finance module).
export default function LoanMarkDisbursedForm({ loanRequest, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [reference, setReference] = useState('');
  const [disbursedAt, setDisbursedAt] = useState(new Date().toISOString());
  const [errorMessage, setErrorMessage] = useState('');

  const mutation = useMutation({
    mutationFn: loanRequestsApi.markDisbursed,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', authOrganization?.organization.id, 'loanRequests'],
      });
      onNotice(t.markDisbursed.messages.marked);
      onClose();
    },
    onError: (error) => setErrorMessage(getErrorMessage(error, t.common.somethingWentWrong)),
  });

  return (
    <HrDecisionDialog
      title={t.markDisbursed.title}
      cancelLabel={t.common.cancel}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      actions={[
        {
          label: t.markDisbursed.buttons.markAsDisbursed,
          color: palette.success,
          onPress: () =>
            mutation.mutate({
              id: loanRequest.id,
              reference: reference || undefined,
              disbursed_at: disbursedAt || undefined,
            }),
        },
      ]}
    >
      <TextInput
        mode="outlined"
        label={t.common.referenceOptional}
        placeholder={t.markDisbursed.placeholders.reference}
        multiline
        numberOfLines={2}
        value={reference}
        onChangeText={setReference}
      />
      <DateTimeInput
        label={t.markDisbursed.labels.paymentDateTime}
        value={disbursedAt || null}
        onChange={(value) => setDisbursedAt(value ?? '')}
      />
    </HrDecisionDialog>
  );
}
