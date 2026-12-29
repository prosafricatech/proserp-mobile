// Port of the edit-only "Edit Overtime Entry" dialog inside live-repo
// PayrollPeriodAdjustmentsTab (adding is done by LogOvertimeBatchDialog).
import { useMutation } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { View } from 'react-native';
import { HelperText } from 'react-native-paper';
import { payrollPeriodsApi } from '../../../../../api/modules/humanResources/payrollPeriods/services';
import DateTimeInput from '../../../../../components/form/DateTimeInput';
import { SelectInput } from '../../../../../components/form/SelectField';
import { dictionary } from '../../../../../i18n';
import { NumberField, PeriodDialog, PlainTextField } from './AdjustmentControls';
import { useOvertimeTypes } from './adjustmentQueries';
import {
  apiErrorMessage,
  overtimeTypeLabel,
  type OvertimeTypeOption,
  type PeriodOvertime,
} from './types';

const t = dictionary.hr.payrollPeriods;
const tab = t.adjustmentsTab;

type Props = {
  item: PeriodOvertime;
  periodStart: dayjs.Dayjs;
  periodEnd: dayjs.Dayjs;
  monthName: string;
  year: number;
  onDismiss: () => void;
  onSaved: (message: string) => void;
};

export default function EditOvertimeDialog({
  item,
  periodStart,
  periodEnd,
  monthName,
  year,
  onDismiss,
  onSaved,
}: Props) {
  const overtimeTypes = useOvertimeTypes();
  const [overtimeType, setOvertimeType] = useState<OvertimeTypeOption | null>(
    item.overtime_type
      ? {
          id: item.overtime_type.id,
          name: item.overtime_type.name,
          multiplier: item.overtime_type.multiplier,
        }
      : null
  );
  const [date, setDate] = useState<string | null>(dayjs(item.date).toISOString());
  const [hours, setHours] = useState<number | null>(item.hours);
  const [remarks, setRemarks] = useState(item.remarks || '');
  const [message, setMessage] = useState('');

  // ---- Save ----
  const mutation = useMutation({
    mutationFn: payrollPeriodsApi.updateOvertime,
    onSuccess: () => {
      onSaved(tab.messages.overtimeUpdated);
      onDismiss();
    },
    onError: (error) => setMessage(apiErrorMessage(error)),
  });

  const save = () => {
    if (!overtimeType || !date || hours === null) return;
    mutation.mutate({
      id: item.id,
      overtime_type_id: overtimeType.id,
      date: dayjs(date).format('YYYY-MM-DD'),
      hours,
      remarks: remarks || undefined,
    });
  };

  return (
    <PeriodDialog
      title={tab.edit.overtimeTitle}
      closeLabel={t.common.cancel}
      submitLabel={t.common.save}
      submitting={mutation.isPending}
      submitDisabled={!overtimeType || !date || hours === null}
      message={message}
      onMessageDismiss={() => setMessage('')}
      onDismiss={onDismiss}
      onSubmit={save}
    >
      <SelectInput
        label={tab.edit.overtimeType}
        options={overtimeTypes.map((type) => ({
          value: String(type.id),
          label: overtimeTypeLabel(type),
        }))}
        value={overtimeType ? String(overtimeType.id) : ''}
        onChange={(option) =>
          setOvertimeType(overtimeTypes.find((type) => String(type.id) === option.value) ?? null)
        }
      />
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
