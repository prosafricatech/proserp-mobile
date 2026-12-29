// Port of live-repo payrollPeriods/tabs/LogAbsenceBatchDialog.tsx — log several dated absence
// entries at once; each row auto-derives the employee's hourly rate until HR overrides it.
import { useMutation } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { Button, Text } from 'react-native-paper';
import { payrollPeriodsApi } from '../../../../api/modules/humanResources/payrollPeriods/services';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import EmployeeSelector from '../../employees/EmployeeSelector';
import {
  BatchResultPanel,
  BatchRowCard,
  InfoPanel,
  NumberField,
  PeriodDialog,
  PlainTextField,
} from './adjustments/AdjustmentControls';
import { useAbsenceHourlyRates } from './adjustments/adjustmentQueries';
import { apiErrorMessage, roundMoney, type BatchResult } from './adjustments/types';

const t = dictionary.hr.payrollPeriods;
const bd = t.batchDialogs;

type Row = {
  key: number;
  employeeId: number | null;
  date: string | null;
  hours: number | null;
  // null + !rateTouched means "use the derived rate"; rateTouched tracks a typed override.
  hourlyRate: number | null;
  rateTouched: boolean;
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

export default function LogAbsenceBatchDialog({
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
  const emptyRow = (key: number): Row => ({
    key,
    employeeId: null,
    date: defaultDate,
    hours: null,
    hourlyRate: null,
    rateTouched: false,
    remarks: '',
  });

  const [nextKey, setNextKey] = useState(1);
  const [rows, setRows] = useState<Row[]>(() => [emptyRow(0)]);
  const [result, setResult] = useState<BatchResult | null>(null);
  const [message, setMessage] = useState('');

  // Web ran one derived-rate query per row component and copied it into the row in an effect;
  // mobile queries each picked employee once and reads the rate while rendering.
  const derivedRates = useAbsenceHourlyRates(
    rows.map((r) => r.employeeId).filter((id): id is number => !!id)
  );
  const derivedRateFor = (row: Row) =>
    row.employeeId ? (derivedRates.get(row.employeeId) ?? null) : null;
  const effectiveRate = (row: Row) =>
    row.rateTouched ? row.hourlyRate : (derivedRateFor(row) ?? row.hourlyRate);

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
    mutationFn: payrollPeriodsApi.addAbsenceBatch,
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
    rows.length > 0 && rows.every((r) => r.employeeId && r.date && r.hours !== null && r.hours > 0);

  const handleSave = () => {
    if (!canSave) return;
    saveMutation.mutate({
      payroll_period_id: payrollPeriodId,
      rows: rows.map((r) => {
        const rate = effectiveRate(r);
        return {
          employee_id: r.employeeId,
          date: dayjs(r.date).format('YYYY-MM-DD'),
          hours: r.hours,
          hourly_rate: rate === null ? undefined : rate,
          remarks: r.remarks || undefined,
        };
      }),
    });
  };

  return (
    <PeriodDialog
      title={bd.logAbsenceTitle}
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

      {rows.map((row, index) => {
        const derivedRate = derivedRateFor(row);
        const rate = effectiveRate(row);
        const computedAmount =
          row.hours === null || rate === null ? null : roundMoney(row.hours * rate);
        return (
          <BatchRowCard
            key={row.key}
            title={bd.row.replace('{n}', String(index + 1))}
            canRemove={rows.length > 1}
            removeLabel={t.common.delete}
            onRemove={() => removeRow(row.key)}
          >
            <EmployeeSelector
              value={row.employeeId}
              onChange={(employee) =>
                updateRow(row.key, {
                  employeeId: employee?.id ?? null,
                  hourlyRate: null,
                  rateTouched: false,
                })
              }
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
            <NumberField
              label={bd.ratePerHour}
              value={rate}
              commaSeparated
              onChange={(hourlyRate) => updateRow(row.key, { hourlyRate, rateTouched: true })}
              helper={
                row.rateTouched
                  ? bd.rate.overridden
                  : derivedRate !== null
                    ? bd.rate.autoDerived
                    : row.employeeId
                      ? bd.rate.couldNotDerive
                      : bd.rate.pickEmployee
              }
            />
            <InfoPanel>
              {computedAmount !== null
                ? bd.deductionAmount.replace('{amount}', computedAmount.toLocaleString())
                : bd.enterHoursAndRate}
            </InfoPanel>
            <PlainTextField
              label={t.common.remarks}
              value={row.remarks}
              placeholder={t.common.optional}
              onChange={(remarks) => updateRow(row.key, { remarks })}
            />
          </BatchRowCard>
        );
      })}

      <Button mode="outlined" icon="plus-circle-outline" onPress={addRow}>
        {bd.addRow}
      </Button>
    </PeriodDialog>
  );
}
