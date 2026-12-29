// Port of live-repo bioProduction/productionUnits/UnitEnvironment.tsx: a unit's conditions, the
// latest reading of each parameter, how it stands against its limits, and a trend over the
// chosen days (bioKeys.productionUnits.environment). It renders its own full-screen dialog.
// Used by the production units list and by the dashboard's condition alerts, which pass only
// { id, name } (web casts them to a unit).
//
// Web's recharts trend becomes a react-native-gifted-charts line: readings sit on a time scale
// (web XAxis type "time"), the watch limits are amber dashed lines and the critical ones red, and
// the y axis fits the readings, so a limit outside them is left out (web ReferenceLine's default
// "discard"). The hover tooltip becomes the press-and-drag pointer label, and the out-of-range
// chip's tooltip opens on tap.

import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { LineChart, type lineDataItem } from 'react-native-gifted-charts';
import { Button, Card, Chip, Dialog, Portal, ProgressBar, Text } from 'react-native-paper';
import { productionUnitsApi } from '../../../api/modules/bioProduction/productionUnits/services';
import type {
  BioEnvironmentParameter,
  BioProductionUnit,
} from '../../../api/modules/bioProduction/types';
import { useAuth } from '../../../auth/AuthProvider';
import FullScreenDialog from '../../../components/common/FullScreenDialog';
import { EmptyState, ErrorState } from '../../../components/common/ScreenState';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { bioKeys } from '../bioQueries';
import { rangeText, statusColor } from '../measurementParameters/rangeText';
import BioSelect from '../shared/BioSelect';
import { isUnavailableOffline } from '../shared/bioReferenceQueries';

const text = dictionary.bioProduction.productionUnits.environment;
const common = dictionary.bioProduction.common;

const PERIODS = [7, 14, 30, 90];
const DEFAULT_DAYS = 30;

export type UnitEnvironmentProps = {
  unit: Pick<BioProductionUnit, 'id' | 'name'>;
  open: boolean;
  onClose: () => void;
};

/**
 * A unit's conditions: the latest reading of each parameter, how it stands against its limits,
 * and a trend.
 */
export default function UnitEnvironment({ unit, open, onClose }: UnitEnvironmentProps) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  // Kept while the dialog is closed, as on web (the component stays mounted with its row).
  const [days, setDays] = useState(DEFAULT_DAYS);

  // ---- The unit's readings over the period (fetched only while open) ----
  const query = useQuery({
    queryKey: bioKeys.productionUnits.environment(organizationId, unit.id, days),
    queryFn: () => productionUnitsApi.environment(unit.id, { days }),
    enabled: open && organizationId != null,
  });
  const data = query.data;

  if (!open) return null;

  return (
    <FullScreenDialog
      title={format(text.title, { name: unit.name })}
      closeLabel={common.cancel}
      onDismiss={onClose}
      header={
        <View style={[styles.header, { borderBottomColor: palette.divider }]}>
          <BioSelect
            label={text.period}
            options={PERIODS.map((count) => ({
              value: count,
              label: format(text.days, { count }),
            }))}
            value={days}
            onChange={(value) => setDays(Number(value) || DEFAULT_DAYS)}
          />
        </View>
      }
    >
      {query.isLoading ? <ProgressBar indeterminate color={palette.primary} /> : null}

      {isUnavailableOffline(query) ? (
        <EmptyState message={dictionary.offline.notAvailableOffline} />
      ) : null}

      {query.isError && !data ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : null}

      {data && data.parameters.length === 0 ? (
        <Text style={{ color: palette.textSecondary }}>{text.none}</Text>
      ) : null}

      {data?.parameters.map((parameter) => (
        <ParameterCard key={parameter.id} parameter={parameter} />
      ))}
    </FullScreenDialog>
  );
}

// ---------- One parameter: its latest reading, the out-of-range count and the trend ----------

