// Port of live-repo bioProduction/batches/MeasurementTrend.tsx: one reading of the units a batch
// lived in, over time. Pick a parameter (water oxygen, pH, temperature, ...) from those measured
// during the batch and it is drawn as a line over a time axis, each reading marked green, amber
// or red as web marks it, and the start of each stage marked with a dashed line.
//
// Web shades the watch and critical ranges behind the line; gifted-charts cannot shade a band,
// so each limit is drawn as a dashed line in the band's colour (amber watch, red critical), and
// the caption under the chart names the ranges as web's does. Web's hover tooltip becomes a
// press and drag along the line; the axis names the first and last day.

import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';
import { ProgressBar, Text } from 'react-native-paper';
import { batchesApi } from '../../../../api/modules/bioProduction/batches/services';
import type { BatchMeasurementTrend } from '../../../../api/modules/bioProduction/types';
import { useAuth } from '../../../../auth/AuthProvider';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { bioKeys } from '../../bioQueries';
import BioSelect from '../../shared/BioSelect';

const t = dictionary.bioProduction.batches.summary.measurementTrend;

const DAY = 24 * 60 * 60 * 1000;
const HEIGHT = 200;
const EDGE = 12;
const Y_LABEL_WIDTH = 44;

const num = (value: number, digits = 2) =>
  Number(value).toLocaleString(undefined, { maximumFractionDigits: digits });

type Point = BatchMeasurementTrend['points'][number];

/** A reading on the line, or the start of a stage marked on it between two readings. */
type Node = { time: number; value: number; reading?: Point; stage?: string };

type Props = {
  batchId: number;
  parameters: { parameter_id: number; name: string; unit_label: string | null }[];
};

