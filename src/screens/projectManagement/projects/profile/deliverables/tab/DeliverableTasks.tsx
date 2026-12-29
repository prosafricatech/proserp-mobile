// Port of live-repo projectManagement/projects/profile/deliverables/tab/DeliverableTasks.jsx: the
// tasks that contribute to the deliverable (GET /project-deliverables/{id}), each with its
// quantity, execution and time progress, and its contribution percentage.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, ProgressBar, Text } from 'react-native-paper';
import type { DeliverableDetails } from '../../../../../../api/modules/projectManagement/types';
import { dictionary } from '../../../../../../i18n';
import { fonts, type Palette } from '../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../theme/ThemeProvider';

const t = dictionary.projectManagement.deliverables;
const tips = dictionary.tooltips;

// Web: complete is green, 70% and up amber, under 30% red, the rest the primary colour.
function progressColor(percent: number, palette: Palette) {
  if (percent >= 100) return palette.success;
  if (percent >= 70) return palette.warning;
  if (percent < 30) return palette.error;
  return palette.primary;
}

// Web LinearProgressWithLabel: the label, the bar and the value, capped at 100%.
function ProgressWithLabel({ value, label }: { value: number; label: string }) {
  const { palette } = useAppTheme();
  const safeValue = Math.min(Number(value) || 0, 100);

  return (
    <View style={styles.progressRow} accessible accessibilityLabel={`${label}: ${safeValue}%`}>
      <Text style={[styles.progressLabel, { color: palette.textSecondary }]}>{label}</Text>
      <View style={styles.flex}>
        <ProgressBar
          progress={Math.max(safeValue, 0) / 100}
          color={progressColor(value, palette)}
          style={styles.progressBar}
        />
      </View>
      <Text style={[styles.progressValue, { color: palette.textSecondary }]}>
        {`${safeValue}%`}
      </Text>
    </View>
  );
}

type Props = {
  deliverableDetails?: DeliverableDetails;
};

export default function DeliverableTasks({ deliverableDetails }: Props) {
  const { palette } = useAppTheme();
  const tasks = deliverableDetails?.tasks || [];

  if (!tasks.length) {
    return (
      <View style={[styles.alert, { borderColor: palette.info }]}>
        <Text style={{ color: palette.textPrimary }}>{t.noTasks}</Text>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <Text style={[styles.heading, { color: palette.textPrimary }]}>{t.tasks}</Text>

      {tasks.map((task, index) => {
        const execPercent = Number(task.executed_percentage) || 0;
        const timePercent = Number(task.percentage_time_elapsed) || 0;
        const name = task.name || '-';
        const code = task.code || '-';
        const quantity = `${(task.quantity ?? 0).toLocaleString('en-US')} ${
          task.measurement_unit?.symbol ?? ''
        }`.trim();
        const contribution = `${task.contribution_percentage ?? 0}%`;

        return (
          <View key={task.id ?? index} style={[styles.task, { borderColor: palette.divider }]}>
            <View style={styles.taskHead}>
              <View style={styles.flex}>
                <Text
                  style={[styles.name, { color: palette.textPrimary }]}
                  accessibilityLabel={`${tips.name}: ${name}`}
                >
                  {name}
                </Text>
                <Text
                  style={[styles.code, { color: palette.textSecondary }]}
                  accessibilityLabel={`${tips.code}: ${code}`}
                >
                  {code}
                </Text>
              </View>
              <Chip compact accessibilityLabel={`${tips.contributionPercentage}: ${contribution}`}>
                {contribution}
              </Chip>
            </View>

            <Text
              style={{ color: palette.textPrimary }}
              accessibilityLabel={`${tips.quantity}: ${quantity}`}
            >
              {quantity}
            </Text>

            <ProgressWithLabel value={execPercent} label={t.execution} />
            <ProgressWithLabel value={timePercent} label={t.time} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { gap: 4, paddingVertical: 4 },
  heading: { fontFamily: fonts.semiBold, marginBottom: 4 },
  alert: { borderWidth: 1, borderRadius: 10, padding: 12, marginVertical: 8 },
  task: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 10, gap: 8 },
  taskHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  name: { fontFamily: fonts.medium },
  code: { fontSize: 12 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  progressLabel: { minWidth: 80, fontSize: 13 },
  progressBar: { height: 8, borderRadius: 2 },
  progressValue: { minWidth: 40, fontSize: 12, textAlign: 'right' },
});
