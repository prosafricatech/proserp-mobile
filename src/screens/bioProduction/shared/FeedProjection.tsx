// Port of live-repo bioProduction/FeedProjection.tsx: the feed that open batches still need over
// the coming days, by feed product and week, from the stages' feeding plans
// (bioKeys.feedProjection(org, scope, days)). `scope` and `load` say whether it is one batch
// (BatchSummary: `batch-{id}`, horizons 30, 60, 90 and 'cycle') or farms (the dashboard:
// `farms-{ids}`, horizons 30, 90, 180, 270, 365). Cost columns only with `showCost`.
//
// Web shows a table on a wide screen and a list below the sm breakpoint; a phone gets the list.
// Online only: offline with nothing loaded yet, it says so instead of waiting.

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, SegmentedButtons, Text } from 'react-native-paper';
import type { FeedHorizon, FeedProjectionData } from '../../../api/modules/bioProduction/types';
import { useAuth } from '../../../auth/AuthProvider';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import InlineAlert from '../../../components/common/InlineAlert';
import { SelectMenu } from '../../dashboard/ui';
import { bioKeys } from '../bioQueries';
import { BioBarChart, ChartSkeleton } from '../dashboard/bioCharts';
import { animalText } from './animalText';
import { isUnavailableOffline } from './bioReferenceQueries';
import { useBioMoney } from './useBioMoney';
import { fromGrams, normalizeUnit } from './weightUnit';

const t = dictionary.bioProduction.feedProjection;

export type FeedProjectionProps = {
  scope: string;
  load: (days: FeedHorizon) => Promise<FeedProjectionData>;
  weightUnit?: string | null;
  showCost: boolean;
  animalsLabel?: string | null;
  horizons?: FeedHorizon[];
};

type Feed = FeedProjectionData['feeds'][number];

/** Web num(): thousands separators and at most `digits` decimals. */
const num = (value: number, digits = 1) =>
  Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });

const dayMonth = (value: string) => dayjs(value).format('D MMM');

// A refusal (no access, a bad scope) is shown at once; only a server fault is tried again.
const retryServerErrors = (failureCount: number, error: unknown) =>
  ((error as { response?: { status?: number } } | null)?.response?.status ?? 500) >= 500 &&
  failureCount < 2;

