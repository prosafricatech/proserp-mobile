// Port of CostBreakdownChart in live-repo production/reports/CostReport.tsx: a donut of the
// materials, the ledger expenses and the by-product offset (only the parts above zero, coloured
// in that order from web's palette). Web labels each slice "name (share%)", names them again in
// a legend and shows the amount in a hover tooltip; on a phone the slice labels would overlap,
// so the legend under the donut carries the name, the share and the amount.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { PieChart } from 'react-native-gifted-charts';
import type { ProductionCostReport } from '../../../api/modules/manufacturing/types';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { twoDecimals } from './productionReportFormat';

const t = dictionary.manufacturing.reports;

// Web COST_PALETTE, given out by position among the parts that are shown.
const COST_PALETTE = ['#1976d2', '#ed6c02', '#2e7d32'];

// Web: innerRadius '45%' inside outerRadius '70%' of a 260 pt box.
const RADIUS = 90;
const INNER_RADIUS = 58;

export default function CostBreakdownChart({
  summary,
}: {
  summary: ProductionCostReport['summary'];
}) {
  const { palette } = useAppTheme();

  const data = [
    { name: t.materials, value: Number(summary?.total_material_cost || 0) },
    { name: t.ledgerExpenses, value: Number(summary?.total_ledger_expense_cost || 0) },
    { name: t.byProductOffset, value: Number(summary?.total_by_product_offset || 0) },
  ].filter((part) => part.value > 0);

  if (!data.length) {
    return <Text style={[styles.empty, { color: palette.textSecondary }]}>{t.noCostData}</Text>;
  }

  const total = data.reduce((sum, part) => sum + part.value, 0);
  const color = (index: number) => COST_PALETTE[index % COST_PALETTE.length];

  return (
    <View style={styles.chart}>
      <PieChart
        data={data.map((part, index) => ({ value: part.value, color: color(index) }))}
        donut
        radius={RADIUS}
        innerRadius={INNER_RADIUS}
        innerCircleColor={palette.paper}
        // Web paddingAngle={3}: a thin gap between the slices.
        strokeWidth={2}
        strokeColor={palette.paper}
      />
      <View style={styles.legend}>
        {data.map((part, index) => (
          <View key={part.name} style={styles.legendRow}>
            <View style={[styles.swatch, { backgroundColor: color(index) }]} />
            <Text style={[styles.legendName, { color: palette.textPrimary }]}>
              {`${part.name} (${((part.value / total) * 100).toFixed(1)}%)`}
            </Text>
            <Text style={[styles.legendValue, { color: palette.textPrimary }]}>
              {twoDecimals(part.value)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { textAlign: 'center', paddingVertical: 8 },
  chart: { alignItems: 'center', gap: 16, paddingVertical: 8 },
  legend: { alignSelf: 'stretch', gap: 8 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  swatch: { width: 12, height: 12, borderRadius: 2 },
  legendName: { flex: 1, fontSize: 13 },
  legendValue: { fontSize: 13 },
});