export default function MeasurementTrend({ batchId, parameters }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const [picked, setPicked] = useState<string | number>(parameters[0]?.parameter_id ?? '');
  const [width, setWidth] = useState(0);

  // Web resets the choice in an effect when it is no longer among the parameters.
  const chosen = parameters.some((parameter) => parameter.parameter_id === picked)
    ? picked
    : (parameters[0]?.parameter_id ?? '');

  const { data, isFetching, isError } = useQuery({
    queryKey: bioKeys.batches.measurementTrend(organizationId, batchId, Number(chosen)),
    queryFn: () => batchesApi.measurementTrend(batchId, Number(chosen)),
    enabled: organizationId != null && !!chosen,
    placeholderData: (previous) => previous,
  });

  const colour = { ok: palette.success, watch: palette.warning, critical: palette.error };
  const limits = data?.parameter;
  const readings = [...(data?.points ?? [])]
    .map((point) => ({ ...point, time: dayjs(point.measured_at).valueOf() }))
    .sort((a, b) => a.time - b.time);
  const values = readings.map((point) => point.value);

  // The axis spans the readings and any limit, so every limit is always in view.
  const lows = [...values, limits?.critical_min, limits?.watch_min].filter(
    (value): value is number => value != null
  );
  const highs = [...values, limits?.critical_max, limits?.watch_max].filter(
    (value): value is number => value != null
  );
  const low = lows.length ? Math.min(...lows) : 0;
  const high = highs.length ? Math.max(...highs) : 1;
  const pad = (high - low || 1) * 0.08;
  const label = (value: number | null) =>
    value == null || !limits
      ? ''
      : `${num(value, limits.decimals)}${limits.unit_label ? ` ${limits.unit_label}` : ''}`;

  // Stage starts between the first and the last reading are marked on the line, at the value it
  // has there; web's axis does not reach the ones outside the readings either.
  const first = readings[0]?.time ?? 0;
  const last = readings[readings.length - 1]?.time ?? 0;
  const nodes: Node[] = readings.map((reading) => ({
    time: reading.time,
    value: reading.value,
    reading,
  }));
  (data?.stages ?? []).slice(1).forEach((stage) => {
    const time = dayjs(stage.start_date).valueOf();
    if (time <= first || time >= last) return;

    const after = nodes.findIndex((node) => node.time >= time);
    const next = nodes[after];
    const before = nodes[after - 1];
    const share = (time - before.time) / (next.time - before.time || 1);
    nodes.splice(after, 0, {
      time,
      value: before.value + (next.value - before.value) * share,
      stage: stage.name,
    });
  });

  const plotWidth = Math.max(0, width - Y_LABEL_WIDTH - EDGE * 2);
  const span = Math.max((last - first) / DAY, 0);
  // Readings spread over time sit at their time (days from the first, as gifted-charts' x);
  // readings all taken at one moment are simply spaced evenly.
  const timed = span > 0;
  const lineData = nodes.map((node) => ({
    ...(timed ? { x: (node.time - first) / DAY } : {}),
    value: node.value,
    ...(node.stage
      ? {
          hideDataPoint: true,
          showVerticalLine: true,
          verticalLineColor: palette.textSecondary,
          verticalLineThickness: 1,
          verticalLineStrokeDashArray: [4, 4],
        }
      : {
          dataPointColor: colour[node.reading?.status ?? 'ok'] ?? palette.success,
          dataPointRadius: 4,
        }),
  }));
  // Each limit as a dashed line across the chart, in its band's colour.
  const limitLines = [
    { value: limits?.watch_max, color: palette.warning },
    { value: limits?.watch_min, color: palette.warning },
    { value: limits?.critical_max, color: palette.error },
    { value: limits?.critical_min, color: palette.error },
  ]
    .filter((line): line is { value: number; color: string } => line.value != null)
    .map((line) => ({
      color: line.color,
      data: timed
        ? [
            { x: 0, value: line.value },
            { x: span, value: line.value },
          ]
        : nodes.map(() => ({ value: line.value })),
    }));
  const [line2, line3, line4, line5] = limitLines;

  const onLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.width);
    if (next !== width) setWidth(next);
  };

  return (
    <View style={styles.root}>
      <BioSelect
        required
        label={t.parameter}
        options={parameters.map((parameter) => ({
          value: parameter.parameter_id,
          label: `${parameter.name}${parameter.unit_label ? ` (${parameter.unit_label})` : ''}`,
        }))}
        value={chosen}
        onChange={setPicked}
      />

      {isFetching && !data ? <ProgressBar indeterminate color={palette.primary} /> : null}
      {isError ? <Text style={{ color: palette.textSecondary }}>{t.failed}</Text> : null}
      {data && readings.length === 0 ? (
        <Text style={{ color: palette.textSecondary }}>{t.none}</Text>
      ) : null}

      {data && readings.length > 0 && limits ? (
        <>
          <View onLayout={onLayout}>
            {width > 0 ? (
              <LineChart
                data={lineData}
                data2={line2?.data}
                data3={line3?.data}
                data4={line4?.data}
                data5={line5?.data}
                color1={palette.primary}
                color2={line2?.color}
                color3={line3?.color}
                color4={line4?.color}
                color5={line5?.color}
                thickness1={2}
                thickness2={1}
                thickness3={1}
                thickness4={1}
                thickness5={1}
                strokeDashArray2={[6, 4]}
                strokeDashArray3={[6, 4]}
                strokeDashArray4={[6, 4]}
                strokeDashArray5={[6, 4]}
                hideDataPoints2
                hideDataPoints3
                hideDataPoints4
                hideDataPoints5
                height={HEIGHT}
                width={plotWidth + EDGE * 2}
                spacing={
                  timed
                    ? plotWidth / Math.max(1, nodes.length)
                    : plotWidth / Math.max(1, nodes.length - 1)
                }
                initialSpacing={EDGE}
                endSpacing={EDGE}
                disableScroll
                yAxisOffset={low - pad}
                maxValue={high + pad - (low - pad)}
                noOfSections={4}
                formatYLabel={(value) => num(Number(value), limits.decimals)}
                yAxisLabelWidth={Y_LABEL_WIDTH}
                yAxisTextStyle={[styles.axis, { color: palette.textSecondary }]}
                rulesType="dashed"
                rulesColor={palette.divider}
                yAxisColor={palette.divider}
                xAxisColor={palette.divider}
                pointerConfig={{
                  pointerStripColor: palette.divider,
                  pointerColor: palette.primary,
                  radius: 5,
                  pointerLabelWidth: 170,
                  pointerLabelHeight: 44,
                  autoAdjustPointerLabelPosition: true,
                  pointerLabelComponent: (_items: unknown, _secondary: unknown, index: number) => {
                    const node = nodes[index];
                    if (!node) return null;

                    return (
                      <View
                        style={[
                          styles.tooltip,
                          { backgroundColor: palette.paper, borderColor: palette.divider },
                        ]}
                      >
                        <Text style={[styles.tooltipTitle, { color: palette.textPrimary }]}>
                          {node.stage ?? dayjs(node.time).format('D MMM YYYY, HH:mm')}
                        </Text>
                        {node.reading ? (
                          <Text style={[styles.tooltipLine, { color: palette.textPrimary }]}>
                            {`${limits.name}: ${label(node.reading.value)}${
                              node.reading.unit ? ` · ${node.reading.unit}` : ''
                            }`}
                          </Text>
                        ) : null}
                      </View>
                    );
                  },
                }}
              />
            ) : (
              <View style={{ height: HEIGHT + 30 }} />
            )}
          </View>
          <View style={[styles.range, { marginLeft: Y_LABEL_WIDTH }]}>
            <Text style={[styles.axis, { color: palette.textSecondary }]}>
              {dayjs(first).format('D MMM')}
            </Text>
            <Text style={[styles.axis, { color: palette.textSecondary }]}>
              {dayjs(last).format('D MMM')}
            </Text>
          </View>
          <Text style={[styles.caption, { color: palette.textSecondary }]}>
            {t.legend}
            {limits.watch_min != null || limits.watch_max != null
              ? ` ${format(t.watch, {
                  range: [label(limits.watch_min), label(limits.watch_max)]
                    .filter(Boolean)
                    .join(' – '),
                })}`
              : ''}
            {limits.critical_min != null || limits.critical_max != null
              ? ` ${format(t.critical, {
                  range: [label(limits.critical_min), label(limits.critical_max)]
                    .filter(Boolean)
                    .join(' – '),
                })}`
              : ''}
          </Text>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { padding: 12, gap: 12 },
  axis: { fontSize: 10 },
  range: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -8 },
  caption: { fontSize: 12 },
  tooltip: { borderWidth: 1, borderRadius: 6, padding: 6 },
  tooltipTitle: { fontFamily: fonts.semiBold, fontSize: 12 },
  tooltipLine: { fontSize: 12 },
});
