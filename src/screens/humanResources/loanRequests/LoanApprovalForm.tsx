import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { View } from 'react-native';
import { HelperText, Text, TextInput } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  loanRequestsApi,
  type HrLoanRequest,
  type LoanDecisionStatus,
  type LoanRecoveryMode,
} from '../../../api/modules/humanResources/loanRequests/services';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import DateTimeInput from '../../../components/form/DateTimeInput';
import NumberInput from '../../../components/form/NumberInput';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import HrDecisionDialog from '../HrDecisionDialog';
import LoanRecoveryFields, { getNextPendingLoanLevel } from './LoanRecoveryFields';

const t = dictionary.hr.loanRequests;

type Props = {
  loanRequest: HrLoanRequest;
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo LoanApprovalForm: record this level's decision on a chain-driven loan.
export default function LoanApprovalForm({ loanRequest, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const approvals = loanRequest.approvals || [];
  const latestApproval = approvals[approvals.length - 1];
  const pendingLevel = getNextPendingLoanLevel(loanRequest);
  const ceilingAmount = latestApproval?.amount_approved ?? loanRequest.amount;

  const [amountApproved, setAmountApproved] = useState<number | null>(ceilingAmount);
  const [recoveryMode, setRecoveryMode] = useState<LoanRecoveryMode>(
    latestApproval?.recovery_mode ?? loanRequest.recovery_mode ?? 'installments'
  );
  const [installmentsApproved, setInstallmentsApproved] = useState(
    String(latestApproval?.installments_approved ?? loanRequest.installments ?? '')
  );
  const [installmentAmountApproved, setInstallmentAmountApproved] = useState<number | null>(
    latestApproval?.installment_amount_approved ?? loanRequest.installment_amount_requested ?? null
  );
  const [remarks, setRemarks] = useState('');
  const [approvalDate, setApprovalDate] = useState(new Date().toISOString());
  const [recoveryStartDate, setRecoveryStartDate] = useState<string | null>(
    loanRequest.recovery_start_date ?? null
  );
  const [amountError, setAmountError] = useState('');
  const [installmentsError, setInstallmentsError] = useState('');
  const [remarksError, setRemarksError] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [confirmReject, setConfirmReject] = useState(false);

  // ---- Decision mutation ----
  const mutation = useMutation({
    mutationFn: loanRequestsApi.chainDecision,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', authOrganization?.organization.id, 'loanRequests'],
      });
      onNotice(t.approvalForm.messages.recorded);
      onClose();
    },
    onError: (error) => setErrorMessage(getErrorMessage(error, t.common.somethingWentWrong)),
  });

  const submit = (status: LoanDecisionStatus, chainLevelId: number) => {
    const approved = status === 'approved';
    mutation.mutate({
      loan_request_id: loanRequest.id,
      chain_level_id: chainLevelId,
      status,
      amount_approved: approved ? Number(amountApproved) : undefined,
      recovery_mode: approved ? recoveryMode : undefined,
      installments_approved:
        approved && recoveryMode === 'installments' ? Number(installmentsApproved) : undefined,
      installment_amount_approved:
        approved && recoveryMode === 'fixed_amount' ? Number(installmentAmountApproved) : undefined,
      remarks,
      approval_date: approvalDate || undefined,
      recovery_start_date: approved ? recoveryStartDate || undefined : undefined,
    });
  };

  const handleDecision = (status: LoanDecisionStatus) => {
    if (status !== 'approved' && !remarks.trim()) {
      setRemarksError(t.approvalForm.errors.remarksRequired);
      return;
    }
    if (status === 'approved') {
      if (amountApproved === null || Number(amountApproved) <= 0) {
        setAmountError(t.approvalForm.errors.amountRequired);
        return;
      }
      if (Number(amountApproved) > Number(ceilingAmount)) {
        setAmountError(
          t.approvalForm.errors.cannotExceed.replace(
            '{amount}',
            Number(ceilingAmount).toLocaleString()
          )
        );
        return;
      }
      if (recoveryMode === 'fixed_amount') {
        if (installmentAmountApproved === null || Number(installmentAmountApproved) <= 0) {
          setInstallmentsError(t.approvalForm.errors.deductPerPeriodRequired);
          return;
        }
      } else if (installmentsApproved === '' || Number(installmentsApproved) <= 0) {
        setInstallmentsError(t.approvalForm.errors.installmentsRequired);
        return;
      }
    }
    setAmountError('');
    setInstallmentsError('');
    setRemarksError('');
    const chainLevelId = Number(pendingLevel?.id);
    if (!chainLevelId) {
      setErrorMessage(t.approvalForm.messages.pendingLevelNotFound);
      return;
    }
    if (status === 'rejected') {
      setConfirmReject(true);
      return;
    }
    submit(status, chainLevelId);
  };

  return (
    <HrDecisionDialog
      title={t.approvalForm.title}
      cancelLabel={t.common.cancel}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      actions={[
        {
          label: t.approvalForm.buttons.reject,
          color: palette.error,
          onPress: () => handleDecision('rejected'),
        },
        {
          label: t.approvalForm.buttons.hold,
          color: palette.warning,
          onPress: () => handleDecision('on hold'),
        },
        {
          label: t.approvalForm.buttons.approve,
          color: palette.success,
          onPress: () => handleDecision('approved'),
        },
      ]}
    >
      {pendingLevel?.label ? (
        <View style={{ borderWidth: 1, borderRadius: 8, padding: 12, borderColor: palette.info }}>
          <Text style={{ color: palette.textPrimary }}>
            {t.approvalForm.decidingAs.replace('{label}', pendingLevel.label)}
            {pendingLevel.role?.name ? ` (${pendingLevel.role.name})` : ''}
          </Text>
        </View>
      ) : null}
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
            {t.approvalForm.helpers.max.replace('{amount}', Number(ceilingAmount).toLocaleString())}
          </HelperText>
        ) : null}
      </View>
      <LoanRecoveryFields
        recoveryMode={recoveryMode}
        onRecoveryModeChange={(mode) => {
          setInstallmentsError('');
          setRecoveryMode(mode);
        }}
        installments={installmentsApproved}
        onInstallmentsChange={(value) => {
          setInstallmentsError('');
          setInstallmentsApproved(value);
        }}
        installmentsLabel={t.approvalForm.labels.installmentsApproved}
        installmentsError={installmentsError}
        fixedAmount={installmentAmountApproved}
        onFixedAmountChange={(value) => {
          setInstallmentsError('');
          setInstallmentAmountApproved(value);
        }}
        fixedAmountError={installmentsError}
        recoveryStartDate={recoveryStartDate}
        onRecoveryStartDateChange={setRecoveryStartDate}
      />
      <DateTimeInput
        label={t.approvalForm.labels.approvalDateTime}
        value={approvalDate || null}
        onChange={(value) => setApprovalDate(value ?? '')}
      />
      <View>
        <TextInput
          mode="outlined"
          label={t.approvalForm.labels.remarks}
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
      <ConfirmDialog
        visible={confirmReject}
        title={t.approvalForm.dialog.rejectTitle}
        message={t.approvalForm.dialog.rejectContent}
        confirmLabel={t.approvalForm.buttons.reject}
        onCancel={() => setConfirmReject(false)}
        onConfirm={() => {
          setConfirmReject(false);
          submit('rejected', Number(pendingLevel?.id));
        }}
      />
    </HrDecisionDialog>
  );
}
