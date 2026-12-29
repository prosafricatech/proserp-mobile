// Port of live-repo bioProduction/dashboard/BioDashboard.tsx (the title and DashboardContent):
// date and farm filters, KPI cards, alerts (conditions, mortality, feeding, stages, activities)
// with links to BioBatchDetail, UnitEnvironment and RoundView, trend cards (TrendCard) and the
// feed projection. The page gate is BioDashboard.tsx.
//
// The dashboard (bioKeys.dashboard.data) refreshes every 5 minutes, keeps its figures on screen
// while it reloads, and tries again only after a server fault. It is online only; the farm list
// is the saved one (useBioActiveFarms), so offline the page says the figures need a connection.

import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import dayjs, { type Dayjs } from 'dayjs';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, IconButton, ProgressBar, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { bioDashboardApi } from '../../../api/modules/bioProduction/dashboard/services';
import type { BioDashboardParams, BioFarm } from '../../../api/modules/bioProduction/types';
import { useAuth } from '../../../auth/AuthProvider';
import { ErrorState } from '../../../components/common/ScreenState';
import { dictionary, format } from '../../../i18n';
import type { DrawerParamList } from '../../../navigation/AppDrawer';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { Card } from '../../dashboard/ui';
import UnitEnvironment from '../productionUnits/UnitEnvironment';
import RoundView from '../rounds/RoundView';
import { bioKeys } from '../bioQueries';
import FeedProjection from '../shared/FeedProjection';
import { isUnavailableOffline, useBioActiveFarms } from '../shared/bioReferenceQueries';
import { stamp } from '../shared/dateTime';
import { useBioAccess } from '../shared/useBioAccess';
import { useBioMoney } from '../shared/useBioMoney';
import DashboardAlerts from './DashboardAlerts';
import DashboardFilters, { presetRange } from './DashboardFilters';
import { KpiCard, Overline, Panel, type KpiChange } from './dashboardParts';
import TrendCard from './TrendCard';

const bio = dictionary.bioProduction;
const t = bio.dashboard;

const NO_FARMS: BioFarm[] = [];
const FIVE_MINUTES = 5 * 60 * 1000;
// Web theme.palette.success.dark (the same in light and dark mode): the FCR line.
const SUCCESS_DARK = '#00A073';
// The dashboard's horizons for the farms' feed projection.
const FARM_HORIZONS = [30, 90, 180, 270, 365];

/** Web num(): thousands separators, at most `digits` decimals. */
const num = (value: number, digits = 0) =>
  value.toLocaleString(undefined, { maximumFractionDigits: digits });

// A refusal (no access, a bad range) is shown, not retried; only a server fault is tried again.
const retryServerErrors = (failureCount: number, error: unknown) =>
  ((error as { response?: { status?: number } } | null)?.response?.status ?? 500) >= 500 &&
  failureCount < 2;