function ParameterCard({ parameter }: { parameter: BioEnvironmentParameter }) {
  const { palette } = useAppTheme();
  const [hintOpen, setHintOpen] = useState(false);
  const { latest } = parameter;
  const flagged = !!latest && latest.status !== 'ok';
  const unitLabel = parameter.unit_label ?? '';
  const decimals = Math.min(Math.max(Number(parameter.decimals) || 0, 0), 20);
  const outOfRangeColor = latest?.status === 'critical' ? palette.error : palette.warning;
  const outOfRangeHint = format(text.outOfRangeHint, {
    count: parameter.out_of_range,
    total: parameter.readings_count,
  });

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.cardContent}>
        <View style={styles.cardTop}>
          <View style={styles.flex}>
            <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
              {parameter.name}
            </Text>
            <Text
              style={[
                styles.value,
                {
                  color:
                    flagged && latest ? palette[statusColor(latest.status)] : palette.textPrimary,
                },
              ]}
            >
              {latest
                ? `${Number(latest.value).toLocaleString('en-US', {
                    maximumFractionDigits: decimals,
                  })} ${unitLabel}`.trim()
                : '—'}
            </Text>
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {latest ? dayjs(latest.measured_at).format('D MMM, HH:mm') : text.noReadings}
            </Text>
          </View>

          {parameter.out_of_range > 0 ? (
            <Pressable
              hitSlop={8}
              onPress={() => setHintOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={outOfRangeHint}
            >
              <Chip
                compact
                mode="outlined"
                style={[styles.chip, { borderColor: outOfRangeColor }]}
                textStyle={{ color: outOfRangeColor }}
              >
                {`${parameter.out_of_range}/${parameter.readings_count}`}
              </Chip>
            </Pressable>
          ) : null}
        </View>

        {parameter.series.length > 1 ? <ParameterTrend parameter={parameter} /> : null}

        <Text variant="bodySmall" style={[styles.limits, { color: palette.textSecondary }]}>
          {format(text.limits, {
            watch: rangeText(parameter.watch_min, parameter.watch_max),
            critical: rangeText(parameter.critical_min, parameter.critical_max),
          })}
        </Text>
      </Card.Content>

      <Portal>
        <Dialog visible={hintOpen} onDismiss={() => setHintOpen(false)}>
          <Dialog.Content>
            <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
              {outOfRangeHint}
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setHintOpen(false)}>{dictionary.tooltips.close}</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </Card>
  );
}

// ---------- The trend: readings on a time scale with the limits drawn across ----------

const HOUR = 3_600_000;
// The y-axis labels, and the room each date label under the axis takes.
const Y_LABEL_WIDTH = 44;
const X_LABEL_WIDTH = 56;
const INITIAL_SPACING = X_LABEL_WIDTH / 2;
const END_SPACING = 8;
// Web hides the dots on long series (recharts dot={data.length < 30}).
const MAX_DOTS = 30;

/** A rounded step for an axis: 1, 2, 2.5 or 5 times a power of ten. */
const niceStep = (raw: number) => {
  const power = 10 ** Math.floor(Math.log10(raw));
  const fraction = raw / power;
  const nice =
    fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10;
  return nice * power;
};

/** Web YAxis domain ['auto', 'auto']: rounded bounds around the readings. */
const niceDomain = (values: number[], sections = 4) => {
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) {
    const pad = Math.abs(min) * 0.1 || 1;
    min -= pad;
    max += pad;
  }
  const step = niceStep((max - min) / sections);
  const digits = Math.max(0, Math.ceil(-Math.log10(step)) + 1);
  const low = Number((Math.floor(min / step) * step).toFixed(digits));
  const high = Number((Math.ceil(max / step) * step).toFixed(digits));

  return { low, high, step, sections: Math.max(1, Math.round((high - low) / step)), digits };
};

