// Port of the "Buy Leave (Leave Encashment)" dialog inside live-repo PayrollPeriodAdjustmentsTab.
// Single-entry add only: each save pairs a taxable allowance with a leave-balance decrement,
// so there is no edit (delete-and-redo, like Leave Requests).
import { useMutation, useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { payrollPeriodsApi } from '../../../../../api/modules/humanResources/payrollPeriods/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import { SelectInput } from '../../../../../components/form/SelectField';
import { dictionary } from '../../../../../i18n';
import EmployeeSelector from '../../../employees/EmployeeSelector';
import { InfoPanel, NumberField, PeriodDialog, PlainTextField } from './AdjustmentControls';
import { apiErrorMessage, roundMoney, type LeaveTypeOption } from './types';

const t = dictionary.hr.payrollPeriods;
const tab = t.adjustmentsTab;
const ld = tab.leaveDialog;

type Props = {
  payrollPeriodId: number;
  year: number;
  onDismiss: () => void;
  onSaved: (message: string) => void;
};

export default function BuyLeaveDialog({ payrollPeriodId, year, onDismiss, onSaved }: Props) {
  const { authOrganization } = useAuth();
  const orgId = authOrganization?.organization.id;
  const [employeeId, setEmployeeId] = useState<number | null>(null);
  const [leaveType, setLeaveType] = useState<LeaveTypeOption | null>(null);
  const [daysBought, setDaysBought] = useState<number | null>(null);
  const [amount, setAmount] = useState<number | null>(null);
  // Once HR edits Amount directly, auto-fill stops overwriting it.
  const [amountTouched, setAmountTouched] = useState(false);
  const [remarks, setRemarks] = useState('');
  const [message, setMessage] = useState('');

  // ---- Queries ----
  const leaveTypesQuery = useQuery({
    queryKey: ['humanResources', orgId, 'leaveTypes', 'all'],
    queryFn: payrollPeriodsApi.allLeaveTypes,
  });
  const leaveTypeOptions: LeaveTypeOption[] = leaveTypesQuery.data?.data || [];

  // Remaining balance for the selected type/year — a live check before committing.
  const allocationsQuery = useQuery({
    queryKey: ['humanResources', orgId, 'payrollPeriods', 'leaveAllocations', employeeId, year],
    queryFn: () =>
      payrollPeriodsApi.leaveAllocations({ employee_id: employeeId, year, limit: 200 }),
    enabled: !!employeeId,
  });
  const allocation = ((allocationsQuery.data?.data || []) as any[]).find(
    (a) => a.leave_type_id === leaveType?.id
  ) as { remaining_days: number } | undefined;

  // basic_salary / standard_hours_per_month * standard_hours_per_day.
  const dailyRateQuery = useQuery({
    queryKey: ['humanResources', orgId, 'payrollPeriods', 'leaveEncashmentDailyRate', employeeId],
    queryFn: () => payrollPeriodsApi.leaveEncashmentDailyRate(employeeId!),
    enabled: !!employeeId,
    retry: false,
  });
  const dailyRate: number | null = dailyRateQuery.data?.daily_rate ?? null;

  // Web effect: Amount = days bought × daily rate until HR types their own amount. Done while
  // rendering (no setState in an effect); like web, the last auto value stays when inputs clear.
  const autoKey = `${daysBought}|${dailyRate}|${amountTouched}`;
  const [syncedAutoKey, setSyncedAutoKey] = useState(autoKey);
  if (autoKey !== syncedAutoKey) {
    setSyncedAutoKey(autoKey);
    if (!amountTouched && daysBought !== null && dailyRate !== null) {
      setAmount(roundMoney(daysBought * dailyRate));
    }
  }

  const exceedsBalance =
    !!allocation && daysBought !== null && daysBought > allocation.remaining_days;

  // ---- Save ----
  const mutation = useMutation({
    mutationFn: payrollPeriodsApi.addLeaveEncashment,
    onSuccess: () => {
      onSaved(tab.messages.leaveEncashmentAdded);
      onDismiss();
    },
    onError: (error) => setMessage(apiErrorMessage(error)),
  });

  const save = () => {
    if (!employeeId || !leaveType || daysBought === null || amount === null) return;
    mutation.mutate({
      payroll_period_id: payrollPeriodId,
      employee_id: employeeId,
      leave_type_id: leaveType.id,
      year,
      days_bought: daysBought,
      amount,
      remarks: remarks || undefined,
    });
  };

  return (
    <PeriodDialog
      title={ld.title}
      closeLabel={t.common.cancel}
      submitLabel={t.common.save}
      submitting={mutation.isPending}
      submitDisabled={
        !employeeId || !leaveType || daysBought === null || amount === null || exceedsBalance
      }
      message={message}
      onMessageDismiss={() => setMessage('')}
      onDismiss={onDismiss}
      onSubmit={save}
    >
      <EmployeeSelector
        value={employeeId}
        onChange={(employee) => {
          setEmployeeId(employee?.id ?? null);
          setLeaveType(null);
          setAmountTouched(false);
        }}
      />
      <SelectInput
        label={tab.columns.leaveType}
        options={leaveTypeOptions.map((type) => ({ value: String(type.id), label: type.name }))}
        value={leaveType ? String(leaveType.id) : ''}
        onChange={(option) =>
          setLeaveType(leaveTypeOptions.find((type) => String(type.id) === option.value) ?? null)
        }
      />
      {employeeId && leaveType ? (
        <InfoPanel severity={allocation ? 'info' : 'warning'}>
          {allocation
            ? ld.remainingBalance
                .replace('{year}', String(year))
                .replace('{days}', String(allocation.remaining_days))
            : ld.noAllocation.replace('{year}', String(year))}
        </InfoPanel>
      ) : null}
      <NumberField
        label={tab.columns.daysBought}
        value={daysBought}
        onChange={setDaysBought}
        error={exceedsBalance}
        helper={
          exceedsBalance && allocation
            ? ld.exceedsBalance.replace('{days}', String(allocation.remaining_days))
            : undefined
        }
      />
      <NumberField
        label={t.common.amount}
        value={amount}
        commaSeparated
        onChange={(next) => {
          setAmountTouched(true);
          setAmount(next);
        }}
        helper={
          amountTouched
            ? ld.amountManual
            : dailyRate !== null
              ? ld.amountAuto.replace('{rate}', dailyRate.toLocaleString())
              : employeeId
                ? ld.amountCouldNotDerive
                : ld.amountDefault
        }
      />
      <PlainTextField
        label={t.common.remarks}
        value={remarks}
        onChange={setRemarks}
        placeholder={tab.edit.entryRemarksPlaceholder}
        multiline
      />
    </PeriodDialog>
  );
}
