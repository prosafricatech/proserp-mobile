// Port of the recharts set-up shared by live-repo bioProduction/dashboard/TrendCard.tsx and
// bioProduction/FeedProjection.tsx: bars (side by side or stacked), areas and lines over a run of
// periods, dashed rules, a legend when there is more than one series, and each series' figure for
// a period. Drawn with react-native-gifted-charts at the width of the card; when the periods do
// not fit, the chart scrolls sideways and the axis names every few periods. Web's hover tooltip
// becomes a tap on a bar (the period's figures show under the chart) or a press-and-drag on a
// line or area.

import React, { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { BarChart, LineChart } from 'react-native-gifted-charts';
import { Text } from 'react-native-paper';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { Legend } from '../../dashboard/accountsCards';
import { chartScale } from '../../dashboard/format';

export type ChartSeries = { key: string; label: string; color: string };

/** One period's figures by series key; null (or missing) where the period has none. */
export type ChartRow = Record<string, unknown>;

type ChartProps = {
  /** What each period is called on the axis. */
  labels: string[];
  series: ChartSeries[];
  rows: ChartRow[];
  /** The height of the plot itself, without the axis labels and the legend. */
  height: number;
  /** A y-axis tick (web YAxis tickFormatter). */
  formatY: (value: number) => string;
  /** Whole-number ticks only (web allowDecimals={false}). */
  integerTicks?: boolean;
  /** The heading of one period's figures (web Tooltip labelFormatter). */
  title: (index: number) => string;
  /** One series' figure for a period (web Tooltip formatter). */
  formatValue: (value: number) => string;
};

// Room for an axis label such as "12 Dec" or "Dec 2026".
const LABEL_WIDTH = 56;
// The narrowest a period may get before the chart scrolls instead.
const MIN_BAR_SLOT = 12;
const MIN_POINT_SPACING = 14;
// Web lets one bar fill its whole period; a phone reads better with a capped width.
const MAX_BAR_WIDTH = 40;
// The space before the first point and after the last one on a line or area.
const LINE_EDGE = 10;

/** A figure as a number, or null when there is none. */
export const chartValue = (row: ChartRow | undefined, key: string): number | null => {
  const value = row?.[key];
  if (value === null || value === undefined || value === '') return null;

  const number = Number(value);
  return Number.isNaN(number) ? null : number;
};

/** Round ticks; with integerTicks never a fraction of one (a count of deaths or readings). */
const scaleFor = (values: number[], integerTicks?: boolean) => {
  const scale = chartScale(values);
  if (!integerTicks || scale.stepValue >= 1) return scale;

  const top = Math.max(1, Math.ceil(Math.max(0, ...values)));
  return { maxValue: top, stepValue: 1, noOfSections: top };
};

/** Wide enough for the longest tick. */
const yLabelWidthFor = (formatY: (value: number) => string, maxValue: number) =>
  Math.max(28, Math.ceil(formatY(maxValue).length * 6.5) + 8);

/** The chart's own width, measured once it is laid out. */
function useMeasuredWidth() {
  const [width, setWidth] = useState(0);
  const onLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.width);
    if (next !== width) setWidth(next);
  };

  return { width, onLayout };
}

/**
 * The tapped period, kept only while the chart shows the same periods: a new interval or horizon
 * starts with nothing chosen.
 */
function useChosenPeriod(labels: string[]) {
  const signature = labels.join('|');
  const [chosen, setChosen] = useState<{ signature: string; index: number } | null>(null);
  const index = chosen && chosen.signature === signature ? chosen.index : null;

  return { index, choose: (next: number) => setChosen({ signature, index: next }) };
}

function AxisLabel({ text, width, shift }: { text: string; width: number; shift: number }) {
  const { palette } = useAppTheme();

  return (
    <Text
      numberOfLines={1}
      style={[
        styles.axisLabel,
        { width, color: palette.textSecondary, transform: [{ translateX: shift }] },
      ]}
    >
      {text}
    </Text>
  );
}

/** One period's figures, as web's tooltip lists them. */
function PeriodFigures({
  heading,
  series,
  row,
  formatValue,
}: {
  heading: string;
  series: ChartSeries[];
  row: ChartRow | undefined;
  formatValue: (value: number) => string;
}) {
  const { palette } = useAppTheme();

  return (
    <View
      style={[styles.figures, { borderColor: palette.divider, backgroundColor: palette.paper }]}
    >
      <Text style={[styles.figuresTitle, { color: palette.textPrimary }]}>{heading}</Text>
      {series.map((item) => {
        const value = chartValue(row, item.key);
        if (value === null) return null;

        return (
          <Text key={item.key} style={[styles.figureLine, { color: item.color }]}>
            {`${item.label}: ${formatValue(value)}`}
          </Text>
        );
      })}
    </View>
  );
}

