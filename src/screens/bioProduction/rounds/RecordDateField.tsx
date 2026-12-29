// The date and time of a daily record, as the record forms (RoundForm, MeasurementForm,
// ActivityForm) pick it on web: a DateTimePicker from the organization's recording start date
// up to now, kept as 'YYYY-MM-DD HH:mm:ss'. Web's picker greys out the times after now; the
// mobile picker limits the day only, so a later time is brought back to now, and a time before
// the recording start to that start (as the batch dialogs' FormDate does). Web's ActivityForm
// sets no recording start, only "not in the future": it passes `fromRecordingStart={false}`.

import dayjs from 'dayjs';
import React from 'react';
import { useAuth } from '../../../auth/AuthProvider';
import DateTimeInput from '../../../components/form/DateTimeInput';
import { nowStamp } from '../shared/dateTime';

const STAMP = 'YYYY-MM-DD HH:mm:ss';

type Props = {
  label: string;
  /** 'YYYY-MM-DD HH:mm:ss', or '' for none. */
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
  /** Not before the organization's recording start date (default). */
  fromRecordingStart?: boolean;
};

export default function RecordDateField({
  label,
  value,
  onChange,
  error,
  disabled,
  fromRecordingStart = true,
}: Props) {
  const { authOrganization } = useAuth();
  const start = fromRecordingStart
    ? (authOrganization?.organization?.recording_start_date ?? null)
    : null;

  const within = (iso: string) => {
    let picked = dayjs(iso);
    if (picked.isAfter(dayjs())) picked = dayjs();
    if (start && picked.isBefore(dayjs(start))) picked = dayjs(start);

    return picked.format(STAMP);
  };

  return (
    <DateTimeInput
      label={label}
      value={value || null}
      minDate={start}
      maxDate={nowStamp()}
      error={error}
      disabled={disabled}
      onChange={(iso) => onChange(iso ? within(iso) : '')}
    />
  );
}
