// Port of live-repo payrollPeriods/tabs/LogOvertimeBatchDialog.tsx — log several dated
// overtime entries at once.
import { useMutation } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { Button, Text } from 'react-native-paper';
import { payrollPeriodsApi } from '../../../../api/modules/humanResources/payrollPeriods/services';
import DateTimeInput from '../../../../components/form/DateTimeInput';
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
import { useOvertimeTypes } from './adjustments/adjustmentQueries';
import { apiErrorMessage, overtimeTypeLabel, type BatchResult } from './adjustments/types';

const t = dictionary.hr.payrollPeriods;
const bd = t.batchDialogs;

type Row = {
  key: number;
  employeeId: number | null;
  overtimeTypeId: number | null;
  date: string | null;
  hours: number | null;
  remarks: string;
};

// Mobile: web's `open` prop is replaced by mounting the dialog only while it is open.
type Props = {
  onClose: () => void;
  payrollPeriodId: number;
  periodStart: dayjs.Dayjs;
  periodEnd: dayjs.Dayjs;
  defaultDate: string;
  monthName: string | number;
  year: number;
  onSaved: () => void;
  onNotice: (message: string) => void;
};

export default function LogOvertimeBatchDialog({
  onClose,
  payrollPeriodId,
  periodStart,
  periodEnd,
  defaultDate,
  monthName,
  year,
  onSaved,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const overtimeTypes = useOvertimeTypes();
  const emptyRow = (key: number): Row => ({
    key,
    employeeId: null,
    overtimeTypeId: null,
    date: defaultDate,
    hours: null,
    remarks: '',
  });

  const [nextKey, setNextKey] = useState(1);
  const [rows, setRows] = useState<Row[]>(() => [emptyRow(0)]);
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
    mutationFn: payrollPeriodsApi.addOvertimeBatch,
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
    rows.every(
      (r) => r.employeeId && r.overtimeTypeId && r.date && r.hours !== null && r.hours > 0
    );

  const handleSave = () => {
    if (!canSave) return;
    saveMutation.mutate({
      payroll_period_id: payrollPeriodId,
      rows: rows.map((r) => ({
        employee_id: r.employeeId,
        overtime_type_id: r.overtimeTypeId,
        date: dayjs(r.date).format('YYYY-MM-DD'),
        hours: r.hours,
        remarks: r.remarks || undefined,
      })),
    });
  };

  return (
    <PeriodDialog
      title={bd.logOvertimeTitle}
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
        {bd.intro.replace('{month}', String(monthName)).replace('{year}', String(year))}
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
            label={bd.overtimeType}
            options={overtimeTypes.map((type) => ({
              value: String(type.id),
              label: overtimeTypeLabel(type),
            }))}
            value={row.overtimeTypeId ? String(row.overtimeTypeId) : ''}
            onChange={(option) => updateRow(row.key, { overtimeTypeId: Number(option.value) })}
          />
          <DateTimeInput
            label={t.common.date}
            withTime={false}
            value={row.date}
            onChange={(date) => updateRow(row.key, { date })}
            minDate={periodStart.toISOString()}
            maxDate={periodEnd.toISOString()}
          />
          <NumberField
            label={bd.hours}
            value={row.hours}
            onChange={(hours) => updateRow(row.key, { hours })}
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