/**
 * Web <BarChart> with one <Bar> per series: side by side, or one on top of the other with
 * `stacked` (web stackId). Tapping a bar shows that period's figures under the chart.
 */
export function BioBarChart({
  labels,
  series,
  rows,
  height,
  formatY,
  integerTicks,
  title,
  formatValue,
  stacked = false,
}: ChartProps & { stacked?: boolean }) {
  const { palette } = useAppTheme();
  const { width, onLayout } = useMeasuredWidth();
  const chosen = useChosenPeriod(labels);

  const perPeriod = stacked ? 1 : series.length;
  const values = stacked
    ? rows.map((row) => series.reduce((sum, item) => sum + (chartValue(row, item.key) ?? 0), 0))
    : rows.flatMap((row) => series.map((item) => chartValue(row, item.key) ?? 0));
  const scale = scaleFor(values, integerTicks);
  const yLabelWidth = yLabelWidthFor(formatY, scale.maxValue);

  // Each period gets an equal slot; its bars take most of it and the rest is the gap.
  const available = Math.max(0, width - yLabelWidth - 4);
  const fitSlot = rows.length ? available / rows.length : available;
  const slot = Math.max(fitSlot, MIN_BAR_SLOT * perPeriod);
  const fits = slot <= fitSlot + 0.5;
  const inner = perPeriod > 1 ? 2 : 0;
  const barWidth = Math.min(
    MAX_BAR_WIDTH,
    Math.max(2, (slot * 0.65 - inner * (perPeriod - 1)) / perPeriod)
  );
  const groupWidth = barWidth * perPeriod + inner * (perPeriod - 1);
  const gap = Math.max(2, slot - groupWidth);
  // Name every n-th period so the labels do not run into each other.
  const every = Math.max(1, Math.ceil(LABEL_WIDTH / slot));

  // gifted-charts starts a bar's label half its spacing before the bar; centre it on the period.
  const labelOf = (index: number, spacing: number) =>
    index % every === 0
      ? () => (
          <AxisLabel
            text={labels[index] ?? ''}
            width={LABEL_WIDTH}
            shift={groupWidth / 2 - LABEL_WIDTH / 2 + spacing / 2}
          />
        )
      : undefined;

  const stackData = rows.map((row, index) => ({
    stacks: series.map((item) => ({ value: chartValue(row, item.key) ?? 0, color: item.color })),
    spacing: gap,
    labelComponent: labelOf(index, gap),
  }));

  const data = rows.flatMap((row, index) =>
    series.map((item, position) => {
      const spacing = position === perPeriod - 1 ? gap : inner;

      return {
        value: chartValue(row, item.key) ?? 0,
        frontColor: item.color,
        spacing,
        labelComponent: position === 0 ? labelOf(index, spacing) : undefined,
      };
    })
  );

  return (
    <View onLayout={onLayout}>
      {width > 0 && series.length > 0 ? (
        <BarChart
          {...(stacked ? { stackData } : { data })}
          height={height}
          width={available}
          barWidth={barWidth}
          spacing={gap}
          initialSpacing={gap / 2}
          endSpacing={gap / 2}
          disableScroll={fits}
          {...scale}
          showFractionalValues={!Number.isInteger(scale.stepValue)}
          roundToDigits={2}
          formatYLabel={(value) => formatY(Number(value))}
          yAxisLabelWidth={yLabelWidth}
          yAxisTextStyle={[styles.yLabel, { color: palette.textSecondary }]}
          rulesType="dashed"
          rulesColor={palette.divider}
          yAxisColor={palette.divider}
          xAxisColor={palette.divider}
          barBorderTopLeftRadius={stacked ? 0 : 3}
          barBorderTopRightRadius={stacked ? 0 : 3}
          onPress={(_item: unknown, index: number) =>
            chosen.choose(stacked ? index : Math.floor(index / Math.max(1, perPeriod)))
          }
        />
      ) : (
        <View style={{ height: height + 30 }} />
      )}

      {series.length > 1 ? (
        <Legend
          shape="square"
          items={series.map((item) => ({ name: item.label, color: item.color }))}
        />
      ) : null}

      {chosen.index !== null ? (
        <PeriodFigures
          heading={title(chosen.index)}
          series={series}
          row={rows[chosen.index]}
          formatValue={formatValue}
        />
      ) : null}
    </View>
  );
}

