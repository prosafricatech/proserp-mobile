// Port of the LinearProgressWithLabel that live-repo repeats in projectManagement/projects/profile/
// wbs/WBSListItem.jsx, task/TasksListItem.jsx and task/TaskViewSummary.tsx, with their shared
// "execution vs time" colour logic and the weight chip of the activity and task rows.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Chip, ProgressBar, Text, Tooltip } from 'react-native-paper';
import { dictionary } from '../../../../../i18n';
import { fonts, type Palette } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

const c = dictionary.projectManagement.wbs.common;
const tips = dictionary.tooltips;

export type ExecutionTone = 'primary' | 'success' | 'warning' | 'error';

type Timed = {
  executed_percentage?: number | null;
  percentage_time_elapsed?: number | null;
  start_date?: string | null;
  end_date?: string | null;
};

// Web "Improved Color Logic: execution vs time": without both dates the bar stays primary; with
// them it is green, orange once execution lags time elapsed by 5 points and red from 10.
export function executionStatus(item: Timed) {
  const execPercent = item.executed_percentage ?? 0;
  // Web clamps time elapsed to 100 for display and the comparison.
  const timePercent = Math.min(100, item.percentage_time_elapsed ?? 0);
  const hasTimeDates = Boolean(item.start_date && item.end_date);

  let tone: ExecutionTone = 'primary';
  if (hasTimeDates) {
    tone = 'success';
    const diff = timePercent - execPercent;
    if (diff >= 10) {
      tone = 'error';
    } else if (diff >= 5) {
      tone = 'warning';
    }
  }

  return { execPercent, timePercent, hasTimeDates, tone };
}

export type ExecutionStatus = ReturnType<typeof executionStatus>;

export const toneColor = (palette: Palette, tone: ExecutionTone) => palette[tone];

// Web tooltipMsg of the bar.
function statusMessage({ hasTimeDates, tone }: ExecutionStatus) {
  if (!hasTimeDates) return c.noDatesSet;
  if (tone === 'success') return c.onTrack;
  if (tone === 'warning') return c.lagging;
  if (tone === 'error') return c.behindSchedule;
  return c.progressStatus;
}

// Activities show up to two decimals (web Math.min(100, Number(x).toFixed(2))); tasks and the
// task view round to whole percents (web Math.min(100, Math.round(x))).
export type PercentPrecision = 'twoDecimals' | 'whole';

const percentLabel = (value: number, precision: PercentPrecision) =>
  precision === 'whole'
    ? Math.min(100, Math.round(value))
    : Math.min(100, Number(Number(value).toFixed(2)));

type Props = {
  status: ExecutionStatus;
  precision: PercentPrecision;
  // A tap on the bar still toggles the activity card it sits in (web: the accordion summary).
  onPress?: () => void;
};

// "Execution: x%" and "Time Elapsed: y%" (or a "Time: Not Set" chip) above the coloured bar. Web
// explains the colour in a hover tooltip; mobile shows it on a long press (Paper Tooltip) and
// reads it to screen readers.
export default function ProgressWithLabel({ status, precision, onPress }: Props) {
  const { palette } = useAppTheme();
  const message = statusMessage(status);
  const execution = `${c.execution}: ${percentLabel(status.execPercent, precision)}%`;
  const timeElapsed = `${c.timeElapsed}: ${percentLabel(status.timePercent, precision)}%`;
  // Web: value = Math.min(Number(value) || 0, 100); Paper wants 0..1.
  const progress = Math.max(0, Math.min(Number(status.execPercent) || 0, 100)) / 100;

  return (
    <Tooltip title={message}>
      <Pressable
        onPress={onPress}
        accessibilityLabel={`${execution}. ${status.hasTimeDates ? timeElapsed : c.timeNotSet}. ${message}`}
        style={styles.progress}
      >
        <View style={styles.labels}>
          <Text style={[styles.label, { color: palette.textSecondary }]}>{execution}</Text>
          {status.hasTimeDates ? (
            <Text style={[styles.label, { color: palette.textSecondary }]}>{timeElapsed}</Text>
          ) : (
            <Chip compact mode="outlined" style={styles.chip} textStyle={styles.chipText}>
              {c.timeNotSet}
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

// Web weight Chip (tooltip "Weighted Percentage"); the caller formats the label.
export function WeightChip({ label }: { label: string }) {
  return (
    <Chip compact accessibilityLabel={`${tips.weightedPercentage}: ${label}`}>
      {label}
    </Chip>
  );
}

const styles = StyleSheet.create({
  progress: { gap: 4 },
  labels: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 4,
  },
  label: { fontFamily: fonts.medium, fontSize: 13 },
  chip: { height: 22 },
  chipText: { fontSize: 11, lineHeight: 14, marginVertical: 0 },
  bar: { height: 8, borderRadius: 2 },
});
