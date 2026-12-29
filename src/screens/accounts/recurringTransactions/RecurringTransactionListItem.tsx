import dayjs from 'dayjs';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Chip, Divider, Text, Tooltip } from 'react-native-paper';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import RecurringTransactionItemAction from './RecurringTransactionItemAction';
import type { RecurringScheduleRow, ScheduleStatus } from './recurringUtils';

const t = dictionary.accounts.recurringTransactions;

// ---- Display helpers shared with the view dialog ----

export const formatScheduleAmount = (amount?: number | string | null) =>
  Number(amount ?? 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const scheduleDate = (value?: string | null) =>
  value ? dayjs(value).format('DD MMM YYYY') : null;

export const scheduleEvery = (schedule: Pick<RecurringScheduleRow, 'repeat_every' | 'frequency'>) =>
  `${schedule.repeat_every} ${t.form.units[schedule.frequency]}`;

export const scheduleProgress = (
  schedule: Pick<RecurringScheduleRow, 'occurrences_count' | 'max_occurrences'>
) =>
  schedule.max_occurrences
    ? `${schedule.occurrences_count} / ${schedule.max_occurrences}`
    : `${schedule.occurrences_count}`;

export const scheduleTypeLabel = (type: string) =>
  (t.list.types as Record<string, string>)[type] ?? type;

export const scheduleStatusLabel = (status: string) =>
  (t.list.status as Record<string, string>)[status] ?? status;

// A label on the left, its value on the right (web Field).
export function ScheduleField({ label, value }: { label: string; value?: React.ReactNode }) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.field}>
      <Text variant="bodySmall" style={[styles.fieldLabel, { color: palette.textSecondary }]}>
        {label}
      </Text>
      {typeof value === 'string' || typeof value === 'number' || !value ? (
        <Text style={[styles.fieldValue, { color: palette.textPrimary }]}>{value || '-'}</Text>
      ) : (
        <View style={styles.fieldNode}>{value}</View>
      )}
    </View>
  );
}

// Web STATUS_COLOR: active is green, paused amber, completed plain.
function StatusChip({ status }: { status: ScheduleStatus }) {
  const { palette } = useAppTheme();
  const color =
    status === 'active' ? palette.success : status === 'paused' ? palette.warning : undefined;
  return (
    <Chip
      compact
      mode="outlined"
      style={color ? { borderColor: color } : undefined}
      textStyle={[styles.chipText, color ? { color } : undefined]}
    >
      {scheduleStatusLabel(status)}
    </Chip>
  );
}

type Props = { schedule: RecurringScheduleRow };

// Port of live-repo accounts/recurringTransactions/RecurringTransactionListItem.tsx (its list
// view; the table view's amount-mode caption is kept under the schedule).
export default function RecurringTransactionListItem({ schedule }: Props) {
  const { palette } = useAppTheme();
  const next = scheduleDate(schedule.next_run_date);

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View style={styles.header}>
          <View style={styles.titleBlock}>
            <Text style={[styles.name, { color: palette.textPrimary }]}>{schedule.name}</Text>
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {scheduleTypeLabel(schedule.transaction_type)}
            </Text>
          </View>
          <RecurringTransactionItemAction schedule={schedule} />
        </View>

        {/* A schedule that failed to post keeps its error on the row so it is noticed without
            opening it (web shows it as the Failed chip's tooltip; long-press here). */}
        <View style={styles.chips}>
          <StatusChip status={schedule.status} />
          {schedule.last_error ? (
            <Tooltip title={schedule.last_error}>
              <Chip
                compact
                mode="outlined"
                accessibilityHint={schedule.last_error}
                style={{ borderColor: palette.error }}
                textStyle={[styles.chipText, { color: palette.error }]}
              >
                {t.list.labels.failed}
              </Chip>
            </Tooltip>
          ) : null}
        </View>

        <Divider style={styles.divider} />

        <ScheduleField
          label={t.list.labels.schedule}
          value={
            <View style={styles.everyValue}>
              <Text style={{ color: palette.textPrimary }}>{scheduleEvery(schedule)}</Text>
              <Text variant="bodySmall" style={[styles.right, { color: palette.textSecondary }]}>
                {schedule.amount_mode === 'total' ? t.form.labels.total : t.form.labels.fixed}
              </Text>
            </View>
          }
        />
        <ScheduleField label={t.list.labels.amount} value={formatScheduleAmount(schedule.amount)} />
        <ScheduleField label={t.list.labels.next} value={next} />
        <ScheduleField label={t.list.labels.progress} value={scheduleProgress(schedule)} />
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 12 },
  content: { gap: 6 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  titleBlock: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontFamily: fonts.semiBold, fontSize: 15 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chipText: { fontSize: 12 },
  divider: { marginVertical: 4 },
  field: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  fieldLabel: { flexShrink: 0 },
  fieldValue: { flex: 1, textAlign: 'right' },
  fieldNode: { flex: 1, alignItems: 'flex-end' },
  everyValue: { alignItems: 'flex-end' },
  right: { textAlign: 'right' },
});
