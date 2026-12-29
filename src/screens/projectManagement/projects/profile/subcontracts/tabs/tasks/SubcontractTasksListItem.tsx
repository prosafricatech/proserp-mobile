// Port of live-repo projectManagement/projects/profile/subcontracts/tabs/tasks/
// SubContractTasksListItem.jsx: the subcontract's tasks. Each shows its name and remarks; its
// quantity, executed and remaining quantities (in the task's unit); its rate and amount (in the
// subcontract's currency); its dates; its execution against time elapsed; its weight and actions.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Chip, ProgressBar, Text, Tooltip } from 'react-native-paper';
import type {
  Subcontract,
  SubcontractTask,
  TimelineActivity,
} from '../../../../../../../api/modules/projectManagement/types';
import { money } from '../../../../../../../components/documents/documentHtml';
import { dictionary, format } from '../../../../../../../i18n';
import { fonts } from '../../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../../../dashboard/format';
import { executionStatus, toneColor, type ExecutionStatus } from '../../../wbs/WbsProgress';
import SubcontractTaskItemActions from './SubcontractTaskItemActions';

const t = dictionary.projectManagement.subcontracts.subcontractTasks;

// Web Math.min(100, Number(x).toFixed(2)).
const percentLabel = (value: number) => Math.min(100, Number((Number(value) || 0).toFixed(2)));

// Web toLocaleString() of a quantity.
const quantityText = (value: number) => value.toLocaleString('en-US');

// Web LinearProgressWithLabel tooltipMsg.
function statusMessage({ hasTimeDates, tone }: ExecutionStatus) {
  if (!hasTimeDates) return t.noDates;
  if (tone === 'success') return t.execOnTrack;
  if (tone === 'warning') return t.execLagging;
  if (tone === 'error') return t.execBehind;
  return t.progressStatus;
}

// Web LinearProgressWithLabel: "Execution: x%" and "Time Elapsed: y%" (or a "Time: Not Set" chip)
// above the coloured bar. Web explains the colour in a hover tooltip; mobile shows it on a long
// press and reads it to screen readers.
function ExecutionProgress({ status }: { status: ExecutionStatus }) {
  const { palette } = useAppTheme();
  const message = statusMessage(status);
  const execution = `${t.execution} ${percentLabel(status.execPercent)}%`;
  const timeElapsed = `${t.timeElapsed} ${percentLabel(status.timePercent)}%`;
  // Web: value = Math.min(Number(value) || 0, 100); Paper wants 0..1.
  const progress = Math.max(0, Math.min(percentLabel(status.execPercent), 100)) / 100;

  return (
    <Tooltip title={message}>
      <Pressable
        accessibilityLabel={`${execution}. ${status.hasTimeDates ? timeElapsed : t.timeNotSet}. ${message}`}
        style={styles.progress}
      >
        <View style={styles.progressLabels}>
          <Text style={[styles.progressLabel, { color: palette.textSecondary }]}>{execution}</Text>
          {status.hasTimeDates ? (
            <Text style={[styles.progressLabel, { color: palette.textSecondary }]}>
              {timeElapsed}
            </Text>
          ) : (
            <Chip compact mode="outlined" style={styles.smallChip} textStyle={styles.smallChipText}>
              {t.timeNotSet}
            </Chip>
          )}
        </View>
        <ProgressBar
          progress={progress}
          color={toneColor(palette, status.tone)}
          style={styles.bar}
        />
      </Pressable>
    </Tooltip>
  );
}

type Props = {
  subcontract: Subcontract;
  projectId: number;
  timelineActivities: TimelineActivity[];
  subcontractTasks: SubcontractTask[];
  isLoading: boolean;
  onNotice: (message: string, isError?: boolean) => void;
};

export default function SubcontractTasksListItem({
  subcontract,
  projectId,
  timelineActivities,
  subcontractTasks,
  isLoading,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const currencyCode = subcontract.currency?.code ?? 'USD';

  if (isLoading) {
    return <ActivityIndicator style={styles.loading} />;
  }

  if (!subcontractTasks.length) {
    // Web Alert (outlined, info).
    return (
      <Text style={[styles.empty, { color: palette.info, borderColor: palette.info }]}>
        {t.noTasksFound}
      </Text>
    );
  }

  return (
    <View>
      {subcontractTasks.map((task, index) => {
        const quantity = Number(task.quantity ?? 0);
        const executedQuantity = Number(task.executed_quantity ?? 0);
        const remainingQuantity = quantity - executedQuantity;
        const rate = Number(task.rate ?? 0);
        const amount = quantity * rate;
        const unit = task.project_task?.measurement_unit?.symbol ?? '';
        const status = executionStatus(task);

        return (
          <View key={index} style={[styles.row, { borderColor: palette.divider }]}>
            <View style={styles.titleRow}>
              <Text style={[styles.name, { color: palette.textPrimary }]}>
                {task.project_task?.name ?? '—'}
              </Text>
              {task.remarks ? (
                <Chip compact mode="outlined">
                  {task.remarks}
                </Chip>
              ) : null}
            </View>

            <Text style={[styles.text, { color: palette.textPrimary }]}>
              {`${t.quantity} ${quantityText(quantity)} ${unit}`.trim()}
            </Text>
            <Text style={[styles.text, { color: palette.textPrimary }]}>
              {`${t.executed} ${quantityText(executedQuantity)} ${unit}`.trim()}
            </Text>
            <Text style={[styles.text, { color: palette.textPrimary }]}>
              {`${t.remaining} ${quantityText(remainingQuantity)} ${unit}`.trim()}
            </Text>
            <Text style={[styles.text, { color: palette.textPrimary }]}>
              {`${t.rate} ${money(rate, currencyCode)}`}
            </Text>
            <Text style={[styles.text, { color: palette.textPrimary }]}>
              {`${t.amount} ${money(amount, currencyCode)}`}
            </Text>
            <Text numberOfLines={1} style={[styles.text, { color: palette.textPrimary }]}>
              {status.hasTimeDates
                ? `${readableDate(task.start_date, false)} → ${readableDate(task.end_date, false)}`
                : t.notSet}
            </Text>

            <ExecutionProgress status={status} />

            <View style={styles.footer}>
              <Chip compact>
                {format(t.weight, { percent: task.project_task?.weighted_percentage ?? 0 })}
              </Chip>
              <SubcontractTaskItemActions
                subcontract={subcontract}
                projectId={projectId}
                timelineActivities={timelineActivities}
                subcontractTask={task}
                subcontractTasks={subcontractTasks}
                onNotice={onNotice}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { paddingVertical: 24 },
  empty: { borderWidth: 1, borderRadius: 8, padding: 12, marginHorizontal: 8 },
  row: { borderTopWidth: 1, paddingHorizontal: 12, paddingVertical: 12, gap: 4 },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  name: { fontFamily: fonts.semiBold, fontSize: 17 },
  text: { fontSize: 14 },
  progress: { gap: 4, marginTop: 8 },
  progressLabels: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 4,
  },
  progressLabel: { fontFamily: fonts.medium, fontSize: 13 },
  smallChip: { height: 22 },
  smallChipText: { fontSize: 11, lineHeight: 14, marginVertical: 0 },
  bar: { height: 8, borderRadius: 2 },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
});
