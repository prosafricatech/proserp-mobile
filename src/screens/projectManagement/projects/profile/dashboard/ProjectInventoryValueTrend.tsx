// Port of live-repo projectManagement/projects/profile/dashboard/ProjectInventoryValueTrend.jsx
// (a recharts ComposedChart): one stacked area per product category and the "Total Value" line,
// with no legend. Web picks random area colours on every render; mobile uses the dashboard's
// stable chart palette. Web's hover tooltip becomes the press-and-drag pointer label.
import React from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';
import { Text } from 'react-native-paper';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { chartScale, shortNumber, sparseLabels } from '../../../../dashboard/format';
import { chartColors } from '../../../../dashboard/ui';
import ReportNotice from '../../../../pos/reports/shared/ReportNotice';
import { formatAmount, type InventoryTrendRow } from './dashboardData';

const t = dictionary.projectManagement.dashboard;

// Web's "Total Value" line colour.
const TOTAL_COLOR = '#1976d2';

export default function ProjectInventoryValueTrend({ data }: { data: InventoryTrendRow[] }) {
  const { palette } = useAppTheme();
  const { width } = useWindowDimensions();

  if (!data.length) {
    return <ReportNotice message={t.noInventoryValuesTrend} />;
  }

  // Web draws an area for every category of the first period.
  const categories = Object.keys(data[0].values);
  const colors = chartColors(palette).slice(2);
  const colorOf = (index: number) => colors[index % colors.length];

  // The dialog's padding (16 each side) and the y-axis labels.
  const chartWidth = width - 32 - 56 - 8;
  const fits = data.length <= 12;
  const names = data.map((row) => row.name);
  const labels = fits ? sparseLabels(names) : names;

  // Stacked areas: each category is drawn at its cumulative height.
  const cumulative = categories.map((_, index) =>
    data.map((row) =>
      categories.slice(0, index + 1).reduce((sum, category) => sum + (row.values[category] ?? 0), 0)
    )
  );
  const scale = chartScale([...data.map((row) => row.total), ...cumulative.flat()]);

  return (
    <View style={styles.chart}>
      <LineChart
        dataSet={[
          // The tallest stack first, so the smaller areas paint over it.
          ...cumulative
            .map((values, index) => ({
              data: values.map((value, j) => ({ value, label: labels[j] })),
              areaChart: true,
              color: colorOf(index),
              startFillColor: colorOf(index),
              endFillColor: colorOf(index),
              startOpacity: 0.25,
              endOpacity: 0.25,
              hideDataPoints: true,
              thickness: 1,
            }))
            .reverse(),
          {
            data: data.map((row, j) => ({ value: row.total, label: labels[j] })),
            color: TOTAL_COLOR,
            hideDataPoints: true,
            thickness: 2,
          },
        ]}
        height={300}
        width={chartWidth}
        adjustToWidth={fits}
        spacing={fits ? undefined : 56}
        initialSpacing={10}
        endSpacing={10}
        {...scale}
        formatYLabel={(value) => String(shortNumber(Number(value)))}
        yAxisLabelWidth={56}
        yAxisTextStyle={{ color: palette.textSecondary, fontSize: 10 }}
        xAxisLabelTextStyle={{
          color: palette.textSecondary,
          fontSize: 9,
          width: fits ? 100 : 70,
        }}
        rulesType="dashed"
        rulesColor={palette.divider}
        yAxisColor={palette.divider}
        xAxisColor={palette.divider}
        scrollToEnd={!fits}
        pointerConfig={{
          pointerStripColor: palette.divider,
          pointerColor: palette.primary,
          radius: 4,
          pointerLabelWidth: 200,
          pointerLabelHeight: 28 + (categories.length + 1) * 18,
          autoAdjustPointerLabelPosition: true,
          // Web's tooltip: each category's own value (not its stacked height) and the total.
          pointerLabelComponent: (_items: unknown, _secondary: unknown, index: number) => {
            const row = data[index];
            if (!row) return null;
            return (
              <View
                style={[
                  styles.tooltip,
                  { backgroundColor: palette.paper, borderColor: palette.divider },
                ]}
              >
                <Text style={[styles.tooltipTitle, { color: palette.textPrimary }]}>
                  {row.name}
                </Text>
                {categories.map((category, i) => (
                  <Text key={category} style={[styles.tooltipLine, { color: colorOf(i) }]}>
                    {`${category}: ${formatAmount(row.values[category])}`}
                  </Text>
                ))}
                <Text style={[styles.tooltipLine, { color: TOTAL_COLOR }]}>
                  {`${t.totalValue}: ${formatAmount(row.total)}`}
                </Text>
              </View>
            );
          },
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { paddingTop: 16 },
  tooltip: { borderWidth: 1, borderRadius: 6, padding: 8 },
  tooltipTitle: { fontFamily: fonts.semiBold, fontSize: 12, marginBottom: 2 },
  tooltipLine: { fontSize: 12 },
});