export default function BioDashboardContent() {
  const { palette } = useAppTheme();
  const navigation = useNavigation<NavigationProp<DrawerParamList>>();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const access = useBioAccess();
  const farmAccess = access.master('farms');
  const { finance } = access;
  const money = useBioMoney();

  const [unit, setUnit] = useState<{ id: number; name: string } | null>(null);
  const [recordId, setRecordId] = useState<number | null>(null);
  const [range, setRange] = useState<{ from: Dayjs; to: Dayjs }>(() => ({
    from: presetRange('last30').from,
    to: dayjs(),
  }));
  const [farmIds, setFarmIds] = useState<number[]>([]);

  // ---- Farms (saved on the device) ----
  const farmsQuery = useBioActiveFarms();
  const farms = farmsQuery.data ?? NO_FARMS;
  const farmsLoaded = farmsQuery.isSuccess;

  // Empty means every farm the user may see; the server applies that limit.
  const params = useMemo<BioDashboardParams>(
    () => ({
      farm_ids: farmIds.join(','),
      from: range.from.format('YYYY-MM-DD HH:mm:ss'),
      to: range.to.format('YYYY-MM-DD HH:mm:ss'),
    }),
    [farmIds, range]
  );

  // ---- The dashboard ----
  // Without a farm the server has nothing to show, so it is not asked.
  const dashboardQuery = useQuery({
    queryKey: bioKeys.dashboard.data(organizationId, params),
    queryFn: () => bioDashboardApi.get(params),
    enabled: organizationId != null && farmsLoaded && farms.length > 0,
    retry: retryServerErrors,
    placeholderData: keepPreviousData,
    refetchInterval: FIVE_MINUTES,
  });
  const { data, isLoading, isError, error, isFetching, refetch } = dashboardQuery;

  const page = (children: React.ReactNode) => (
    <ScrollView
      style={{ backgroundColor: palette.background }}
      contentContainerStyle={styles.content}
    >
      <Text
        variant="headlineSmall"
        accessibilityRole="header"
        style={[styles.title, { color: palette.textPrimary }]}
      >
        {t.title}
      </Text>
      {children}
    </ScrollView>
  );

  const filters = (
    <DashboardFilters
      from={range.from}
      to={range.to}
      farmIds={farmIds}
      farms={farms}
      loadingFarms={farmsQuery.isFetching}
      onRange={setRange}
      onFarms={setFarmIds}
    />
  );

  // ---- No farm, or the farms could not be read ----
  if (farmsLoaded && farms.length === 0) {
    return page(
      <Card>
        <View style={styles.empty}>
          <Text variant="titleMedium" style={[styles.center, { color: palette.textPrimary }]}>
            {t.empty.title}
          </Text>
          <Text style={[styles.center, { color: palette.textSecondary }]}>
            {farmAccess.create ? t.empty.text : t.empty.askAdmin}
          </Text>
          {farmAccess.create ? (
            <Button mode="contained" onPress={() => navigation.navigate('BioFarms')}>
              {t.empty.action}
            </Button>
          ) : null}
        </View>
      </Card>
    );
  }
  if (isUnavailableOffline(farmsQuery)) {
    return page(<Notice text={dictionary.offline.notAvailableOffline} />);
  }
  if (farmsQuery.isError && !farmsQuery.data) {
    return page(
      <View style={styles.state}>
        <ErrorState error={farmsQuery.error} onRetry={() => farmsQuery.refetch()} />
      </View>
    );
  }

  // ---- The dashboard could not be loaded, or is loading ----
  if (isUnavailableOffline(dashboardQuery)) {
    return page(
      <>
        {filters}
        <Notice text={dictionary.offline.notAvailableOffline} />
      </>
    );
  }
  if (isError && !data) {
    return page(
      <>
        {filters}
        <Card>
          <View style={styles.empty}>
            <Text variant="titleMedium" style={[styles.center, { color: palette.textPrimary }]}>
              {t.error.title}
            </Text>
            <Text style={[styles.center, { color: palette.textSecondary }]}>
              {getErrorMessage(error)}
            </Text>
            <Button mode="outlined" onPress={() => refetch()}>
              {t.error.retry}
            </Button>
          </View>
        </Card>
      </>
    );
  }
  if (isLoading || !data) {
    return page(
      <>
        {filters}
        <ProgressBar indeterminate color={palette.primary} />
      </>
    );
  }

  // ---- The figures ----
  const { summary, alerts, occupancy, activity } = data;
  const several = data.farms.length > 1;
  const withFarm = (title: string, farm?: string | null) =>
    several && farm ? `${farm} · ${title}` : title;
  const everything = [
    ...alerts.conditions,
    ...alerts.mortality,
    ...alerts.feeding,
    ...alerts.stages,
    ...(alerts.activities ?? []),
  ];
  const critical = everything.filter((alert) => alert.severity === 'critical').length;
  const watch = everything.filter((alert) => alert.severity === 'watch').length;

  // The stretch of the same length just before the chosen one, which every "vs previous period"
  // figure is measured against.
  const rangeFrom = dayjs(data.range.from);
  const previousFrom = rangeFrom.subtract(dayjs(data.range.to).diff(rangeFrom), 'millisecond');
  const comparison = format(t.kpis.comparedWith, {
    from: previousFrom.format('D MMM YYYY'),
    to: rangeFrom.subtract(1, 'second').format('D MMM YYYY'),
  });
  const change = (now: number, before: number, show: (value: number) => string): KpiChange => ({
    delta: now - before,
    goodWhenDown: true,
    text: format(t.kpis.vsPrevious, { change: show(Math.abs(now - before)) }),
  });

  const batchLink = (id: number) =>
    access.batches.read ? (
      <Button compact onPress={() => navigation.navigate('BioBatchDetail', { id })}>
        {t.alerts.open}
      </Button>
    ) : null;

  const unitTypes = bio.productionUnits.types as Record<string, string>;
  const recordTitles = bio.rounds.titles as Record<string, string>;

  return page(
    <>
      {filters}

      <View style={styles.status}>
        <View style={styles.chips}>
          {critical > 0 ? (
            <Chip
              compact
              style={{ backgroundColor: palette.error }}
              textStyle={{ color: palette.primaryContrast }}
            >
              {format(t.alerts.critical, { count: critical })}
            </Chip>
          ) : null}
          {watch > 0 ? (
            <Chip
              compact
              mode="outlined"
              style={{ borderColor: palette.warning }}
              textStyle={{ color: palette.warning }}
            >
              {format(t.alerts.watch, { count: watch })}
            </Chip>
          ) : null}
          {critical + watch === 0 ? (
            <Chip
              compact
              mode="outlined"
              style={{ borderColor: palette.success }}
              textStyle={{ color: palette.success }}
            >
              {t.alerts.none}
            </Chip>
          ) : null}
        </View>
        <View style={styles.updated}>
          <Text style={[styles.caption, { color: palette.textSecondary }]}>
            {format(t.updated, { time: dayjs(data.generated_at).format('HH:mm') })}
          </Text>
          <IconButton
            icon="refresh"
            size={20}
            style={styles.refresh}
            disabled={isFetching}
            onPress={() => refetch()}
            accessibilityLabel={t.refresh}
          />
        </View>
      </View>
      {isFetching ? <ProgressBar indeterminate color={palette.primary} /> : null}

      <Overline>{t.sections.now}</Overline>
      <View style={styles.grid}>
        <View style={styles.cell}>
          <KpiCard
            label={t.kpis.openBatches}
            value={num(summary.open_batches)}
            hint={format(t.kpis.alive, { count: num(summary.animals_alive) })}
          />
        </View>
        <View style={styles.cell}>
          <KpiCard
            label={t.kpis.unitsInUse}
            value={`${summary.units_in_use} / ${summary.units_total}`}
            progress={summary.units_total ? (summary.units_in_use / summary.units_total) * 100 : 0}
          />
        </View>
        <View style={styles.cell}>
          <KpiCard
            label={t.kpis.biomass}
            info={t.kpis.biomassInfo}
            value={
              summary.biomass.unknown === summary.open_batches && summary.open_batches > 0
                ? '—'
                : `${num(summary.biomass.kg)} kg`
            }
            hint={format(t.kpis.biomassHint, {
              weighed: summary.biomass.weighed,
              total: summary.open_batches,
            })}
          />
        </View>
        {finance ? (
          <View style={styles.cell}>
            <KpiCard label={t.kpis.wip} value={money(summary.wip_balance)} />
          </View>
        ) : null}
      </View>

      <Overline>{t.sections.period}</Overline>
      <View style={styles.grid}>
        <View style={styles.cell}>
          <KpiCard
            label={t.kpis.mortality}
            comparison={comparison}
            value={num(summary.mortality.current)}
            change={change(summary.mortality.current, summary.mortality.previous, (value) =>
              num(value)
            )}
          />
        </View>
        {finance ? (
          <View style={styles.cell}>
            <KpiCard
              label={t.kpis.feed}
              comparison={comparison}
              value={money(summary.feed_cost.current)}
              change={change(summary.feed_cost.current, summary.feed_cost.previous, money)}
            />
          </View>
        ) : null}
        <View style={styles.cell}>
          <KpiCard
            label={t.kpis.fcr}
            comparison={comparison}
            value={summary.fcr.current.value == null ? '—' : num(summary.fcr.current.value, 2)}
            change={
              summary.fcr.current.value != null && summary.fcr.previous != null
                ? change(summary.fcr.current.value, summary.fcr.previous, (value) => num(value, 2))
                : undefined
            }
            hint={
              summary.fcr.current.value == null
                ? t.kpis.fcrNone
                : format(t.kpis.fcrHint, {
                    feed: num(summary.fcr.current.feed_kg, 0),
                    gain: num(summary.fcr.current.gain_kg, 0),
                    batches: summary.fcr.current.batches,
                  })
            }
          />
        </View>
        <View style={styles.cell}>
          <KpiCard
            label={t.kpis.harvest}
            value={num(summary.harvest.animals)}
            hint={
              summary.harvest.animals
                ? `${num(summary.harvest.quantity, 1)}${
                    finance ? ` · ${money(summary.harvest.cost)}` : ''
                  }`
                : t.kpis.none
            }
          />
        </View>
        <View style={styles.cell}>
          <KpiCard
            label={t.kpis.produce}
            value={
              summary.produce.length
                ? summary.produce.map((row) => num(row.quantity, 1)).join(' / ')
                : '0'
            }
            hint={
              summary.produce.length
                ? summary.produce.map((row) => row.product).join(' / ')
                : t.kpis.none
            }
          />
        </View>
      </View>

      <DashboardAlerts
        alerts={alerts}
        withFarm={withFarm}
        batchLink={batchLink}
        onConditions={setUnit}
      />

      <Panel title={t.occupancy.title}>
        {occupancy.map((row) => (
          <View key={row.type} style={styles.occupancy}>
            <View style={styles.line}>
              <Text style={{ color: palette.textPrimary }}>{unitTypes[row.type] ?? row.type}</Text>
              <Text style={{ color: palette.textSecondary }}>
                {format(t.occupancy.ofTotal, { used: row.in_use, total: row.total })}
              </Text>
            </View>
            <ProgressBar
              progress={row.total ? Math.min(1, row.in_use / row.total) : 0}
              color={palette.primary}
              style={styles.bar}
            />
          </View>
        ))}
      </Panel>

      <Panel title={t.activity.title}>
        {activity.length === 0 ? (
          <Text style={{ color: palette.textSecondary }}>{t.activity.none}</Text>
        ) : null}
        {activity.map((record) => (
          <RecentRecord
            key={record.id}
            title={`${withFarm(`${record.recordNo}`, record.farm)} · ${
              recordTitles[record.kind] ?? record.kind
            }`}
            detail={`${stamp(record.record_date)}${
              record.creator ? ` · ${format(t.activity.by, { name: record.creator })}` : ''
            }`}
            lines={format(t.activity.lines, { count: record.lines_count })}
            onPress={access.records.read ? () => setRecordId(record.id) : undefined}
          />
        ))}
      </Panel>

      <TrendCard
        metric="deaths"
        kind="area"
        title={t.trends.deaths}
        params={params}
        series={[{ key: 'deaths', label: t.trends.deaths, color: palette.error }]}
      />
      {finance ? (
        <TrendCard
          metric="feed"
          kind="area"
          title={t.trends.feed}
          params={params}
          money
          series={[{ key: 'feed_cost', label: t.trends.feed, color: palette.primary }]}
        />
      ) : null}
      <TrendCard
        metric="readings"
        title={t.trends.readings}
        params={params}
        stacked
        series={[
          { key: 'watch_readings', label: t.trends.watch, color: palette.warning },
          { key: 'critical_readings', label: t.trends.critical, color: palette.error },
        ]}
      />
      <TrendCard
        metric="output"
        title={t.trends.output}
        params={params}
        series={[
          { key: 'harvest_quantity', label: t.trends.harvestSeries, color: palette.success },
          { key: 'produce_quantity', label: t.trends.produceSeries, color: palette.info },
        ]}
      />
      <Card title={bio.feedProjection.title}>
        <FeedProjection
          horizons={FARM_HORIZONS}
          scope={`farms-${JSON.stringify(params.farm_ids ?? '')}`}
          load={(days) => bioDashboardApi.feedProjection({ farm_ids: params.farm_ids, days })}
          showCost={!!finance}
        />
      </Card>
      <TrendCard
        metric="fcr"
        kind="line"
        title={t.trends.fcr}
        params={params}
        series={[{ key: 'fcr', label: t.trends.fcr, color: SUCCESS_DARK }]}
      />

      {unit ? <UnitEnvironment unit={unit} open onClose={() => setUnit(null)} /> : null}
      {recordId != null ? (
        <RoundView recordId={recordId} onClose={() => setRecordId(null)} />
      ) : null}
    </>
  );
}

