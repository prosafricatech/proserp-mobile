// Port of live-repo projectManagement/projects/profile/wbs/task/TaskViewSummary.tsx: the task's
// milestone flag and code, quantities, dates and progress at the top of the task view.
// TaskFacts (quantities, dates, duration and remaining days) is also used by the task rows
// (TasksListItem), which repeat the same block on web.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import type { ProjectTask } from '../../../../../../api/modules/projectManagement/types';
import { dictionary } from '../../../../../../i18n';
import { fonts } from '../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../../dashboard/format';
import ProgressWithLabel, { executionStatus, type ExecutionStatus } from '../WbsProgress';

const c = dictionary.projectManagement.wbs.common;
const tips = dictionary.tooltips;

// Web task.x?.toLocaleString?.() ?? '—'.
const localeNumber = (value?: number | null) => value?.toLocaleString?.('en-US') ?? '—';

// Web "start → end", each side "Not Set" when missing, or "Not Set" without either date.
function taskDateRange(task: Pick<ProjectTask, 'start_date' | 'end_date'>) {
  if (!task.start_date && !task.end_date) return c.notSet;
  const start = task.start_date ? readableDate(task.start_date, false) : c.notSet;
  const end = task.end_date ? readableDate(task.end_date, false) : c.notSet;
  return `${start} → ${end}`;
}

// The milestone flag (web FlagOutlined, tooltip "Milestone Task").
export function MilestoneFlag() {
  const { palette } = useAppTheme();
  return (
    <View accessible accessibilityLabel={tips.milestoneTask}>
      <Icon source="flag-outline" size={18} color={palette.success} />
    </View>
  );
}

export function TaskFacts({ task, status }: { task: ProjectTask; status: ExecutionStatus }) {
  const { palette } = useAppTheme();
  const symbol = task.measurement_unit?.symbol ?? '';
  const quantity = `${c.quantity}: ${localeNumber(task.quantity)} ${symbol}`;
  const executed = `${c.executed}: ${localeNumber(task.executed_quantity)} ${symbol}`;
  // Web (task.quantity - task.executed_quantity).toLocaleString().
  const remainingQuantity = `${c.remaining}: ${(
    Number(task.quantity) - Number(task.executed_quantity)
  ).toLocaleString('en-US')} ${symbol}`;
  const dates = taskDateRange(task);
  const duration = `${c.duration}: ${task.number_of_days ?? '—'} ${c.days}`;
  const daysRemaining =
    task.days_remaining !== undefined && task.days_remaining !== null && task.days_remaining < 0
      ? 0
      : (task.days_remaining ?? '—');
  const overdue = (task.days_remaining ?? 0) < 0 && status.tone !== 'success';

  return (
    <View style={styles.facts}>
      <View style={styles.half}>
        <Text
          style={[styles.body, { color: palette.textPrimary }]}
          accessibilityLabel={`${tips.quantity}: ${quantity}`}
        >
          {quantity}
        </Text>
      </View>
      <View style={styles.half}>
        <Text
          style={[styles.body, { color: palette.textPrimary }]}
          accessibilityLabel={`${tips.executedQuantity}: ${executed}`}
        >
          {executed}
        </Text>
        <Text
          style={[styles.caption, { color: palette.textSecondary }]}
          accessibilityLabel={`${tips.remainingQuantity}: ${remainingQuantity}`}
        >
          {remainingQuantity}
        </Text>
      </View>
      <View style={styles.full}>
        <Text
          style={[styles.body, { color: palette.textPrimary }]}
          accessibilityLabel={`${tips.startEndDate}: ${dates}`}
        >
          {dates}
        </Text>
        <Text
          style={[styles.caption, { color: palette.textSecondary }]}
          accessibilityLabel={`${tips.duration}: ${duration}`}
        >
          {duration}
        </Text>
      </View>
      <View style={styles.full}>
        <Text
          style={[styles.caption, { color: overdue ? palette.error : palette.textSecondary }]}
          accessibilityLabel={`${tips.remainingDays}: ${daysRemaining} ${c.days}`}
        >
          <Text style={styles.strong}>{c.remaining}:</Text> {daysRemaining} {c.days}
        </Text>
      </View>
    </View>
  );
}

export default function TaskViewSummary({ task }: { task: ProjectTask }) {
  const { palette } = useAppTheme();
  const status = executionStatus(task);

  return (
    <View style={[styles.summary, { borderColor: palette.divider }]}>
      {task.is_milestone || task.code ? (
        <View style={styles.head}>
          {task.is_milestone ? <MilestoneFlag /> : null}
          {task.code ? (
            <Text
              style={[styles.body, { color: palette.textSecondary }]}
              accessibilityLabel={`${tips.taskCode}: ${task.code}`}
            >
              {task.code}
            </Text>
          ) : null}
        </View>
      ) : null}
      <TaskFacts task={task} status={status} />
      <ProgressWithLabel status={status} precision="whole" />
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { borderTopWidth: 1, paddingVertical: 12, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 },
  half: { width: '50%', paddingRight: 8 },
  full: { width: '100%' },
  body: { fontFamily: fonts.regular, fontSize: 14 },
  caption: { fontFamily: fonts.regular, fontSize: 12 },
  strong: { fontFamily: fonts.bold },
});
