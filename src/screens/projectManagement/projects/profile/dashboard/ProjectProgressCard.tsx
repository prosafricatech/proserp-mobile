// Port of the "Project Progress" card of live-repo projectManagement/projects/profile/dashboard/
// ProjectDashboard.jsx: execution against time elapsed. The bar is green while execution keeps
// up, amber when time elapsed leads it by 5 points and red from 10. Web explains the colour in a
// hover tooltip; mobile shows that sentence under the bar.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ProgressBar, Text } from 'react-native-paper';
import type { ProjectDashboardFigures } from '../../../../../api/modules/projectManagement/types';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { CardLoading, DashboardCard, toProgress } from './dashboardUi';

const t = dictionary.projectManagement.dashboard;

// Web Math.min(100, Number(value).toFixed(2)): at most two decimals, trailing zeros dropped.
const shownPercent = (value: number) => Math.min(100, Number((Number(value) || 0).toFixed(2)));

export default function ProjectProgressCard({
  figures,
  loading,
}: {
  figures?: ProjectDashboardFigures;
  loading: boolean;
}) {
  const { palette } = useAppTheme();

  const execPercent = figures?.execution_percentage ?? 0;
  const timePercent = Math.min(figures?.time_progress_percentage ?? 0, 100);
  const diff = timePercent - execPercent;
  const tone = diff >= 10 ? 'error' : diff >= 5 ? 'warning' : 'success';
  const color = palette[tone];
  const status =
    tone === 'error' ? t.execBehind : tone === 'warning' ? t.execLagging : t.execOnTrack;

  return (
    <DashboardCard icon="timeline-outline" title={t.projectProgress}>
      {loading ? (
        <CardLoading />
      ) : (
        <View>
          <View style={styles.labels}>
            <Text style={[styles.label, { color: palette.textSecondary }]}>
              {`${t.execution} ${shownPercent(execPercent)}%`}
            </Text>
            <Text style={[styles.label, { color: palette.textSecondary }]}>
              {`${t.timeElapsed} ${shownPercent(timePercent)}%`}
            </Text>
          </View>
          <ProgressBar
            progress={toProgress(execPercent)}
            color={color}
            style={styles.bar}
            accessibilityLabel={status}
          />
          <Text style={[styles.status, { color }]}>{status}</Text>
        </View>
      )}
    </DashboardCard>
  );
}

const styles = StyleSheet.create({
  labels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 6,
  },
  label: { fontFamily: fonts.medium, fontSize: 13 },
  bar: { height: 8, borderRadius: 5 },
  status: { fontSize: 12, marginTop: 6 },
});
