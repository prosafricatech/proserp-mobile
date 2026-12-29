// Port of live-repo payrollPeriods/tabs/LogAbsenceRangeDialog.tsx — log one employee absent
// across a date range (e.g. the whole week) in one go. Saved as one entry per day, exactly as if
// each had been typed. Saturdays, Sundays and public holidays are each skipped only when ticked.
// "Preview" (dry run) shows the days, hours and deduction before anything is saved.
import { useMutation } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Checkbox, Text } from 'react-native-paper';
import {
  payrollPeriodsApi,
  type AbsenceRangePayload,
  type AbsenceRangeResponse,
} from '../../../../api/modules/humanResources/payrollPeriods/services';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import EmployeeSelector from '../../employees/EmployeeSelector';
import {
  InfoPanel,
  NumberField,
  PeriodDialog,
  PlainTextField,
} from './adjustments/AdjustmentControls';
import { apiErrorMessage } from './adjustments/types';

const t = dictionary.hr.payrollPeriods;
const rd = t.batchDialogs.logAbsenceRange;

// Mobile: web's `open` prop is replaced by mounting the dialog only while it is open.
type Props = {
  onClose: () => void;
  payrollPeriodId: number;
  periodStart: dayjs.Dayjs;
  periodEnd: dayjs.Dayjs;
  monthName: string | number;
  year: number;
  onSaved: () => void;
  onNotice: (message: string) => void;
};

