// Port of live-repo payrollPeriods/tabs/AddAdjustmentsBatchDialog.tsx — the multi-row
// counterpart to the Excel upload for a handful of allowances or deductions.
import { useMutation } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Button, Text } from 'react-native-paper';
import { payrollPeriodsApi } from '../../../../api/modules/humanResources/payrollPeriods/services';
import { SelectInput } from '../../../../components/form/SelectField';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import EmployeeSelector from '../../employees/EmployeeSelector';
import {
  BatchResultPanel,
  BatchRowCard,
  NumberField,
  PeriodDialog,
  PlainTextField,
} from './adjustments/AdjustmentControls';
import { useAdjustmentTypes } from './adjustments/adjustmentQueries';
import { apiErrorMessage, type AdjustmentKind, type BatchResult } from './adjustments/types';

const t = dictionary.hr.payrollPeriods;
const bd = t.batchDialogs;

type Row = {
  key: number;
  employeeId: number | null;
  typeId: number | null;
  amount: number | null;
  remarks: string;
};

const emptyRow = (key: number): Row => ({
  key,
  employeeId: null,
  typeId: null,
  amount: null,
  remarks: '',
});

// Mobile: web's `open` prop is replaced by mounting the dialog only while it is open.
type Props = {
  onClose: () => void;
  payrollPeriodId: number;
  kind: AdjustmentKind;
  onSaved: () => void;
  onNotice: (message: string) => void;
};

export default function AddAdjustmentsBatchDialog({
  onClose,
  payrollPeriodId,
  kind,
  onSaved,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const isAllowance = kind === 'allowance';
  const kindText = isAllowance ? bd.allowance : bd.deduction;
  const typeOptions = useAdjustmentTypes(kind);

  const [nextKey, setNextKey] = useState(1);
  const [rows, setRows] = useState<Row[]>([emptyRow(0)]);
  const [result, setResult] = useState<BatchResult | null>(null);
  const [message, setMessage] = useState('');

  const addRow = () => {
    setRows((prev) => [...prev, emptyRow(nextKey)]);
    setNextKey((k) => k + 1);
  };
  const removeRow = (key: number) =>
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.key !== key) : prev));
  const updateRow = (key: number, patch: Partial<Row>) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  // ---- Save all rows ----
  const saveMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      isAllowance
        ? payrollPeriodsApi.addAllowanceBatch(payload)
        : payrollPeriodsApi.addDeductionBatch(payload),
    onSuccess: (response: any) => {
      const data: BatchResult = response?.data || response;
      setResult(data);
      onSaved();
      if (data.skipped > 0) {
        setMessage(data.message);
      } else {
        onNotice(data.message);
        onClose();
      }
    },
    onError: (error) => setMessage(apiErrorMessage(error)),
  });

  const canSave =
    rows.length > 0 &&
    rows.every((r) => r.employeeId && r.typeId && r.amount !== null && r.amount > 0);

  const handleSave = () => {
    if (!canSave) return;
    saveMutation.mutate({
      payroll_period_id: payrollPeriodId,
      rows: rows.map((r) => ({
        employee_id: r.employeeId,
        [isAllowance ? 'allowance_type_id' : 'deduction_type_id']: r.typeId,
        amount: r.amount,
        remarks: r.remarks || undefined,
      })),
    });
  };

  return (
    <PeriodDialog
      title={kindText.title}
      closeLabel={t.common.close}
      submitLabel={
        rows.length > 1 ? bd.saveRows.replace('{count}', String(rows.length)) : bd.saveRow
      }
      submitting={saveMutation.isPending}
      submitDisabled={!canSave}
      message={message}
      onMessageDismiss={() => setMessage('')}
      onDismiss={onClose}
      onSubmit={handleSave}
    >
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {kindText.intro}
      </Text>
      {result ? <BatchResultPanel result={result} rowError={bd.rowError} /> : null}

      {rows.map((row, index) => (
        <BatchRowCard
          key={row.key}
          title={bd.row.replace('{n}', String(index + 1))}
          canRemove={rows.length > 1}
          removeLabel={t.common.delete}
          onRemove={() => removeRow(row.key)}
        >
          <EmployeeSelector
            value={row.employeeId}
            onChange={(employee) => updateRow(row.key, { employeeId: employee?.id ?? null })}
          />
          <SelectInput
            label={kindText.typeLabel}
            options={typeOptions.map((type) => ({ value: String(type.id), label: type.name }))}
            value={row.typeId ? String(row.typeId) : ''}
            onChange={(option) => updateRow(row.key, { typeId: Number(option.value) })}
          />
          <NumberField
            label={t.common.amount}
            value={row.amount}
            commaSeparated
            onChange={(amount) => updateRow(row.key, { amount })}
          />
          <PlainTextField
            label={t.common.remarks}
            value={row.remarks}
            placeholder={t.common.optional}
            onChange={(remarks) => updateRow(row.key, { remarks })}
          />
        </BatchRowCard>
      ))}

      <Button mode="outlined" icon="plus-circle-outline" onPress={addRow}>
        {bd.addRow}
      </Button>
    </PeriodDialog>
  );
}
