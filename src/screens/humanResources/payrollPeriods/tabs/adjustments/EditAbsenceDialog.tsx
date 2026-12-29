// Port of the edit-only "Edit Absence Entry" dialog inside live-repo
// PayrollPeriodAdjustmentsTab (adding is done by LogAbsenceBatchDialog).
import { useMutation } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { View } from 'react-native';
import { HelperText } from 'react-native-paper';
import { payrollPeriodsApi } from '../../../../../api/modules/humanResources/payrollPeriods/services';
import DateTimeInput from '../../../../../components/form/DateTimeInput';
import { dictionary } from '../../../../../i18n';
import { InfoPanel, NumberField, PeriodDialog, PlainTextField } from './AdjustmentControls';
import { useAbsenceHourlyRate } from './adjustmentQueries';
import { apiErrorMessage, roundMoney, type PeriodAbsence } from './types';

const t = dictionary.hr.payrollPeriods;
const tab = t.adjustmentsTab;

type Props = {
  item: PeriodAbsence;
  periodStart: dayjs.Dayjs;
  periodEnd: dayjs.Dayjs;
  monthName: string;
  year: number;
  onDismiss: () => void;
  onSaved: (message: string) => void;
};

export default function EditAbsenceDialog({
  item,
  periodStart,
  periodEnd,
  monthName,
  year,
  onDismiss,
  onSaved,
}: Props) {
  const [date, setDate] = useState<string | null>(dayjs(item.date).toISOString());
  const [hours, setHours] = useState<number | null>(item.hours);
  // A saved override is shown as-is (touched); no override falls back to the derived rate.
  const [typedRate, setTypedRate] = useState<number | null>(item.hourly_rate ?? null);
  const [rateTouched, setRateTouched] = useState(item.hourly_rate !== null);
  const [remarks, setRemarks] = useState(item.remarks || '');
  const [message, setMessage] = useState('');

  // basic_salary / standard_hours_per_month for this employee (web absenceHourlyRate query).
  const derivedRate = useAbsenceHourlyRate(item.employee?.id ?? item.employee_id);
  // Web filled the field from the derived rate in an effect until HR typed their own value.
  const hourlyRate = rateTouched ? typedRate : (derivedRate ?? typedRate);

  const computedAmount =
    hours === null || hourlyRate === null ? null : roundMoney(hours * hourlyRate);

  // ---- Save ----
  const mutation = useMutation({
    mutationFn: payrollPeriodsApi.updateAbsence,
    onSuccess: () => {
      onSaved(tab.messages.absenceUpdated);
      onDismiss();
    },
    onError: (error) => setMessage(apiErrorMessage(error)),
  });

  const save = () => {
    if (!date || hours === null) return;
    mutation.mutate({
      id: item.id,
      date: dayjs(date).format('YYYY-MM-DD'),
      hours,
      hourly_rate: hourlyRate,
      remarks: remarks || undefined,
    });
  };

  return (
    <PeriodDialog
      title={tab.edit.absenceTitle}
      closeLabel={t.common.cancel}
      submitLabel={t.common.save}
      submitting={mutation.isPending}
      submitDisabled={!date || hours === null || hourlyRate === null}
      message={message}
      onMessageDismiss={() => setMessage('')}
      onDismiss={onDismiss}
      onSubmit={save}
    >
      <View>
        <DateTimeInput
          label={t.common.date}
          withTime={false}
          value={date}
          onChange={setDate}
          minDate={periodStart.toISOString()}
          maxDate={periodEnd.toISOString()}
        />
        <HelperText type="info" visible>
          {tab.edit.mustFallWithin.replace('{month}', monthName).replace('{year}', String(year))}
        </HelperText>
      </View>
      <NumberField label={tab.columns.hours} value={hours} onChange={setHours} />
      <NumberField
        label={tab.edit.ratePerHour}
        value={hourlyRate}
        commaSeparated
        onChange={(next) => {
          setRateTouched(true);
          setTypedRate(next);
        }}
        helper={
          rateTouched
            ? tab.edit.rateOverridden
            : derivedRate !== null
              ? tab.edit.rateDerived
              : tab.edit.rateCouldNotDerive
        }
      />
      <InfoPanel>
        {computedAmount !== null
          ? tab.edit.deductionPreview
              .replace('{amount}', computedAmount.toLocaleString())
              .replace('{hours}', String(hours))
              .replace('{rate}', Number(hourlyRate).toLocaleString())
          : tab.edit.deductionHint}
      </InfoPanel>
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