export default function LogAbsenceRangeDialog({
  onClose,
  payrollPeriodId,
  periodStart,
  periodEnd,
  monthName,
  year,
  onSaved,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();

  const [employeeId, setEmployeeId] = useState<number | null>(null);
  const [fromDate, setFromDate] = useState<string | null>(null);
  const [toDate, setToDate] = useState<string | null>(null);
  const [hours, setHours] = useState<number | null>(8);
  const [skipSaturdays, setSkipSaturdays] = useState(false);
  const [skipSundays, setSkipSundays] = useState(false);
  const [skipHolidays, setSkipHolidays] = useState(false);
  const [remarks, setRemarks] = useState('');
  const [preview, setPreview] = useState<AbsenceRangeResponse | null>(null);
  const [previewError, setPreviewError] = useState('');
  const [message, setMessage] = useState('');

  // Any change to the inputs invalidates the previous preview. Web clears it in an effect on
  // employee, dates, hours and the skip boxes (not remarks); mobile clears it in the setters.
  const changed =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value);
      setPreview(null);
      setPreviewError('');
    };

  const canSubmit = !!employeeId && !!fromDate && !!toDate && hours !== null && hours > 0;

  const buildPayload = (dryRun: boolean): AbsenceRangePayload => ({
    payroll_period_id: payrollPeriodId,
    employee_id: employeeId as number,
    from_date: dayjs(fromDate).format('YYYY-MM-DD'),
    to_date: dayjs(toDate).format('YYYY-MM-DD'),
    hours: Number(hours),
    remarks: remarks || undefined,
    skip_saturdays: skipSaturdays,
    skip_sundays: skipSundays,
    skip_public_holidays: skipHolidays,
    dry_run: dryRun,
  });

  // ---- Preview (dry run) and save ----
  const runMutation = useMutation({
    mutationFn: (dryRun: boolean) => payrollPeriodsApi.addAbsenceRange(buildPayload(dryRun)),
    onSuccess: (response) => {
      const data: AbsenceRangeResponse =
        'data' in response && response.data ? response.data : (response as AbsenceRangeResponse);
      if (data.dry_run) {
        setPreview(data);
        setPreviewError('');
      } else {
        onNotice(data.message ?? '');
        onSaved();
        onClose();
      }
    },
    onError: (error, dryRun) => {
      const text = apiErrorMessage(error);
      if (dryRun) {
        setPreview(null);
        setPreviewError(text);
      } else {
        setMessage(text);
      }
    },
  });
  const isPending = runMutation.isPending;

  const skippedParts = preview
    ? [
        preview.skipped.saturdays.length &&
          rd.skippedSaturdays.replace('{count}', String(preview.skipped.saturdays.length)),
        preview.skipped.sundays.length &&
          rd.skippedSundays.replace('{count}', String(preview.skipped.sundays.length)),
        preview.skipped.public_holidays.length &&
          rd.skippedPublicHolidays.replace(
            '{count}',
            String(preview.skipped.public_holidays.length)
          ),
        preview.skipped.already_logged.length &&
          rd.skippedAlreadyLogged.replace('{count}', String(preview.skipped.already_logged.length)),
      ].filter(Boolean)
    : [];

  const skipBoxes = [
    { label: rd.saturdays, checked: skipSaturdays, onToggle: changed(setSkipSaturdays) },
    { label: rd.sundays, checked: skipSundays, onToggle: changed(setSkipSundays) },
    { label: rd.publicHolidays, checked: skipHolidays, onToggle: changed(setSkipHolidays) },
  ];

  return (
    <PeriodDialog
      title={rd.title}
      closeLabel={t.common.close}
      submitLabel={preview ? rd.logDays.replace('{days}', String(preview.days)) : rd.log}
      submitting={isPending}
      submitDisabled={!canSubmit || !preview}
      message={message}
      onMessageDismiss={() => setMessage('')}
      onDismiss={onClose}
      onSubmit={() => runMutation.mutate(false)}
    >
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {rd.intro.replace('{month}', String(monthName)).replace('{year}', String(year))}
      </Text>

      <EmployeeSelector
        value={employeeId}
        onChange={(employee) => changed(setEmployeeId)(employee?.id ?? null)}
      />
      <DateTimeInput
        label={rd.from}
        withTime={false}
        value={fromDate}
        onChange={changed(setFromDate)}
        minDate={periodStart.toISOString()}
        maxDate={periodEnd.toISOString()}
      />
      <DateTimeInput
        label={rd.to}
        withTime={false}
        value={toDate}
        onChange={changed(setToDate)}
        minDate={fromDate ?? periodStart.toISOString()}
        maxDate={periodEnd.toISOString()}
      />
      <NumberField label={rd.hoursPerDay} value={hours} onChange={changed(setHours)} />

      <View>
        <Text variant="titleSmall" style={{ color: palette.textPrimary }}>
          {rd.skipDays}
        </Text>
        {skipBoxes.map((box) => (
          <Checkbox.Item
            key={box.label}
            label={box.label}
            position="leading"
            mode="android"
            status={box.checked ? 'checked' : 'unchecked'}
            onPress={() => box.onToggle(!box.checked)}
            style={styles.checkbox}
          />
        ))}
      </View>

      <PlainTextField
        label={t.common.remarks}
        value={remarks}
        placeholder={t.common.optional}
        onChange={setRemarks}
      />

      {/* Web renders Preview in the dialog actions; PeriodDialog's footer holds one submit
          button, so Preview sits at the end of the form, above its result. */}
      <Button
        mode="outlined"
        icon="eye-outline"
        loading={isPending}
        disabled={!canSubmit || isPending}
        onPress={() => runMutation.mutate(true)}
        style={styles.previewButton}
      >
        {rd.preview}
      </Button>

      {previewError ? <InfoPanel severity="error">{previewError}</InfoPanel> : null}

      {preview ? (
        <InfoPanel
          title={rd.summary
            .replace('{days}', String(preview.days))
            .replace('{hours}', String(preview.total_hours))
            .replace('{amount}', Number(preview.total_amount).toLocaleString())}
        >
          <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
            {preview.dates.map((d) => dayjs(d).format('ddd D MMM')).join(', ')}
          </Text>
          {skippedParts.length > 0 ? (
            <Text variant="bodySmall" style={[styles.skipped, { color: palette.textSecondary }]}>
              {rd.skipped.replace('{list}', skippedParts.join(', '))}
            </Text>
          ) : null}
        </InfoPanel>
      ) : null}
    </PeriodDialog>
  );
}

const styles = StyleSheet.create({
  checkbox: { paddingVertical: 2, paddingHorizontal: 0 },
  previewButton: { alignSelf: 'flex-end' },
  skipped: { marginTop: 8 },
});
