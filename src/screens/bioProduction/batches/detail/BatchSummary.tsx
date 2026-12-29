// Port of live-repo bioProduction/batches/BatchSummary.tsx: the whole batch on one page: where
// its cost went (money users only), what went into it, and what came out, with the feed and
// FCR trends, the feed projection while the batch is open and the conditions it lived in.

import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, ProgressBar, Text } from 'react-native-paper';
import { batchesApi } from '../../../../api/modules/bioProduction/batches/services';
import type {
  Batch,
  BatchSummary as Summary,
  FcrRow,
} from '../../../../api/modules/bioProduction/types';
import { useAuth } from '../../../../auth/AuthProvider';
import { EmptyState, ErrorState } from '../../../../components/common/ScreenState';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { bioKeys } from '../../bioQueries';
import FeedProjection from '../../shared/FeedProjection';
import InfoHint from '../../shared/InfoHint';
import { animalText } from '../../shared/animalText';
import { isUnavailableOffline } from '../../shared/bioReferenceQueries';
import { stamp } from '../../shared/dateTime';
import { useBioAccess } from '../../shared/useBioAccess';
import { useBioMoney } from '../../shared/useBioMoney';
import { fromGrams, withUnit } from '../../shared/weightUnit';
import { money } from '../batchFormat';
import FcrTrend from './FcrTrend';
import FeedTrend from './FeedTrend';
import MeasurementTrend from './MeasurementTrend';
import ResponsiveTable from './ResponsiveTable';

const bio = dictionary.bioProduction;
const text = bio.batches;
const t = text.summary;

const PROJECTION_HORIZONS = [30, 60, 90, 'cycle'] as const;

const num = (value: number | null | undefined, digits = 2) =>
  value == null ? '—' : Number(value).toLocaleString(undefined, { maximumFractionDigits: digits });
const day = (value: string | null | undefined) => stamp(value);

