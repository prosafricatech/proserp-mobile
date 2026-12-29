// Port of live-repo bioProduction/dashboard/TrendCard.tsx: one trend over the dashboard's From
// and To, grouped by day, week, month or year at the card's own choice
// (bioKeys.dashboard.trend(org, metric, by, params)). Below web's lg breakpoint, which is every
// phone, the grouping is a drop-down labelled "Interval" rather than a row of buttons.

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import { bioDashboardApi } from '../../../api/modules/bioProduction/dashboard/services';
import type {
  BioDashboardParams,
  TrendGrouping,
  TrendMetric,
} from '../../../api/modules/bioProduction/types';
import { useAuth } from '../../../auth/AuthProvider';
import { dictionary, format } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { Card, SelectMenu } from '../../dashboard/ui';
import { bioKeys } from '../bioQueries';
import { isUnavailableOffline } from '../shared/bioReferenceQueries';
import { BioBarChart, BioLineChart, ChartSkeleton, type ChartSeries } from './bioCharts';

const t = dictionary.bioProduction.dashboard.trends;

const GROUPINGS: TrendGrouping[] = ['day', 'week', 'month', 'year'];

/** How a period is named on the axis. */
const axisLabel = (period: string, by: TrendGrouping) =>
  by === 'month'
    ? dayjs(`${period}-01`).format('MMM YYYY')
    : by === 'year'
      ? period
      : dayjs(period).format('D MMM');

/** How a period is named above its figures (web Tooltip labelFormatter). */
const periodTitle = (period: string, by: TrendGrouping) =>
  by === 'week'
    ? format(t.weekOf, { date: dayjs(period).format('D MMM YYYY') })
    : by === 'day'
      ? dayjs(period).format('ddd, D MMM YYYY')
      : axisLabel(period, by);

/** Web compact(): 1.5M, 250k, or the number itself. */
const compact = (value: number) =>
  value >= 1000000
    ? `${(value / 1000000).toLocaleString(undefined, { maximumFractionDigits: 1 })}M`
    : value >= 1000
      ? `${(value / 1000).toLocaleString(undefined, { maximumFractionDigits: 0 })}k`
      : String(value);

const twoDecimals = (value: number) =>
  value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// A refusal is shown at once; only a server fault is tried again.
const retryServerErrors = (failureCount: number, error: unknown) =>
  ((error as { response?: { status?: number } } | null)?.response?.status ?? 500) >= 500 &&
  failureCount < 2;

type Props = {
  metric: TrendMetric;
  title: string;
  series: ChartSeries[];
  /** The series on top of each other (web stackId). */
  stacked?: boolean;
  kind?: 'bar' | 'area' | 'line';
  params: BioDashboardParams;
  /** Figures are amounts: two decimals in the tooltip. */
  money?: boolean;
};

export default function TrendCard({
  metric,
  title,
  series,
  stacked = false,
  kind = 'bar',
  params,
  money = false,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const [by, setBy] = useState<TrendGrouping>('day');

  const query = useQuery({
    queryKey: bioKeys.dashboard.trend(organizationId, metric, by, params),
    queryFn: () => bioDashboardApi.trend({ ...params, metric, aggregate_by: by }),
    enabled: organizationId != null,
    retry: retryServerErrors,
    placeholderData: keepPreviousData,
  });
  const { data, isLoading, isError } = query;

  const message = (text: string) => (
    <Text style={[styles.message, { color: palette.textSecondary }]}>{text}</Text>
  );

  const body = () => {
    if (isUnavailableOffline(query)) return message(dictionary.offline.notAvailableOffline);
    if (isError && !data) return message(t.loadFailed);
    if (isLoading || !data) return <ChartSkeleton height={250} />;
    if (data.periods.length === 0) return message(t.none);

    const periods = data.periods;
    const chart = {
      labels: periods.map((row) => axisLabel(String(row.period), by)),
      series,
      rows: periods,
      height: 230,
      formatY: compact,
      // Web: whole-number ticks except on a line (the FCR).
      integerTicks: kind !== 'line',
      title: (index: number) => periodTitle(String(periods[index]?.period ?? ''), by),
      formatValue: (value: number) =>
        kind === 'line' || money ? twoDecimals(value) : value.toLocaleString(),
    };

    return kind === 'bar' ? (
      <BioBarChart {...chart} stacked={stacked} />
    ) : (
      <BioLineChart {...chart} area={kind === 'area'} />
    );
  };

  return (
    <Card
      title={title}
      action={
        <SelectMenu<TrendGrouping>
          label={t.interval}
          value={by}
          width={124}
          onChange={setBy}
          options={GROUPINGS.map((grouping) => [grouping, t[grouping]])}
        />
      }
    >
      {body()}
    </Card>
  );
}

const styles = StyleSheet.create({
  message: { paddingVertical: 8 },
});
