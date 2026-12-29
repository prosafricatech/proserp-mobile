import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { View } from 'react-native';
import { HelperText, TextInput } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  loanRequestsApi,
  type HrLoanRequest,
  type LoanRecoveryMode,
} from '../../../api/modules/humanResources/loanRequests/services';
import { useAuth } from '../../../auth/AuthProvider';
import DateTimeInput from '../../../components/form/DateTimeInput';
import NumberInput from '../../../components/form/NumberInput';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import HrDecisionDialog from '../HrDecisionDialog';
import LoanRecoveryFields from './LoanRecoveryFields';

export type LoanDirectDecisionMode = 'approve' | 'reject';

const t = dictionary.hr.loanRequests;

type Props = {
  mode: LoanDirectDecisionMode;
  loanRequest: HrLoanRequest;
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo LoanDirectDecisionForm: decide a loan that has no approval chain.
export default function LoanDirectDecisionForm({ mode, loanRequest, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const isApprove = mode === 'approve';
  const [amountApproved, setAmountApproved] = useState<number | null>(loanRequest.amount);
  const [installmentsApproved, setInstallmentsApproved] = useState(
    loanRequest.installments != null ? String(loanRequest.installments) : ''
  );
  const [recoveryMode, setRecoveryMode] = useState<LoanRecoveryMode>(
    loanRequest.recovery_mode ?? 'installments'
  );
  const [installmentAmountApproved, setInstallmentAmountApproved] = useState<number | null>(
    loanRequest.installment_amount_requested ?? null
  );
  const [remarks, setRemarks] = useState('');
  const [reviewedAt, setReviewedAt] = useState(new Date().toISOString());
  const [recoveryStartDate, setRecoveryStartDate] = useState<string | null>(
    loanRequest.recovery_start_date ?? null
  );
  const [amountError, setAmountError] = useState('');
  const [remarksError, setRemarksError] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // ---- Decision mutation ----
  const mutation = useMutation({
    mutationFn: isApprove ? loanRequestsApi.approve : loanRequestsApi.reject,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', authOrganization?.organization.id, 'loanRequests'],
      });
      onNotice(isApprove ? t.directDecision.approvedMessage : t.directDecision.rejectedMessage);
      onClose();
    },
    onError: (error) => setErrorMessage(getErrorMessage(error, t.common.somethingWentWrong)),
  });

  const submit = () => {
    if (!isApprove && !remarks.trim()) {
      setRemarksError(t.approvalForm.errors.remarksRequired);
      return;
    }
    if (isApprove && amountApproved !== null && amountApproved > Number(loanRequest.amount)) {
      setAmountError(
        t.approvalForm.errors.cannotExceed.replace(
          '{amount}',
          Number(loanRequest.amount).toLocaleString()
        )
      );
      return;
    }
    setAmountError('');
    setRemarksError('');
    mutation.mutate({
      id: loanRequest.id,
      amount_approved: isApprove && amountApproved !== null ? amountApproved : undefined,
      recovery_mode: isApprove ? recoveryMode : undefined,
      installments_approved:
        isApprove && recoveryMode === 'installments' && installmentsApproved !== ''
          ? Number(installmentsApproved)
          : undefined,
      installment_amount_approved:
        isApprove && recoveryMode === 'fixed_amount' && installmentAmountApproved !== null
          ? installmentAmountApproved
          : undefined,
      remarks: remarks || undefined,
      reviewed_at: reviewedAt || undefined,
      recovery_start_date: isApprove ? recoveryStartDate || undefined : undefined,
    });
  };

  return (
    <HrDecisionDialog
      title={isApprove ? t.directDecision.titleApprove : t.directDecision.titleReject}
      cancelLabel={t.common.cancel}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      actions={[
        {
          label: isApprove ? t.approvalForm.buttons.approve : t.approvalForm.buttons.reject,
          color: isApprove ? palette.success : palette.error,
          onPress: submit,
        },
      ]}
    >
      {isApprove ? (
        <>
          <View>
            <NumberInput
              label={t.approvalForm.labels.amountApproved}
              value={amountApproved}
              error={amountError}
              onChange={(value) => {
                setAmountError('');
                setAmountApproved(value);
              }}
            />
            {!amountError ? (
              <HelperText type="info">
                {t.directDecision.amountHelper.replace(
                  '{amount}',
                  Number(loanRequest.amount).toLocaleString()
                )}
              </HelperText>
            ) : null}
          </View>
          <LoanRecoveryFields
            recoveryMode={recoveryMode}
            onRecoveryModeChange={setRecoveryMode}
            installments={installmentsApproved}
            onInstallmentsChange={setInstallmentsApproved}
            installmentsLabel={t.approvalForm.labels.installmentsApproved}
            fixedAmount={installmentAmountApproved}
            onFixedAmountChange={setInstallmentAmountApproved}
            recoveryStartDate={recoveryStartDate}
            onRecoveryStartDateChange={setRecoveryStartDate}
          />
        </>
      ) : null}
      <DateTimeInput
        label={isApprove ? t.directDecision.approvalDateTime : t.directDecision.rejectionDateTime}
        value={reviewedAt || null}
        onChange={(value) => setReviewedAt(value ?? '')}
      />
      <View>
        <TextInput
          mode="outlined"
          label={`${t.approvalForm.labels.remarks}${isApprove ? '' : ' *'}`}
          multiline
          numberOfLines={2}
          value={remarks}
          error={!!remarksError}
          onChangeText={(text) => {
            setRemarksError('');
            setRemarks(text);
          }}
        />
        {remarksError ? <HelperText type="error">{remarksError}</HelperText> : null}
      </View>
    </HrDecisionDialog>
  );
}
