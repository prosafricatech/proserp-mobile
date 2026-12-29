import dayjs from 'dayjs';
import React from 'react';
import { View } from 'react-native';
import { HelperText, TextInput } from 'react-native-paper';
import type {
  HrLoanRequest,
  LoanRecoveryMode,
} from '../../../api/modules/humanResources/loanRequests/services';
import MonthInput from '../../../components/form/MonthInput';
import NumberInput from '../../../components/form/NumberInput';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';
import { getLoanApprovalDecision } from './LoanRequestPreview';

const t = dictionary.hr.loanRequests;

// live-repo loanApprovalUtils.getNextPendingLoanLevel.
export const getNextPendingLoanLevel = (loanRequest: HrLoanRequest | undefined) => {
  if (!loanRequest) return undefined;
  const levels = [...(loanRequest.approval_chain?.levels || [])].sort(
    (a, b) => Number(a.position_index || 0) - Number(b.position_index || 0)
  );
  if (!levels.length) return undefined;
  const approvals = loanRequest.approvals || [];
  const latestApproval = approvals[approvals.length - 1];
  if (!latestApproval) return levels[0];
  if (getLoanApprovalDecision(latestApproval) !== 'approved') return undefined;
  const latestLevelId = Number(
    latestApproval.chain_level_id || latestApproval.approval_chain_level_id
  );
  if (!latestLevelId) return levels[0];
  const latestLevelIndex = levels.findIndex((level) => Number(level.id) === latestLevelId);
  if (latestLevelIndex < 0) return undefined;
  return levels[latestLevelIndex + 1];
};

type Props = {
  recoveryMode: LoanRecoveryMode;
  onRecoveryModeChange: (mode: LoanRecoveryMode) => void;
  installments: string;
  onInstallmentsChange: (value: string) => void;
  installmentsLabel: string;
  installmentsError?: string;
  fixedAmount: number | null;
  onFixedAmountChange: (value: number | null) => void;
  fixedAmountError?: string;
  recoveryStartDate: string | null;
  onRecoveryStartDateChange: (value: string | null) => void;
  // Fields the web form places between the recovery amount and the start month.
  beforeRecoveryStart?: React.ReactNode;
};

// The recovery block shared by the HR loan request, chain approval and direct decision forms:
// recovery mode, then installments or a fixed per-period amount, then the optional start month.
export default function LoanRecoveryFields({
  recoveryMode,
  onRecoveryModeChange,
  installments,
  onInstallmentsChange,
  installmentsLabel,
  installmentsError,
  fixedAmount,
  onFixedAmountChange,
  fixedAmountError,
  recoveryStartDate,
  onRecoveryStartDateChange,
  beforeRecoveryStart,
}: Props) {
  return (
    <>
      <SelectInput
        label={t.approvalForm.labels.recoveryMode}
        options={[
          { value: 'installments', label: t.approvalForm.labels.byInstallmentCount },
          { value: 'fixed_amount', label: t.approvalForm.labels.byFixedAmount },
        ]}
        value={recoveryMode}
        onChange={(option) => onRecoveryModeChange(option.value as LoanRecoveryMode)}
      />
      {recoveryMode === 'fixed_amount' ? (
        <View>
          <NumberInput
            label={t.approvalForm.labels.amountToDeductPerPeriod}
            value={fixedAmount}
            error={fixedAmountError}
            onChange={onFixedAmountChange}
          />
          {!fixedAmountError ? (
            <HelperText type="info">{t.approvalForm.helpers.installmentsDerived}</HelperText>
          ) : null}
        </View>
      ) : (
        <View>
          <TextInput
            mode="outlined"
            label={installmentsLabel}
            keyboardType="number-pad"
            value={installments}
            error={!!installmentsError}
            onChangeText={(text) => onInstallmentsChange(text.replace(/[^0-9.]/g, ''))}
          />
          {installmentsError ? <HelperText type="error">{installmentsError}</HelperText> : null}
        </View>
      )}
      {beforeRecoveryStart}
      <MonthInput
        label={t.approvalForm.labels.recoveryStartOptional}
        value={recoveryStartDate}
        onChange={onRecoveryStartDateChange}
        monthNames={t.statement.months}
        minMonth={dayjs().startOf('month').format('YYYY-MM-DD')}
        helperText={t.approvalForm.helpers.recoveryStartBlank}
        clearLabel={dictionary.processApproval.clearDate}
        cancelLabel={t.common.cancel}
      />
    </>
  );
}
