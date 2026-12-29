// Port of live-repo bioProduction/reports/BioReports.tsx (BioReportsContent): the report tiles and
// the open report (ReportViewer). Cost by group is all money, so it is only offered to those who
// may read financial reports. `report` (web ?report=<id>, e.g. the unit groups' "Cost by group"
// button) opens that report straight away; BioReports.tsx then clears the param so the same link
// works again. The page gate is BioReports.tsx.

import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import {
  REPORTS,
  type BioReportId,
  type ReportDefinition,
} from '../../../api/modules/bioProduction/types';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import InfoHint from '../shared/InfoHint';
import { useBioAccess } from '../shared/useBioAccess';
import ReportViewer from './ReportViewer';

const dict = dictionary.bioProduction.reports;

// Web's MUI icons as Material Community icons.
const ICONS: Record<BioReportId, string> = {
  'group-cost': 'chart-bar', // BarChartOutlined
  'batch-performance': 'speedometer', // SpeedOutlined
  mortality: 'heart-broken-outline', // HeartBrokenOutlined
  feed: 'silverware-fork-knife', // RestaurantOutlined
  'harvest-output': 'egg-outline', // EggAltOutlined
  'feed-projection': 'trending-up', // TrendingUpOutlined
};

export type BioReportsContentProps = { report?: string };

export default function BioReportsContent({ report }: BioReportsContentProps) {
  const { palette } = useAppTheme();
  const { finance } = useBioAccess();
  const available = REPORTS.filter((item) => finance || item.id !== 'group-cost');

  const [open, setOpen] = useState<ReportDefinition | null>(null);

  // A link such as { report: 'group-cost' } opens that report once (web: an effect on the search
  // params). Adjusted while rendering, as the param changes.
  const [handledReport, setHandledReport] = useState<string | undefined>(undefined);
  if (report !== handledReport) {
    setHandledReport(report);
    const wanted = available.find((item) => item.id === report);
    if (wanted) setOpen(wanted);
  }

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="headlineSmall" style={[styles.title, { color: palette.textPrimary }]}>
          {dict.pageTitle}
        </Text>

        <View style={[styles.card, { backgroundColor: palette.paper }]}>
          <View style={styles.grid}>
            {available.map((item) => {
              const card = dict.cards[item.id];

              return (
                <View key={item.id} style={styles.tile}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={card.title}
                    onPress={() => setOpen(item)}
                    style={({ pressed }) => [
                      styles.tilePress,
                      { backgroundColor: pressed ? `${palette.primary}14` : 'transparent' },
                    ]}
                  >
                    <Icon source={ICONS[item.id]} size={40} color={palette.textPrimary} />
                    <Text style={[styles.tileTitle, { color: palette.textPrimary }]}>
                      {card.title}
                    </Text>
                  </Pressable>
                  {/* The explanation sits behind the info icon, as on form fields; pressing it
                      must not open the report. */}
                  <View style={styles.hint}>
                    <InfoHint text={card.description} />
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      </ScrollView>

      {open ? <ReportViewer key={open.id} definition={open} onClose={() => setOpen(null)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 12 },
  title: { fontFamily: fonts.bold },
  card: { borderRadius: 12, padding: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  tile: { width: '50%' },
  tilePress: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    minHeight: 112,
  },
  tileTitle: { textAlign: 'center' },
  hint: { position: 'absolute', top: 0, right: 0 },
});