function Stat({
  label,
  value,
  color,
  hint,
}: {
  label: string;
  value: string;
  color?: string;
  hint?: string;
}) {
  const { palette } = useAppTheme();

  return (
    <View style={styles.statCell}>
      <View style={[styles.stat, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
        <Text style={[styles.statLabel, { color: palette.textSecondary }]}>{label}</Text>
        <Text style={[styles.statValue, { color: color ?? palette.textPrimary }]}>{value}</Text>
        {hint ? (
          <Text style={[styles.statHint, { color: palette.textSecondary }]}>{hint}</Text>
        ) : null}
      </View>
    </View>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  const { palette } = useAppTheme();

  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>{title}</Text>
        {hint ? <InfoHint text={hint} /> : null}
      </View>
      <View
        style={[
          styles.sectionBody,
          { borderColor: palette.divider, backgroundColor: palette.paper },
        ]}
      >
        {children}
      </View>
    </View>
  );
}

export default function BatchSummary({ batch }: { batch: Batch }) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const { finance } = useBioAccess();
  const cash = useBioMoney();
  const animals = batch.species_template?.count_label;
  const weightUnit = batch.species_template?.weight_unit;

  const summaryQuery = useQuery({
    queryKey: bioKeys.batches.summary(organizationId, batch.id),
    queryFn: () => batchesApi.summary(batch.id),
    enabled: organizationId != null,
  });
  const data = summaryQuery.data;

  if (isUnavailableOffline(summaryQuery)) {
    return <EmptyState message={dictionary.offline.notAvailableOffline} />;
  }
  // Web shows its progress bar until the summary arrives, even when it fails.
  if (summaryQuery.isError && !data) {
    return <ErrorState error={summaryQuery.error} onRetry={() => summaryQuery.refetch()} />;
  }
  if (!data) return <ProgressBar indeterminate color={palette.primary} />;

  const { costs, inputs, outputs } = data;
  const fcrNow = data.fcr.batch;
  const biomassKg =
    fcrNow?.last_abw_g != null && data.animals.alive > 0
      ? (data.animals.alive * Number(fcrNow.last_abw_g)) / 1000
      : null;
  const categories = data.categories ?? [];
  const byStage = data.by_stage ?? [];
  const total = costs?.total || 0;
  const share = (amount: number) => (total > 0 ? `${num((amount / total) * 100, 1)}%` : '—');
  const categoryName = (category: Summary['categories'][number]) =>
    category.group === 'input'
      ? t.inputCategory[category.key as 'feed' | 'medication' | 'other']
      : category.group === 'merge'
        ? t.mergedCategory
        : category.name;
  const empty = text.tables.empty;
  const stageTotals = byStage.reduce(
    (sum, stage) => ({
      inputs: sum.inputs + stage.inputs,
      other: sum.other + stage.other,
      total: sum.total + stage.total,
    }),
    { inputs: 0, other: 0, total: 0 }
  );
  const inputTotals = inputs.reduce((sum, row) => sum + (row.cost ?? 0), 0);

  const fcrRows: { key: string; name: string; row: FcrRow }[] = [
    ...(data.fcr.batch ? [{ key: 'batch', name: t.fcr.wholeBatch, row: data.fcr.batch }] : []),
    ...data.fcr.stages.map((stage) => ({
      key: `s-${stage.stage_id}`,
      name: stage.stage,
      row: stage,
    })),
  ];

  const outputRows = [
    ...outputs.harvests.map((row) => ({
      key: `h-${row.product}`,
      kind: t.harvests,
      product: row.product,
      animals: row.animals as number | null,
      quantity: row.quantity,
      cost: row.cost,
    })),
    ...outputs.produce.map((row) => ({
      key: `p-${row.product}`,
      kind: t.produce,
      product: row.product,
      animals: null as number | null,
      quantity: row.quantity,
      cost: row.cost,
    })),
  ];

  return (
    <View style={styles.root}>
      <View style={styles.stats}>
        <Stat label={text.labels.stage} value={batch.current_stage?.name ?? text.status.closed} />
        <Stat label={text.labels.startDate} value={day(batch.start_date)} />
        <Stat label={text.labels.endDate} value={batch.end_date ? day(batch.end_date) : '—'} />
        <Stat label={t.days} value={num(data.days, 0)} />
        {finance && costs ? (
          <>
            <Stat label={text.costs.accrued} value={cash(costs.total)} />
            <Stat
              label={text.costs.balance}
              value={cash(costs.wip_balance)}
              hint={costs.per_unit != null ? `${cash(costs.per_unit)} ${t.each}` : undefined}
            />
            <Stat
              label={t.movedToStock}
              value={cash((costs.harvested ?? 0) + (costs.collected ?? 0))}
              hint={`${t.harvests} ${cash(costs.harvested)} · ${t.produce} ${cash(costs.collected)}`}
            />
            <Stat
              label={text.costs.writtenOff}
              value={cash(costs.written_off)}
              color={costs.written_off > 0 ? palette.error : undefined}
            />
          </>
        ) : null}
        <Stat
          label={animalText(t.alive, animals)}
          value={`${num(data.animals.alive, 0)} / ${num(data.animals.initial, 0)}`}
        />
        <Stat
          label={t.died}
          value={num(data.animals.died, 0)}
          hint={
            data.animals.mortality_pct != null ? `${num(data.animals.mortality_pct)}%` : undefined
          }
        />
        <Stat label={t.harvestedAnimals} value={num(data.animals.harvested, 0)} />
        <Stat
          label={t.biomass}
          value={biomassKg == null ? '—' : `${num(biomassKg, 1)} kg`}
          hint={
            biomassKg == null
              ? t.biomassNone
              : format(t.biomassHint, { date: day(fcrNow?.last_weighed_at) })
          }
        />
        <Stat
          label={t.fcr.value}
          value={fcrNow?.fcr == null ? '—' : num(fcrNow.fcr, 2)}
          hint={
            fcrNow == null
              ? undefined
              : fcrNow.fcr != null
                ? `${num(fcrNow.feed_kg, 1)} kg ÷ ${num(fcrNow.gain_kg, 1)} kg`
                : fcrNow.reason
                  ? t.fcr.noWeights
                  : t.fcr.notEnough
          }
        />
      </View>

      {(data.activities ?? []).length > 0 ? (
        <Section title={t.activities.title} hint={t.activities.help}>
          <ResponsiveTable<Summary['activities'][number]>
            rows={data.activities}
            rowKey={(row) => row.activity_id}
            columns={[
              { label: t.activities.activity, primary: true, render: (row) => row.activity },
              { label: t.activities.unit, render: (row) => row.unit },
              {
                label: t.activities.every,
                align: 'right',
                render: (row) => format(t.activities.days, { days: String(row.frequency_days) }),
              },
              {
                label: t.activities.lastDone,
                render: (row) => (row.never ? t.activities.never : day(row.last_done)),
              },
              {
                label: t.activities.nextDue,
                align: 'right',
                headline: true,
                render: (row) => {
                  const late = row.severity
                    ? row.severity === 'critical'
                      ? palette.error
                      : palette.warning
                    : palette.success;

                  return (
                    <View style={styles.due}>
                      <Text style={[styles.dueDate, { color: palette.textPrimary }]}>
                        {day(row.due_date)}
                      </Text>
                      <Chip
                        compact
                        mode={row.severity ? 'flat' : 'outlined'}
                        style={[
                          styles.chip,
                          row.severity
                            ? { backgroundColor: late }
                            : { borderColor: late, backgroundColor: 'transparent' },
                        ]}
                        textStyle={[
                          styles.chipText,
                          { color: row.severity ? palette.primaryContrast : late },
                        ]}
                      >
                        {row.severity
                          ? format(t.activities.late, { days: String(row.over_days) })
                          : row.days_until_due <= 0
                            ? t.activities.dueToday
                            : format(t.activities.inDays, { days: String(row.days_until_due) })}
                      </Chip>
                    </View>
                  );
                },
              },
            ]}
          />
        </Section>
      ) : null}

      {finance ? (
        <>
          <Section title={t.costsByCategory}>
            <ResponsiveTable<Summary['categories'][number]>
              empty={empty}
              rows={categories}
              rowKey={(category) => `${category.group}-${category.key}`}
              columns={[
                { label: t.category, render: (category) => categoryName(category) },
                {
                  label: t.entries,
                  align: 'right',
                  render: (category) => category.entries ?? '—',
                },
                {
                  label: t.amount,
                  align: 'right',
                  headline: true,
                  render: (category) => money(category.amount),
                },
                { label: t.share, align: 'right', render: (category) => share(category.amount) },
              ]}
              footer={[t.total, null, money(total), total > 0 ? '100%' : '—']}
            />
          </Section>

          <Section title={t.costsByStage}>
            <ResponsiveTable<Summary['by_stage'][number]>
              empty={empty}
              rows={byStage}
              rowKey={(stage) => stage.stage_id}
              columns={[
                { label: t.stage, render: (stage) => stage.name },
                {
                  label: t.period,
                  render: (stage) =>
                    `${day(stage.start_date)} → ${stage.end_date ? day(stage.end_date) : '…'}`,
                },
                { label: t.inputsCol, align: 'right', render: (stage) => money(stage.inputs) },
                { label: t.otherCol, align: 'right', render: (stage) => money(stage.other) },
                {
                  label: t.total,
                  align: 'right',
                  headline: true,
                  render: (stage) => money(stage.total),
                },
              ]}
              footer={[
                t.total,
                null,
                money(stageTotals.inputs),
                money(stageTotals.other),
                money(stageTotals.total),
              ]}
            />
          </Section>
        </>
      ) : null}

      <Section title={t.feedTrend.title} hint={t.feedTrend.help}>
        <FeedTrend
          trend={data.feed_trend}
          start={batch.start_date}
          end={batch.end_date}
          showCost={!!finance}
        />
      </Section>

      {batch.status !== 'closed' && !batch.end_date ? (
        <Section title={bio.feedProjection.title} hint={bio.feedProjection.help}>
          <View style={styles.padded}>
            <FeedProjection
              horizons={[...PROJECTION_HORIZONS]}
              scope={`batch-${batch.id}`}
              load={(days) => batchesApi.feedProjection(batch.id, { days })}
              weightUnit={weightUnit}
              animalsLabel={animals}
              showCost={!!finance}
            />
          </View>
        </Section>
      ) : null}

      <Section title={t.fcr.title} hint={t.fcr.help}>
        <ResponsiveTable<{ key: string; name: string; row: FcrRow }>
          empty={empty}
          rows={fcrRows}
          rowKey={(entry) => entry.key}
          columns={[
            { label: t.stage, primary: true, render: (entry) => entry.name },
            {
              label: t.fcr.feed,
              align: 'right',
              render: (entry) => (entry.row.reason ? '—' : `${num(entry.row.feed_kg, 1)} kg`),
            },
            {
              label: t.fcr.gain,
              align: 'right',
              render: (entry) =>
                entry.row.gain_kg == null ? '—' : `${num(entry.row.gain_kg, 1)} kg`,
            },
            {
              label: t.fcr.value,
              align: 'right',
              headline: true,
              render: (entry) =>
                entry.row.fcr == null ? (
                  <Text style={[styles.muted, { color: palette.textSecondary }]}>
                    {entry.row.reason ? t.fcr.noWeights : t.fcr.notEnough}
                  </Text>
                ) : (
                  num(entry.row.fcr, 2)
                ),
            },
            {
              label: withUnit(t.fcr.lastAbw, weightUnit),
              align: 'right',
              render: (entry) =>
                entry.row.last_abw_g == null
                  ? '—'
                  : num(fromGrams(Number(entry.row.last_abw_g), weightUnit), 2),
            },
            {
              label: t.fcr.lastWeighed,
              render: (entry) => (entry.row.last_weighed_at ? day(entry.row.last_weighed_at) : '—'),
            },
          ]}
        />
        {data.fcr.batch?.other_units?.length ? (
          <Text style={[styles.note, { color: palette.warning }]}>
            {format(t.fcr.otherUnits, { units: data.fcr.batch.other_units.join(', ') })}
          </Text>
        ) : null}
      </Section>

      <Section title={t.fcrTrend.title} hint={t.fcrTrend.help}>
        <FcrTrend trend={data.fcr_trend} />
      </Section>

      <Section title={t.inputsByProduct}>
        <ResponsiveTable<Summary['inputs'][number]>
          empty={empty}
          rows={inputs}
          rowKey={(row) => `${row.type}-${row.product_id}-${row.unit}`}
          columns={[
            { label: t.product, primary: true, render: (row) => row.product },
            { label: t.type, render: (row) => text.inputTypes[row.type] },
            {
              label: t.quantity,
              align: 'right',
              render: (row) => `${num(row.quantity, 5)} ${row.unit ?? ''}`,
            },
            ...(finance
              ? [
                  {
                    label: t.averageRate,
                    align: 'right' as const,
                    render: (row: Summary['inputs'][number]) =>
                      row.rate == null ? '—' : money(row.rate),
                  },
                  {
                    label: t.cost,
                    align: 'right' as const,
                    headline: true,
                    render: (row: Summary['inputs'][number]) => money(row.cost),
                  },
                ]
              : []),
            { label: t.timesUsed, align: 'right', render: (row) => row.applications },
            {
              label: t.usedBetween,
              render: (row) => `${day(row.first_date)} → ${day(row.last_date)}`,
            },
          ]}
          footer={finance ? [t.total, null, null, null, money(inputTotals), null, null] : undefined}
        />
      </Section>

      {data.environment.length > 0 ? (
        <Section title={t.environment}>
          <ResponsiveTable<Summary['environment'][number]>
            rows={data.environment}
            rowKey={(row) => row.parameter_id}
            columns={[
              {
                label: t.parameter,
                render: (row) => `${row.name}${row.unit_label ? ` (${row.unit_label})` : ''}`,
              },
              { label: t.readings, align: 'right', render: (row) => row.readings },
              {
                label: t.average,
                align: 'right',
                headline: true,
                render: (row) => num(row.average, row.decimals),
              },
              { label: t.lowest, align: 'right', render: (row) => num(row.min, row.decimals) },
              { label: t.highest, align: 'right', render: (row) => num(row.max, row.decimals) },
              {
                label: t.outOfRange,
                align: 'right',
                render: (row) =>
                  row.out_of_range > 0 ? (
                    <Text style={[styles.value, { color: palette.warning }]}>
                      {row.out_of_range}
                    </Text>
                  ) : (
                    0
                  ),
              },
            ]}
          />
          <MeasurementTrend batchId={batch.id} parameters={data.environment} />
        </Section>
      ) : null}

      {outputs.harvests.length > 0 || outputs.produce.length > 0 ? (
        <Section title={t.outputs}>
          <ResponsiveTable<(typeof outputRows)[number]>
            rows={outputRows}
            rowKey={(row) => row.key}
            columns={[
              { label: t.product, primary: true, render: (row) => row.product },
              { label: t.kind, render: (row) => row.kind },
              {
                label: animalText(t.animals, animals),
                align: 'right',
                render: (row) => (row.animals == null ? '—' : num(row.animals, 0)),
              },
              { label: t.quantity, align: 'right', render: (row) => num(row.quantity, 5) },
              ...(finance
                ? [
                    {
                      label: t.cost,
                      align: 'right' as const,
                      headline: true,
                      render: (row: (typeof outputRows)[number]) => money(row.cost),
                    },
                  ]
                : []),
            ]}
          />
        </Section>
      ) : null}

      <Section title={t.deathsByStage.title} hint={t.deathsByStage.help}>
        <ResponsiveTable<Summary['deaths_by_stage'][number]>
          empty={empty}
          rows={data.deaths_by_stage ?? []}
          rowKey={(stage) => stage.stage_id}
          columns={[
            { label: t.stage, primary: true, render: (stage) => stage.name },
            {
              label: t.period,
              render: (stage) =>
                `${day(stage.start_date)} → ${stage.end_date ? day(stage.end_date) : '…'}`,
            },
            {
              label: t.deathsByStage.opening,
              align: 'right',
              render: (stage) =>
                stage.opening_quantity == null ? '—' : num(stage.opening_quantity, 0),
            },
            {
              label: t.died,
              align: 'right',
              headline: true,
              render: (stage) => num(stage.died, 0),
            },
            {
              label: t.deathsByStage.rate,
              align: 'right',
              render: (stage) =>
                stage.mortality_pct == null ? '—' : `${num(stage.mortality_pct)}%`,
            },
          ]}
          footer={[
            t.total,
            null,
            null,
            num(
              (data.deaths_by_stage ?? []).reduce((sum, stage) => sum + stage.died, 0),
              0
            ),
            null,
          ]}
        />
      </Section>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { padding: 12 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 },
  statCell: { width: '50%', padding: 6 },
  stat: { flex: 1, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10 },
  statLabel: { fontSize: 13 },
  statValue: { fontFamily: fonts.semiBold, fontSize: 17, marginTop: 2 },
  statHint: { fontSize: 12, marginTop: 2 },
  section: { marginTop: 20 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  sectionTitle: { flexShrink: 1, fontFamily: fonts.semiBold, fontSize: 16 },
  sectionBody: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  padded: { padding: 8 },
  due: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  dueDate: { fontFamily: fonts.semiBold, fontSize: 18 },
  chip: { alignSelf: 'flex-start' },
  chipText: { fontSize: 12 },
  muted: { fontSize: 14 },
  value: { fontFamily: fonts.medium, fontSize: 14 },
  note: { fontSize: 12, padding: 12 },
});