/** A centred message in a card (offline). */
function Notice({ text }: { text: string }) {
  const { palette } = useAppTheme();

  return (
    <Card>
      <Text style={[styles.center, { color: palette.textSecondary }]}>{text}</Text>
    </Card>
  );
}

/** One saved daily record; it opens read-only for someone who may read daily records. */
function RecentRecord({
  title,
  detail,
  lines,
  onPress,
}: {
  title: string;
  detail: string;
  lines: string;
  onPress?: () => void;
}) {
  const { palette } = useAppTheme();
  const content = (
    <>
      <View style={styles.recordText}>
        <Text style={[styles.recordTitle, { color: palette.textPrimary }]}>{title}</Text>
        <Text style={[styles.caption, { color: palette.textSecondary }]}>{detail}</Text>
      </View>
      <Chip compact mode="outlined" style={styles.linesChip}>
        {lines}
      </Chip>
    </>
  );

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${title}, ${detail}, ${lines}`}
      style={({ pressed }) => [
        styles.record,
        { backgroundColor: pressed ? `${palette.primary}14` : 'transparent' },
      ]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 8, paddingBottom: 32 },
  title: { fontFamily: fonts.semiBold, marginBottom: 4 },
  state: { minHeight: 240 },
  empty: { alignItems: 'center', gap: 12, paddingVertical: 24 },
  center: { textAlign: 'center' },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, flexShrink: 1 },
  updated: { flexDirection: 'row', alignItems: 'center' },
  refresh: { margin: 0, width: 44, height: 44 },
  caption: { fontSize: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 4 },
  cell: { flexBasis: '45%', flexGrow: 1 },
  occupancy: { marginBottom: 10, gap: 4 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  bar: { height: 6, borderRadius: 3 },
  record: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    minHeight: 44,
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: 6,
  },
  recordText: { flex: 1, minWidth: 0 },
  recordTitle: { fontFamily: fonts.semiBold, fontSize: 14 },
  linesChip: { flexShrink: 0 },
});
