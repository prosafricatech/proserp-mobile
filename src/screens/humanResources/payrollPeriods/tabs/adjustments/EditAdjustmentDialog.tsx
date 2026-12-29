// Port of the allowance/deduction "Edit" dialog inside live-repo PayrollPeriodAdjustmentsTab
// (amount + remarks only).
import { useMutation } from '@tanstack/react-query';
import React, { useState } from 'react';
import { payrollPeriodsApi } from '../../../../../api/modules/humanResources/payrollPeriods/services';
import { dictionary } from '../../../../../i18n';
import { NumberField, PeriodDialog, PlainTextField } from './AdjustmentControls';
import {
  apiErrorMessage,
  type AdjustmentKind,
  type PeriodAllowance,
  type PeriodDeduction,
} from './types';

const t = dictionary.hr.payrollPeriods;
const tab = t.adjustmentsTab;

type Props = {
  kind: AdjustmentKind;
  item: PeriodAllowance | PeriodDeduction;
  onDismiss: () => void;
  onSaved: (message: string) => void;
};

export default function EditAdjustmentDialog({ kind, item, onDismiss, onSaved }: Props) {
  const isAllowance = kind === 'allowance';
  const [amount, setAmount] = useState<number>(item.amount);
  const [remarks, setRemarks] = useState(item.remarks || '');
  const [message, setMessage] = useState('');

  // ---- Save ----
  const mutation = useMutation({
    mutationFn: (payload: { id: number; amount: number; remarks: string }) =>
      isAllowance
        ? payrollPeriodsApi.updateAllowance(payload)
        : payrollPeriodsApi.updateDeduction(payload),
    onSuccess: () => {
      onSaved(isAllowance ? tab.messages.allowanceUpdated : tab.messages.deductionUpdated);
      onDismiss();
    },
    onError: (error) => setMessage(apiErrorMessage(error)),
  });

  return (
    <PeriodDialog
      title={isAllowance ? tab.edit.editAllowance : tab.edit.editDeduction}
      closeLabel={t.common.cancel}
      submitLabel={t.common.save}
      submitting={mutation.isPending}
      submitDisabled={amount <= 0}
      message={message}
      onMessageDismiss={() => setMessage('')}
      onDismiss={onDismiss}
      onSubmit={() => mutation.mutate({ id: item.id, amount, remarks })}
    >
      {/* Web: sanitizedNumber(value) || 0 */}
      <NumberField
        label={`${t.common.amount} *`}
        value={amount}
        commaSeparated
        onChange={(next) => setAmount(next || 0)}
      />
      <PlainTextField
        label={t.common.remarks}
        value={remarks}
        onChange={setRemarks}
        placeholder={tab.edit.remarksPlaceholder}
        multiline
      />
    </PeriodDialog>
  );
}
