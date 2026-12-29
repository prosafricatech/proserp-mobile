// Port of the tiles of live-repo projectManagement/reports/ProjectReports.tsx (its page gates live
// in ProjectReports.tsx): one tile per Project Management report, each opening its report in a
// full-screen dialog with a Close button. Only the Project Status Report exists today.
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import ProjectStatusReport from './projectStatusReport/ProjectStatusReport';

const t = dictionary.projectManagement.core.reports;

type ReportKey = 'projectStatusReport';

const REPORTS: { key: ReportKey; title: string; icon: string }[] = [
  { key: 'projectStatusReport', title: t.projectStatusReport, icon: 'chart-box-outline' },
];

export type ProjectReportsContentProps = {
  // A report key to open straight away (the route's `report` param).
  report?: string;
};

export default function ProjectReportsContent({ report }: ProjectReportsContentProps) {
  const { palette } = useAppTheme();

  // The open report; the route param opens its report until the user closes it.
  const [openKey, setOpenKey] = useState<ReportKey | null>(null);
  const [handledReport, setHandledReport] = useState<string | undefined>(undefined);
  if (report !== handledReport) {
    // Adjust state while rendering (no setState in an effect): a new `report` param opens its
    // report once. Web's page has no ?report= link; the mobile route param is the scaffold's.
    setHandledReport(report);
    const linked = REPORTS.find((item) => item.key === report);
    if (linked) setOpenKey(linked.key);
  }

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text
          variant="headlineSmall"
          accessibilityRole="header"
          style={[styles.title, { color: palette.textPrimary }]}
        >
          {t.title}
        </Text>

        <View style={[styles.card, { backgroundColor: palette.paper }]}>
          <View style={styles.grid}>
            {REPORTS.map((item) => (
              <Pressable
                key={item.key}
                accessibilityRole="button"
                accessibilityLabel={item.title}
                onPress={() => setOpenKey(item.key)}
                style={({ pressed }) => [
                  styles.tile,
                  { backgroundColor: pressed ? `${palette.primary}14` : 'transparent' },
                ]}
              >
                <Icon source={item.icon} size={40} color={palette.textPrimary} />
                <Text style={[styles.center, { color: palette.textPrimary }]}>{item.title}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* Web: a Dialog (full screen below lg) holding the report, with a Close action. */}
      {openKey === 'projectStatusReport' ? (
        <ProjectStatusReport onClose={() => setOpenKey(null)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 12 },
  title: { fontFamily: fonts.bold },
  card: { borderRadius: 12, padding: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  tile: { width: '50%', alignItems: 'center', gap: 6, padding: 12, borderRadius: 8 },
  center: { textAlign: 'center' },
});