export default function FeedProjection({
  scope,
  load,
  weightUnit,
  showCost,
  animalsLabel,
  horizons = [30, 60, 90],
}: FeedProjectionProps) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const money = useBioMoney();
  const [days, setDays] = useState<FeedHorizon>(horizons[0] ?? 30);
  const [view, setView] = useState<'kg' | 'amount'>('kg');

  const query = useQuery({
    queryKey: bioKeys.feedProjection(organizationId, scope, days),
    queryFn: () => load(days),
    enabled: organizationId != null,
    retry: retryServerErrors,
    placeholderData: keepPreviousData,
  });
  const { data, isLoading, isError } = query;

  const message = (text: string) => (
    <Text style={[styles.message, { color: palette.textSecondary }]}>{text}</Text>
  );

  if (isUnavailableOffline(query)) return message(dictionary.offline.notAvailableOffline);
  if ((isError && !data) || (data && !Array.isArray(data.weeks))) return message(t.loadFailed);
  if (isLoading || !data) {
    return (
      <View style={styles.root}>
        <ChartSkeleton height={250} />
      </View>
    );
  }

  const horizonLabel = (horizon: FeedHorizon) =>
    horizon === 'cycle'
      ? t.wholeCycle
      : horizon >= 180
        ? format(t.nextMonths, { months: Math.round(horizon / 30.4) })
        : format(t.nextDays, { days: horizon });

  const feedPalette = [
    palette.primary,
    palette.info,
    palette.warning,
    palette.success,
    palette.secondary,
    palette.error,
  ];
  const nameOf = (feed: { key: string; name: string | null }) =>
    feed.key === 'unassigned' || !feed.name ? t.unassigned : feed.name;
  const unit = normalizeUnit(weightUnit);
  const rates = Object.fromEntries(data.feeds.map((feed) => [feed.key, feed.rate_per_kg]));
  const canAmount = showCost && data.feeds.some((feed) => feed.rate_per_kg != null);
  const amount = canAmount && view === 'amount';
  const unpriced = data.feeds.filter((feed) => feed.rate_per_kg == null).map(nameOf);
  const rows = data.weeks.map((week) =>
    amount
      ? Object.fromEntries(
          Object.entries(week.feeds).map(([key, kg]) => [key, kg * (rates[key] ?? 0)])
        )
      : week.feeds
  );
  const overdue = data.batches.filter((batch) => batch.overdue).length;
  const noWeight = data.skipped.filter((entry) => entry.reason === 'no_weight').length;
  const noPlan = data.skipped.filter((entry) => entry.reason === 'no_plan').length;
  const noTable = data.skipped.filter((entry) => entry.reason === 'no_table').length;
  const onTemplate = data.batches.filter((batch) => batch.growth === 'template').length;
  const stocked = data.feeds.some((feed) => feed.on_hand_kg != null);
  const running = data.feeds.filter((feed) => feed.runs_out);
  const toBuy = (feed: Feed) =>
    feed.on_hand_kg == null
      ? '—'
      : feed.units_short != null && feed.unit
        ? `${num(feed.units_short)} ${feed.unit}`
        : `${num(feed.short_kg ?? 0)} kg`;
  const fcrOdd = data.fcr != null && (data.fcr < 0.8 || data.fcr > 2.5);
  const single = data.batches.length === 1 && scope.startsWith('batch');
  const range = (from: number, to: number | null) =>
    `${num(fromGrams(from, unit), 2)} → ${num(fromGrams(to ?? from, unit), 2)}`;

  const figure = (label: string, value: string, color?: string) => (
    <View key={label} style={styles.figure}>
      <Text style={[styles.caption, { color: palette.textSecondary }]}>{label}</Text>
      <Text style={[styles.figureValue, { color: color ?? palette.textPrimary }]}>{value}</Text>
    </View>
  );

  const alert = (severity: 'info' | 'warning', text: string) => (
    <View key={text} style={styles.alert}>
      <InlineAlert severity={severity}>{text}</InlineAlert>
    </View>
  );

  return (
    <View style={styles.root}>
      <Text style={[styles.period, { color: palette.textSecondary }]}>
        {format(t.period, {
          from: dayjs(data.from).format('D MMM YYYY'),
          to: dayjs(data.to).format('D MMM YYYY'),
        })}
        {data.batch_count != null ? ` · ${format(t.batches, { count: data.batches.length })}` : ''}
      </Text>

      <View style={styles.controls}>
        {canAmount ? (
          <SegmentedButtons
            style={styles.toggle}
            density="small"
            value={view}
            onValueChange={(next) => setView(next as 'kg' | 'amount')}
            buttons={[
              { value: 'kg', label: t.viewQuantity },
              { value: 'amount', label: t.viewAmount },
            ]}
          />
        ) : null}
        <SelectMenu<FeedHorizon>
          label=""
          value={days}
          width={160}
          onChange={setDays}
          options={horizons.map((horizon) => [horizon, horizonLabel(horizon)])}
        />
      </View>

      {data.total_kg === 0 ? (
        alert('info', t.nothing)
      ) : (
        <>
          <View style={styles.figures}>
            {figure(t.totalFeed, `${num(data.total_kg)} kg`)}
            {data.fcr != null ? figure(t.expectedFcr, num(data.fcr, 2)) : null}
            {showCost && data.total_cost != null
              ? figure(t.estimatedCost, money(data.total_cost))
              : null}
            {showCost && stocked && data.buy_cost != null
              ? figure(
                  t.buyValue,
                  money(data.buy_cost),
                  data.buy_cost > 0 ? palette.error : undefined
                )
              : null}
          </View>

          <BioBarChart
            stacked
            height={210}
            labels={data.weeks.map((week) => dayMonth(week.week))}
            series={data.feeds.map((feed, index) => ({
              key: feed.key,
              label: nameOf(feed),
              color: feedPalette[index % feedPalette.length],
            }))}
            rows={rows}
            formatY={(value) => (amount ? num(value, 0) : String(value))}
            title={(index) =>
              format(t.weekOf, {
                date: dayjs(data.weeks[index]?.week).format('D MMM YYYY'),
              })
            }
            formatValue={(value) => (amount ? money(value) : `${num(value)} kg`)}
          />

          <View style={styles.list}>
            {data.feeds.map((feed, index) => (
              <View key={feed.key}>
                {index > 0 ? <Divider /> : null}
                <View style={styles.item}>
                  <View style={styles.line}>
                    <Text style={[styles.strong, styles.grow, { color: palette.textPrimary }]}>
                      {nameOf(feed)}
                    </Text>
                    <Text style={[styles.strong, { color: palette.textPrimary }]}>
                      {`${num(feed.kg)} kg`}
                    </Text>
                  </View>
                  {stocked && feed.on_hand_kg != null ? (
                    <View style={styles.line}>
                      <Text style={[styles.caption, styles.grow, { color: palette.textSecondary }]}>
                        {`${t.inStock}: ${num(feed.on_hand_kg)} · ${
                          feed.runs_out ? `${t.runsOut} ${dayMonth(feed.runs_out)}` : t.lasts
                        }`}
                      </Text>
                      <Text
                        style={[
                          styles.caption,
                          { color: feed.runs_out ? palette.error : palette.textSecondary },
                        ]}
                      >
                        {`${t.toBuy}: ${toBuy(feed)}${
                          showCost && feed.buy_cost ? ` · ${money(feed.buy_cost)}` : ''
                        }`}
                      </Text>
                    </View>
                  ) : null}
                  {showCost ? (
                    <View style={styles.line}>
                      <Text style={[styles.caption, styles.grow, { color: palette.textSecondary }]}>
                        {`${t.ratePerKg}: ${
                          feed.rate_per_kg != null ? money(feed.rate_per_kg) : '—'
                        }`}
                      </Text>
                      <Text style={[styles.caption, { color: palette.textSecondary }]}>
                        {`${t.cost}: ${money(feed.cost)}`}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
            ))}
          </View>

          {single ? (
            <View style={styles.list}>
              {data.batches[0].stages.map((stage, index) => (
                <View key={`${stage.stage}-${index}`}>
                  {index > 0 ? <Divider /> : null}
                  <View style={styles.item}>
                    <View style={styles.line}>
                      <Text style={[styles.strong, styles.grow, { color: palette.textPrimary }]}>
                        {stage.stage}
                      </Text>
                      <Text style={[styles.strong, { color: palette.textPrimary }]}>
                        {`${num(stage.kg)} kg`}
                      </Text>
                    </View>
                    <Text style={[styles.caption, { color: palette.textSecondary }]}>
                      {`${stage.days} ${t.days.toLowerCase()} · ${
                        stage.rate_pct == null ? '—' : `${num(stage.rate_pct, 2)}%`
                      }${
                        stage.weight_from_g != null
                          ? ` · ${range(stage.weight_from_g, stage.weight_to_g)} ${unit}`
                          : ''
                      }`}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}
        </>
      )}

      {amount && unpriced.length > 0
        ? alert('info', format(t.noRateAmount, { feeds: unpriced.join(', ') }))
        : null}
      {running.length > 0
        ? alert(
            'warning',
            format(t.runsOutWarning, {
              feeds: running
                .map((feed) => `${nameOf(feed)} (${dayMonth(feed.runs_out ?? '')})`)
                .join(', '),
            })
          )
        : null}
      {fcrOdd ? alert('warning', format(t.fcrCheck, { fcr: num(data.fcr as number, 2) })) : null}
      {data.batches.length > 0 && onTemplate > 0
        ? alert(
            'info',
            single ? t.growthTemplate : format(t.growthTemplateMany, { count: onTemplate })
          )
        : null}
      {overdue > 0 ? alert('info', format(t.overdue, { count: overdue })) : null}
      {noWeight > 0 || noPlan > 0 || noTable > 0
        ? alert('warning', format(t.skipped, { noWeight, noPlan, noTable }))
        : null}

      <Text style={[styles.note, { color: palette.textSecondary }]}>
        {`${t.note}${canAmount ? ` ${t.amountNote}` : ''}${
          data.cycle ? ` ${t.cycleNote}` : ''
        } ${animalText(t.rateHint, animalsLabel ?? t.animals)}`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingVertical: 8 },
  message: { padding: 16 },
  period: { fontSize: 13, marginBottom: 8 },
  controls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  toggle: { flexGrow: 1, minWidth: 180 },
  figures: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 24, rowGap: 8, marginBottom: 12 },
  figure: { minWidth: 96 },
  figureValue: { fontFamily: fonts.bold, fontSize: 20 },
  list: { marginTop: 12 },
  item: { paddingVertical: 8, gap: 2 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  grow: { flexShrink: 1 },
  strong: { fontFamily: fonts.semiBold, fontSize: 14 },
  caption: { fontSize: 12 },
  alert: { marginTop: 8 },
  note: { fontSize: 12, marginTop: 8 },
});
