// Edit dialog of live-repo payrollPeriods/tabs/PayrollPeriodAdvancesTab.tsx.
import { useMutation } from '@tanstack/react-query';
import React, { useState } from 'react';
import { TextInput } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import { payrollPeriodsApi } from '../../../../api/modules/humanResources/payrollPeriods/services';
import { dictionary } from '../../../../i18n';
import NumberInput from '../../../../components/form/NumberInput';
import FormDialog from '../../../../components/common/FormDialog';
import type { PeriodAdvance } from './advanceTypes';

const t = dictionary.hr.payrollPeriods;

type Props = {
  advance: PeriodAdvance;
  onClose: () => void;
  onSaved: () => void;
};

export default function EditAdvanceDialog({ advance, onClose, onSaved }: Props) {
  const [editAmount, setEditAmount] = useState<number>(advance.amount);
  const [editRemarks, setEditRemarks] = useState<string>(advance.remarks || '');
  const [errorMessage, setErrorMessage] = useState('');

  // ---- Update advance ----
  const editAdvanceMutation = useMutation({
    mutationFn: (payload: { id: number; amount: number; remarks: string }) =>
      payrollPeriodsApi.updateAdvance(payload),
    onSuccess: onSaved,
    onError: (error) => setErrorMessage(getErrorMessage(error)),
  });

  return (
    <FormDialog
      title={t.advancesTab.editTitle}
      cancelLabel={t.common.cancel}
      submitLabel={t.common.save}
      submitting={editAdvanceMutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={() => {
        // Web disables Save while the amount is not above zero.
        if (editAmount <= 0) return;
        editAdvanceMutation.mutate({ id: advance.id, amount: editAmount, remarks: editRemarks });
      }}
    >
      <NumberInput
        label={`${t.common.amount} *`}
        value={editAmount}
        onChange={(value) => setEditAmount(value ?? 0)}
      />
      <TextInput
        mode="outlined"
        label={t.common.remarks}
        placeholder={t.advancesTab.remarksPlaceholder}
        multiline
        numberOfLines={3}
        value={editRemarks}
        onChangeText={setEditRemarks}
        style={{ marginTop: 16 }}
      />
    </FormDialog>
  );
}
