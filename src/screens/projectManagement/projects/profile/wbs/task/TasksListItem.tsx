// Port of live-repo projectManagement/projects/profile/wbs/task/TasksListItem.jsx: an activity's
// tasks (filtered by the card's search) with their quantities, dates, progress, weight and
// actions. Web hardcodes "Quantity:", "Executed:" and "Remaining:" in English here; mobile uses
// the dictionary words the task view already uses.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type {
  ProjectTask,
  TimelineActivity,
} from '../../../../../../api/modules/projectManagement/types';
import { dictionary } from '../../../../../../i18n';
import { fonts } from '../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../theme/ThemeProvider';
import ProgressWithLabel, { executionStatus, WeightChip } from '../WbsProgress';
import TasksItemActions from './TasksItemActions';
import { MilestoneFlag, TaskFacts } from './TaskViewSummary';

const c = dictionary.projectManagement.wbs.common;
const tips = dictionary.tooltips;

type Props = {
  filteredTasks: ProjectTask[];
  activity: TimelineActivity;
  onNotice: (message: string) => void;
};

export default function TasksListItem({ filteredTasks, activity, onNotice }: Props) {
  const { palette } = useAppTheme();

  return (
    <View style={styles.list}>
      {filteredTasks.length > 0 ? (
        <Text style={[styles.heading, { color: palette.textPrimary }]}>{c.tasks}</Text>
      ) : null}

      {filteredTasks.map((task) => (
        <TaskRow key={task.id} task={task} activity={activity} onNotice={onNotice} />
      ))}
    </View>
  );
}

function TaskRow({
  task,
  activity,
  onNotice,
}: {
  task: ProjectTask;
  activity: TimelineActivity;
  onNotice: (message: string) => void;
}) {
  const { palette } = useAppTheme();
  const status = executionStatus(task);
  const weight = `${task.weighted_percentage?.toLocaleString('en-US') ?? 0}% ${c.weight}`;

  return (
    <View style={[styles.row, { borderColor: palette.divider }]}>
      {/* Row 1: milestone, name, code and the actions */}
      <View style={styles.head}>
        <View style={styles.titles}>
          {task.is_milestone ? <MilestoneFlag /> : null}
          <Text
            style={[styles.name, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.taskName}: ${task.name}`}
          >
            {task.name}
          </Text>
          {task.code ? (
            <Text
              style={[styles.code, { color: palette.textSecondary }]}
              accessibilityLabel={`${tips.taskCode}: ${task.code}`}
            >
              {task.code}
            </Text>
          ) : null}
        </View>
        <TasksItemActions task={task} activity={activity} onNotice={onNotice} />
      </View>

      {/* Row 2: quantities, dates and remaining days */}
      <TaskFacts task={task} status={status} />

      {/* Row 3: progress and weight */}
      <View style={styles.progressRow}>
        <View style={styles.flex}>
          <ProgressWithLabel status={status} precision="whole" />
        </View>
        <WeightChip label={weight} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 8 },
  heading: { fontFamily: fonts.semiBold, fontSize: 14, marginBottom: 4, marginTop: 4 },
  row: { borderTopWidth: 1, paddingVertical: 10, gap: 8 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titles: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  name: { fontFamily: fonts.medium, fontSize: 14 },
  code: { fontFamily: fonts.regular, fontSize: 13 },
  progressRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  flex: { flex: 1 },
});
