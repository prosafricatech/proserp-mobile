// Port of live-repo projectManagement/projects/profile/deliverables/tab/DeliverableSummary.jsx: the
// deliverable's certified and executed percentages as two horizontal bars on a 0–100% scale. Web
// draws them with MUI X BarChart, each bar over a full-width background track and labelled
// "{value}%" at its end; mobile draws the same bars with views.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { DeliverableDetails } from '../../../../../../api/modules/projectManagement/types';
import { dictionary } from '../../../../../../i18n';
import { fonts } from '../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../theme/ThemeProvider';

const t = dictionary.projectManagement.deliverables;

// The bar fill stays on the chart's 0–100% scale; the label shows the real value.
const fillWidth = (value: number) => `${Math.min(Math.max(value, 0), 100)}%` as const;

type Props = {
  deliverableDetails?: DeliverableDetails;
};

export default function DeliverableSummary({ deliverableDetails }: Props) {
  const { palette, isDark } = useAppTheme();

  if (!deliverableDetails) {
    return <Text style={[styles.noData, { color: palette.textSecondary }]}>{t.noData}</Text>;
  }

  const bars = [
    {
      key: 'certification',
      label: t.certification,
      value: Number(deliverableDetails.certified_percentage ?? 0),
    },
    {
      key: 'execution',
      label: t.execution,
      value: Number(deliverableDetails.executed_percentage ?? 0),
    },
  ];
  // Web's track: a 5% tint of the text colour.
  const trackColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';

  return (
    <View style={styles.wrap}>
      {bars.map((bar) => (
        <View
          key={bar.key}
          style={styles.bar}
          accessible
          accessibilityLabel={`${bar.label}: ${bar.value}%`}
        >
          <Text style={[styles.label, { color: palette.textPrimary }]}>{bar.label}</Text>
          <View style={styles.trackRow}>
            <View style={[styles.track, { backgroundColor: trackColor }]}>
              <View
                style={[
                  styles.fill,
                  { width: fillWidth(bar.value), backgroundColor: palette.primary },
                ]}
              />
            </View>
            <Text style={[styles.value, { color: palette.textPrimary }]}>{`${bar.value}%`}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14, paddingVertical: 8 },
  noData: { textAlign: 'center', padding: 16 },
  bar: { gap: 6 },
  label: { fontFamily: fonts.medium, fontSize: 13 },
  trackRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  track: { flex: 1, height: 24, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  value: { minWidth: 48, fontSize: 12, textAlign: 'right' },
});
