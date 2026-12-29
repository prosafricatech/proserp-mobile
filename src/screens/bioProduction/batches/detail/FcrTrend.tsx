// Port of live-repo bioProduction/batches/FcrTrend.tsx: feed given, weight gained and the feed
// conversion between one weighing and the next.
//
// Web draws one chart, the feed and gain bars on the left axis and the FCR line on the right. A
// phone gets the bars (with their legend), then the FCR line in its own chart under them, named
// as web's legend names it.

import dayjs from 'dayjs';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { BatchSummary } from '../../../../api/modules/bioProduction/types';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { BioBarChart, BioLineChart } from '../../dashboard/bioCharts';

const t = dictionary.bioProduction.batches.summary.fcrTrend;

const kg = (value: number) =>
  `${Number(value).toLocaleString(undefined, { maximumFractionDigits: 1 })} kg`;

export default function FcrTrend({ trend }: { trend: BatchSummary['fcr_trend'] }) {
  const { palette } = useAppTheme();

  if ((trend ?? []).filter((point) => point.fcr != null).length < 2) {
    return <Text style={[styles.message, { color: palette.textSecondary }]}>{t.none}</Text>;
  }

  // Between one weighing and the next: feed given, weight gained, and the ratio of the two. The
  // first interval starts from nothing.
  const intervals = trend.map((point, index, all) => {
    const before = index > 0 ? all[index - 1] : { feed_kg: 0, gain_kg: 0 };
    const feed = Number(point.feed_kg ?? 0) - Number(before.feed_kg ?? 0);
    const gain = Number(point.gain_kg ?? 0) - Number(before.gain_kg ?? 0);

    return {
      date: point.date,
      feed: Math.round(feed * 1000) / 1000,
      gain: Math.round(gain * 1000) / 1000,
      fcr: gain > 0.001 && feed > 0 ? Math.round((feed / gain) * 100) / 100 : null,
    };
  });

  const labels = intervals.map((row) => dayjs(row.date).format('D MMM'));
  const title = (index: number) => dayjs(intervals[index]?.date).format('ddd, D MMM YYYY');

  return (
    <View style={styles.root}>
      <BioBarChart
        labels={labels}
        series={[
          { key: 'feed', label: t.interval.feed, color: palette.primary },
          { key: 'gain', label: t.interval.gain, color: palette.info },
        ]}
        rows={intervals}
        height={200}
        formatY={(value) => value.toLocaleString(undefined, { maximumFractionDigits: 1 })}
        title={title}
        formatValue={kg}
      />

      <Text style={[styles.series, { color: palette.textSecondary }]}>{t.interval.fcr}</Text>
      <BioLineChart
        labels={labels}
        series={[{ key: 'fcr', label: t.interval.fcr, color: palette.success }]}
        rows={intervals}
        height={160}
        formatY={(value) => value.toLocaleString(undefined, { maximumFractionDigits: 2 })}
        title={title}
        formatValue={(value) => Number(value).toFixed(2)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { padding: 12, gap: 8 },
  message: { padding: 16 },
  series: { fontFamily: fonts.semiBold, fontSize: 12, marginTop: 8 },
});