function ParameterTrend({ parameter }: { parameter: BioEnvironmentParameter }) {
  const { palette } = useAppTheme();
  const { width } = useWindowDimensions();

  const points = parameter.series
    .map((point) => ({ time: dayjs(point.measured_at).valueOf(), value: Number(point.value) }))
    .filter((point) => Number.isFinite(point.time) && Number.isFinite(point.value))
    .sort((a, b) => a.time - b.time);
  if (points.length < 2) return null;

  // The dialog's and the card's padding, then the y-axis labels.
  const chartWidth = width - 32 - 32 - Y_LABEL_WIDTH - 8;
  const plotWidth = chartWidth - INITIAL_SPACING - END_SPACING - X_LABEL_WIDTH / 2;

  // Hours since the first reading; readings all at one moment are spread evenly instead.
  const first = points[0].time;
  const spanHours = (points[points.length - 1].time - first) / HOUR;
  const xOf = (time: number, index: number) => (spanHours > 0 ? (time - first) / HOUR : index);
  const xMax = spanHours > 0 ? spanHours : points.length - 1;
  const xScale = plotWidth / xMax;

  const domain = niceDomain(points.map((point) => point.value));
  const inRange = (value?: number | null): value is number =>
    value != null && Number(value) >= domain.low && Number(value) <= domain.high;
  const limits = [
    { value: parameter.watch_min, color: palette.warning },
    { value: parameter.watch_max, color: palette.warning },
    { value: parameter.critical_min, color: palette.error },
    { value: parameter.critical_max, color: palette.error },
  ].filter((limit) => inRange(limit.value));

  // A date under the axis wherever there is room for one (web minTickGap).
  const data: lineDataItem[] = [];
  let lastLabelAt = -Infinity;
  for (const [index, point] of points.entries()) {
    const x = xOf(point.time, index);
    const at = x * xScale;
    const labelled = at - lastLabelAt >= X_LABEL_WIDTH + 8;
    if (labelled) lastLabelAt = at;
    // A blank label must be a space: gifted-charts prints the x value for an empty one.
    data.push({ value: point.value, x, label: labelled ? dayjs(point.time).format('D MMM') : ' ' });
  }
  const limitLines = limits.map((limit) => [
    { value: Number(limit.value), x: 0, label: ' ' },
    { value: Number(limit.value), x: xMax, label: ' ' },
  ]);
  const limitColor = (index: number) => limits[index]?.color;
  const dashed = [4, 4];

  return (
    <View style={styles.chart}>
      <LineChart
        data={data}
        data2={limitLines[0]}
        data3={limitLines[1]}
        data4={limitLines[2]}
        data5={limitLines[3]}
        color1={palette.primary}
        color2={limitColor(0)}
        color3={limitColor(1)}
        color4={limitColor(2)}
        color5={limitColor(3)}
        thickness1={2}
        thickness2={1}
        thickness3={1}
        thickness4={1}
        thickness5={1}
        strokeDashArray2={dashed}
        strokeDashArray3={dashed}
        strokeDashArray4={dashed}
        strokeDashArray5={dashed}
        hideDataPoints1={points.length >= MAX_DOTS}
        dataPointsColor1={palette.primary}
        dataPointsRadius1={3}
        hideDataPoints2
        hideDataPoints3
        hideDataPoints4
        hideDataPoints5
        height={140}
        width={chartWidth}
        xOffset={0}
        xScale={xScale}
        spacing={X_LABEL_WIDTH}
        initialSpacing={INITIAL_SPACING}
        endSpacing={END_SPACING}
        disableScroll
        yAxisOffset={domain.low}
        maxValue={domain.high - domain.low}
        stepValue={domain.step}
        noOfSections={domain.sections}
        // Without these the axis drops the decimals (6.5 would read 6).
        showFractionalValues
        roundToDigits={domain.digits}
        formatYLabel={(label) => String(Number(Number(label).toFixed(domain.digits)))}
        yAxisLabelWidth={Y_LABEL_WIDTH}
        yAxisTextStyle={{ color: palette.textSecondary, fontSize: 10 }}
        xAxisLabelTextStyle={{ color: palette.textSecondary, fontSize: 10, width: X_LABEL_WIDTH }}
        rulesType="dashed"
        rulesColor={palette.divider}
        yAxisColor={palette.divider}
        xAxisColor={palette.divider}
        pointerConfig={{
          pointerStripColor: palette.divider,
          pointerColor: palette.primary,
          radius: 4,
          pointerLabelWidth: 170,
          pointerLabelHeight: 52,
          autoAdjustPointerLabelPosition: true,
          hidePointer2: true,
          hidePointer3: true,
          hidePointer4: true,
          hidePointer5: true,
          // The plotted values are shifted by the axis offset; read the reading itself.
          pointerLabelComponent: (_items: unknown, _secondary: unknown, index: number) => {
            const point = points[index];
            if (!point) return null;
            return (
              <View
                style={[
                  styles.tooltip,
                  { backgroundColor: palette.paper, borderColor: palette.divider },
                ]}
              >
                <Text style={[styles.tooltipTitle, { color: palette.textPrimary }]}>
                  {dayjs(point.time).format('D MMM, HH:mm')}
                </Text>
                <Text style={[styles.tooltipLine, { color: palette.primary }]}>
                  {`${parameter.name}: ${point.value} ${parameter.unit_label ?? ''}`.trim()}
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
  flex: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  card: { borderRadius: 12 },
  cardContent: { gap: 4 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  value: { fontFamily: fonts.semiBold, fontSize: 22 },
  chip: { backgroundColor: 'transparent', minHeight: 32 },
  limits: { marginTop: 4 },
  chart: { marginTop: 8, overflow: 'hidden' },
  tooltip: { borderWidth: 1, borderRadius: 6, padding: 8 },
  tooltipTitle: { fontFamily: fonts.semiBold, fontSize: 12, marginBottom: 2 },
  tooltipLine: { fontSize: 12 },
});
