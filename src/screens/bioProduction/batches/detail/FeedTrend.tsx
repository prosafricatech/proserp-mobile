// Port of live-repo bioProduction/batches/FeedTrend.tsx: feed given over the whole of a batch's
// time, in kilograms and (money users only) what it cost, by day, week or month. Days with no
// feed show as zero so gaps in feeding are visible.
//
// Web draws one chart, bars (kg) on the left axis and a line (cost) on the right. A phone gets
// the bars, then the cost line in its own chart under them, each named as web's legend names it;
// a tap (bars) or a press and drag (line) reads a period's figure, as web's tooltip does.

import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SegmentedButtons, Text } from 'react-native-paper';
import type { BatchSummary } from '../../../../api/modules/bioProduction/types';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { BioBarChart, BioLineChart } from '../../dashboard/bioCharts';

const t = dictionary.bioProduction.batches.summary.feedTrend;

type Grouping = 'day' | 'week' | 'month';

const GROUPINGS: Grouping[] = ['day', 'week', 'month'];

const compact = (value: number) =>
  value >= 1000000
    ? `${(value / 1000000).toLocaleString(undefined, { maximumFractionDigits: 1 })}M`
    : value >= 1000
      ? `${(value / 1000).toLocaleString(undefined, { maximumFractionDigits: 0 })}k`
      : String(value);

const two = (value: number) =>
  Number(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** The start of the day, week (Monday) or month that a date falls in. */
const periodOf = (date: string, by: Grouping) =>
  (by === 'month'
    ? dayjs(date).startOf('month')
    : by === 'week'
      ? dayjs(date).subtract((dayjs(date).day() + 6) % 7, 'day')
      : dayjs(date)
  ).format('YYYY-MM-DD');

type Period = { period: string; kg: number; cost: number };

const periodsOf = (
  trend: BatchSummary['feed_trend'],
  firstDay: string,
  lastDay: string,
  by: Grouping
): Period[] => {
  const given = new Map((trend?.days ?? []).map((row) => [row.date, row]));
  const periods = new Map<string, Period>();

  for (let date = dayjs(firstDay); !date.isAfter(dayjs(lastDay)); date = date.add(1, 'day')) {
    const key = date.format('YYYY-MM-DD');
    const period = periodOf(key, by);
    const row = periods.get(period) ?? { period, kg: 0, cost: 0 };
    row.kg += given.get(key)?.kg ?? 0;
    row.cost += given.get(key)?.cost ?? 0;
    periods.set(period, row);
  }
  // Feed dated outside the batch's own dates is kept rather than dropped.
  given.forEach((row, key) => {
    if (key < firstDay || key > lastDay) {
      const period = periodOf(key, by);
      const entry = periods.get(period) ?? { period, kg: 0, cost: 0 };
      entry.kg += row.kg;
      entry.cost += row.cost;
      periods.set(period, entry);
    }
  });

  return Array.from(periods.values())
    .sort((a, b) => a.period.localeCompare(b.period))
    .map((row) => ({
      ...row,
      kg: Math.round(row.kg * 1000) / 1000,
      cost: Math.round(row.cost * 100) / 100,
    }));
};

type Props = {
  trend: BatchSummary['feed_trend'];
  start: string;
  end?: string | null;
  showCost: boolean;
};

export default function FeedTrend({ trend, start, end, showCost }: Props) {
  const { palette } = useAppTheme();
  const [chosen, setChosen] = useState<Grouping | null>(null);

  if (!trend?.days.length) {
    return <Text style={[styles.message, { color: palette.textSecondary }]}>{t.none}</Text>;
  }

  const lastDay = dayjs(end ?? undefined).format('YYYY-MM-DD');
  const firstDay = dayjs(start).format('YYYY-MM-DD');
  const span = dayjs(lastDay).diff(dayjs(firstDay), 'day') + 1;
  const by: Grouping = chosen ?? (span > 180 ? 'month' : span > 45 ? 'week' : 'day');
  const data = periodsOf(trend, firstDay, lastDay, by);

  const label = (period: string) =>
    by === 'month' ? dayjs(period).format('MMM YYYY') : dayjs(period).format('D MMM');
  const title = (index: number) => {
    const period = data[index]?.period ?? '';
    return by === 'week'
      ? format(t.weekOf, { date: dayjs(period).format('D MMM YYYY') })
      : by === 'day'
        ? dayjs(period).format('ddd, D MMM YYYY')
        : label(period);
  };
  const labels = data.map((row) => label(row.period));

  return (
    <View style={styles.root}>
      <SegmentedButtons
        density="small"
        value={by}
        onValueChange={(value) => setChosen(value as Grouping)}
        buttons={GROUPINGS.map((grouping) => ({ value: grouping, label: t[grouping] }))}
        style={styles.toggle}
      />

      {showCost ? (
        <Text style={[styles.series, { color: palette.textSecondary }]}>{t.kg}</Text>
      ) : null}
      <BioBarChart
        labels={labels}
        series={[{ key: 'kg', label: t.kg, color: palette.primary }]}
        rows={data}
        height={200}
        formatY={compact}
        title={title}
        formatValue={(value) =>
          `${Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })} kg`
        }
      />

      {showCost ? (
        <>
          <Text style={[styles.series, { color: palette.textSecondary }]}>{t.cost}</Text>
          <BioLineChart
            labels={labels}
            series={[{ key: 'cost', label: t.cost, color: palette.warning }]}
            rows={data}
            height={160}
            formatY={compact}
            title={title}
            formatValue={two}
          />
        </>
      ) : null}

      {trend.other_units.length ? (
        <Text style={[styles.note, { color: palette.warning }]}>
          {format(t.otherUnits, { units: trend.other_units.join(', ') })}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { padding: 12, gap: 8 },
  message: { padding: 16 },
  toggle: { alignSelf: 'flex-end' },
  series: { fontFamily: fonts.semiBold, fontSize: 12, marginTop: 4 },
  note: { fontSize: 12, marginTop: 4 },
});