/**
 * Web <LineChart> / <AreaChart>: one line (or filled area with `area`) per series, a dot on every
 * figure, and a gap left as a straight join between its neighbours (web connectNulls). Press and
 * drag along the chart to read each period's figures.
 */
export function BioLineChart({
  labels,
  series,
  rows,
  height,
  formatY,
  integerTicks,
  title,
  formatValue,
  area = false,
}: ChartProps & { area?: boolean }) {
  const { palette } = useAppTheme();
  const { width, onLayout } = useMeasuredWidth();

  const values = rows.flatMap((row) =>
    series.map((item) => chartValue(row, item.key)).filter((value) => value !== null)
  );
  const scale = scaleFor(values, integerTicks);
  const yLabelWidth = yLabelWidthFor(formatY, scale.maxValue);

  const available = Math.max(0, width - yLabelWidth - 4);
  const count = rows.length;
  const single = count === 1;
  const fitSpacing = count > 1 ? (available - LINE_EDGE * 2) / (count - 1) : available;
  const spacing = count > 1 ? Math.max(fitSpacing, MIN_POINT_SPACING) : available;
  const fits = spacing <= fitSpacing + 0.5;
  const every = Math.max(1, Math.ceil(LABEL_WIDTH / Math.max(spacing, 1)));

  // gifted-charts starts a point's label half the spacing before the point; centre it.
  const labelOf = (index: number) =>
    index % every === 0
      ? () => (
          <AxisLabel
            text={labels[index] ?? ''}
            width={LABEL_WIDTH}
            shift={spacing / 2 - LABEL_WIDTH / 2}
          />
        )
      : undefined;

  // A series with no figure at all draws nothing (gifted-charts would also drop its labels).
  const drawn = series.filter((item) => rows.some((row) => chartValue(row, item.key) !== null));
  const dataSet = drawn.map((item) => ({
    data: rows.map((row, index) => ({
      value: chartValue(row, item.key) ?? undefined,
      labelComponent: labelOf(index),
    })),
    color: item.color,
    dataPointsColor: item.color,
    dataPointsRadius: area ? 2.5 : 3,
    thickness: 2,
    ...(area
      ? {
          areaChart: true,
          startFillColor: item.color,
          endFillColor: item.color,
          startOpacity: 0.15,
          endOpacity: 0.15,
        }
      : {}),
  }));

  return (
    <View onLayout={onLayout}>
      {width > 0 && dataSet.length > 0 ? (
        <LineChart
          dataSet={dataSet}
          curved
          height={height}
          width={available}
          spacing={spacing}
          initialSpacing={single ? available / 2 : LINE_EDGE}
          endSpacing={LINE_EDGE}
          disableScroll={fits}
          extrapolateMissingValues={false}
          {...scale}
          showFractionalValues={!Number.isInteger(scale.stepValue)}
          roundToDigits={2}
          formatYLabel={(value) => formatY(Number(value))}
          yAxisLabelWidth={yLabelWidth}
          yAxisTextStyle={[styles.yLabel, { color: palette.textSecondary }]}
          rulesType="dashed"
          rulesColor={palette.divider}
          yAxisColor={palette.divider}
          xAxisColor={palette.divider}
          pointerConfig={{
            pointerStripColor: palette.divider,
            pointerColor: palette.primary,
            pointerColorsForDataSet: drawn.map((item) => item.color),
            radius: 4,
            pointerLabelWidth: 190,
            pointerLabelHeight: 30 + series.length * 18,
            autoAdjustPointerLabelPosition: true,
            pointerLabelComponent: (_items: unknown, _secondary: unknown, index: number) => (
              <PeriodFigures
                heading={title(index)}
                series={series}
                row={rows[index]}
                formatValue={formatValue}
              />
            ),
          }}
        />
      ) : (
        <View style={{ height: height + 30 }} />
      )}

      {series.length > 1 ? (
        <Legend items={series.map((item) => ({ name: item.label, color: item.color }))} />
      ) : null}
    </View>
  );
}

/** Web <Skeleton variant='rounded'> while a chart loads. */
export function ChartSkeleton({ height }: { height: number }) {
  const { palette } = useAppTheme();

  return <View style={[styles.skeleton, { height, backgroundColor: palette.divider }]} />;
}

const styles = StyleSheet.create({
  axisLabel: { fontSize: 10, textAlign: 'center' },
  yLabel: { fontSize: 10 },
  figures: { borderWidth: 1, borderRadius: 6, padding: 8, marginTop: 8 },
  figuresTitle: { fontFamily: fonts.semiBold, fontSize: 12, marginBottom: 2 },
  figureLine: { fontSize: 12 },
  skeleton: { borderRadius: 8, opacity: 0.4 },
});
