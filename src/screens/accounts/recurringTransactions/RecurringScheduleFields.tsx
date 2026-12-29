import dayjs from 'dayjs';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, RadioButton, Switch, Text } from 'react-native-paper';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { DateOnlyInput, LabeledInput, RecurringAlert, TimeInput } from './recurringInputs';
import { WEEKDAY_ORDER, type ScheduleForm } from './recurringUtils';

const t = dictionary.accounts.recurringTransactions.form;

const FREQUENCIES = ['daily', 'weekly', 'monthly', 'yearly'] as const;
const END_MODES: { value: ScheduleForm['end_mode']; label: string }[] = [
  { value: 'count', label: t.labels.afterCount },
  { value: 'date', label: t.labels.onDate },
  { value: 'never', label: t.labels.never },
];

// The device's timezone, which is what a new schedule takes (src/api/client.ts sends it as
// X-Timezone, like the browser's on web).
const deviceTimezone = (() => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return '';
  }
})();

type Props = {
  form: ScheduleForm;
  setForm: React.Dispatch<React.SetStateAction<ScheduleForm>>;
  // Once a schedule has posted, its shape is history: only the name and the end can move (and in
  // total mode, not even the end).
  structureLocked?: boolean;
  // The timezone the time of day is read in: the schedule's own when editing, otherwise the
  // device's, which is what a new schedule takes.
  timezone?: string;
};

// Port of live-repo accounts/recurringTransactions/RecurringScheduleFields.tsx: when and how often
// a schedule posts. Web's two-column grid stacks into one column; the weekday toggle buttons
// become chips.
export default function RecurringScheduleFields({
  form,
  setForm,
  structureLocked = false,
  timezone,
}: Props) {
  const { palette } = useAppTheme();
  const isTotal = form.amount_mode === 'total';
  const endMode = isTotal ? 'count' : form.end_mode;
  const endLocked = structureLocked && isTotal;

  const update = (changes: Partial<ScheduleForm>) =>
    setForm((current) => ({ ...current, ...changes }));

  // Web non-exclusive ToggleButtonGroup: a tap adds the day or takes it out.
  const toggleWeekday = (day: number) =>
    update({
      weekdays: form.weekdays.includes(day)
        ? form.weekdays.filter((selected) => selected !== day)
        : [...form.weekdays, day],
    });

  const caption = (text: string) => (
    <Text style={[styles.caption, { color: palette.textSecondary }]}>{text}</Text>
  );

  return (
    <View style={styles.container}>
      <LabeledInput
        label={t.labels.name}
        value={form.name}
        onChangeText={(name) => update({ name })}
      />

      <View>
        <SelectInput
          label={t.labels.amountMode}
          disabled={structureLocked}
          options={[
            { value: 'fixed', label: t.labels.fixed },
            { value: 'total', label: t.labels.total },
          ]}
          value={form.amount_mode}
          onChange={(option) =>
            update({ amount_mode: option.value as ScheduleForm['amount_mode'] })
          }
        />
      </View>

      <DateOnlyInput
        label={t.labels.startDate}
        value={form.start_date}
        disabled={structureLocked}
        onChange={(start_date) => update({ start_date })}
      />

      <RecurringAlert tone="info" withIcon={false}>
        {isTotal ? t.helper.total : t.helper.fixed}
      </RecurringAlert>

      <TimeInput
        label={t.labels.postTime}
        value={form.post_time}
        helper={format(t.helper.postTime, { timezone: timezone ?? deviceTimezone })}
        onChange={(post_time) => update({ post_time })}
      />

      <View>
        <SelectInput
          label={t.labels.frequency}
          disabled={structureLocked}
          options={FREQUENCIES.map((frequency) => ({
            value: frequency,
            label: t.frequencies[frequency],
          }))}
          value={form.frequency}
          onChange={(option) => update({ frequency: option.value as ScheduleForm['frequency'] })}
        />
      </View>

      <LabeledInput
        label={`${t.labels.repeatEvery} (${t.units[form.frequency]})`}
        value={String(form.repeat_every)}
        disabled={structureLocked}
        keyboardType="number-pad"
        // Web Number(e.target.value): an emptied box is 0, which the completeness check refuses.
        onChangeText={(text) => update({ repeat_every: Number(text) || 0 })}
      />

      {form.frequency === 'weekly' ? (
        <View style={styles.group}>
          {caption(t.labels.weekdays)}
          <View style={styles.chips}>
            {WEEKDAY_ORDER.map((day) => {
              const selected = form.weekdays.includes(day);
              return (
                <Chip
                  key={day}
                  selected={selected}
                  showSelectedCheck={false}
                  mode={selected ? 'flat' : 'outlined'}
                  disabled={structureLocked}
                  accessibilityState={{ selected, disabled: structureLocked }}
                  onPress={() => toggleWeekday(day)}
                >
                  {t.weekdays[day]}
                </Chip>
              );
            })}
          </View>
          {caption(t.helper.weekdays)}
        </View>
      ) : null}

      {form.frequency === 'monthly' ? (
        <View style={styles.switchRow}>
          <Switch
            value={form.month_end}
            disabled={structureLocked}
            accessibilityLabel={t.labels.monthEnd}
            onValueChange={(month_end) => update({ month_end })}
          />
          <Text style={[styles.switchLabel, { color: palette.textPrimary }]}>
            {t.labels.monthEnd}
          </Text>
        </View>
      ) : null}

      <View style={styles.group}>
        {caption(isTotal ? t.labels.periods : t.labels.ends)}
        {!isTotal ? (
          <RadioButton.Group
            value={endMode}
            onValueChange={(value) => update({ end_mode: value as ScheduleForm['end_mode'] })}
          >
            {END_MODES.map((mode) => (
              <RadioButton.Item
                key={mode.value}
                value={mode.value}
                label={mode.label}
                position="leading"
                labelStyle={styles.radioLabel}
                style={styles.radio}
              />
            ))}
          </RadioButton.Group>
        ) : null}
      </View>

      {endMode === 'count' ? (
        <LabeledInput
          label={isTotal ? t.labels.periods : t.labels.occurrences}
          value={form.max_occurrences === '' ? '' : String(form.max_occurrences)}
          disabled={endLocked}
          keyboardType="number-pad"
          onChangeText={(text) =>
            update({ max_occurrences: text.trim() === '' ? '' : Number(text) || 0 })
          }
        />
      ) : null}

      {endMode === 'date' ? (
        <DateOnlyInput
          label={t.labels.endDate}
          value={form.end_date}
          onChange={(end_date) => update({ end_date })}
        />
      ) : null}

      {endMode === 'never' ? (
        <RecurringAlert tone="warning" withIcon={false}>
          {t.helper.never}
        </RecurringAlert>
      ) : null}

      {!structureLocked && form.start_date && dayjs(form.start_date).isBefore(dayjs(), 'day') ? (
        <RecurringAlert tone="warning">{t.helper.pastStart}</RecurringAlert>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12, marginTop: 4 },
  group: { gap: 6 },
  caption: { fontFamily: fonts.semiBold, fontSize: 13 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  switchLabel: { flex: 1 },
  radio: { paddingVertical: 4, paddingHorizontal: 0 },
  radioLabel: { textAlign: 'left' },
});
