// Port of the "Needs attention" panel of live-repo bioProduction/dashboard/BioDashboard.tsx: one
// tab per kind of alert (conditions, mortality, feeding, stages, activities) with its count, the
// first six alerts of the chosen tab and a "Show all" button. A condition alert opens the unit's
// conditions (UnitEnvironment); the others open their batch. Web's scrollable MUI tabs become a
// row of tab chips.

import dayjs from 'dayjs';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Badge, Button, Divider, Text } from 'react-native-paper';
import type { BioDashboard, ConditionAlert } from '../../../api/modules/bioProduction/types';
import { dictionary, format } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { AlertRow, Panel } from './dashboardParts';

const t = dictionary.bioProduction.dashboard.alerts;

type TabKey = 'conditions' | 'mortality' | 'feeding' | 'stages' | 'activities';
const TABS: TabKey[] = ['conditions', 'mortality', 'feeding', 'stages', 'activities'];
const VISIBLE = 6;

/** Web num(): thousands separators, at most `digits` decimals. */
const num = (value: number, digits = 0) =>
  value.toLocaleString(undefined, { maximumFractionDigits: digits });

const when = (value: string) => dayjs(value).format('D MMM, HH:mm');

type Props = {
  alerts: BioDashboard['alerts'];
  /** Puts the farm's name before a title when the dashboard shows more than one farm. */
  withFarm: (title: string, farm?: string | null) => string;
  /** The "Open" button to a batch; null for someone who may not read batches. */
  batchLink: (id: number) => React.ReactNode;
  /** Opens a unit's conditions. */
  onConditions: (unit: { id: number; name: string }) => void;
};

export default function DashboardAlerts({ alerts, withFarm, batchLink, onConditions }: Props) {
  const { palette } = useAppTheme();
  const [tab, setTab] = useState<TabKey>('conditions');
  const [expanded, setExpanded] = useState(false);

  const activities = alerts.activities ?? [];
  const counts: Record<TabKey, number> = {
    conditions: alerts.conditions.length,
    mortality: alerts.mortality.length,
    feeding: alerts.feeding.length,
    stages: alerts.stages.length,
    activities: activities.length,
  };

  const conditionsButton = (alert: ConditionAlert) => (
    <Button compact onPress={() => onConditions({ id: alert.unit_id, name: alert.unit })}>
      {t.conditions}
    </Button>
  );

  const conditionRow = (alert: ConditionAlert, index: number) =>
    alert.kind === 'reading' ? (
      <AlertRow
        key={`r-${index}`}
        severity={alert.severity}
        title={withFarm(
          `${alert.unit} · ${alert.parameter}: ${num(alert.value ?? 0, alert.decimals ?? 2)} ${
            alert.unit_label ?? ''
          }`,
          alert.farm
        )}
        detail={`${format(t.outside, {
          level: t.levels[alert.severity as 'watch' | 'critical'],
        })} · ${when(alert.measured_at ?? '')}`}
        action={conditionsButton(alert)}
      />
    ) : (
      <AlertRow
        key={`u-${index}`}
        severity="watch"
        title={withFarm(format(t.unmeasured, { unit: alert.unit }), alert.farm)}
        detail={
          alert.last_measured_at
            ? format(t.lastMeasured, { days: alert.days ?? 0 })
            : t.neverMeasured
        }
        action={conditionsButton(alert)}
      />
    );

  const rows: Record<TabKey, React.ReactNode[]> = {
    conditions: alerts.conditions.map(conditionRow),
    mortality: alerts.mortality.map((alert, index) => (
      <AlertRow
        key={`${alert.batch_id}-${alert.stage}-${index}`}
        severity={alert.severity}
        title={withFarm(`${alert.batchNo} · ${alert.unit} (${alert.stage})`, alert.farm)}
        detail={format(t.abnormal, {
          abnormal: num(alert.abnormal),
          pct: String(alert.allowed_pct),
          died: num(alert.died),
          opening: num(alert.opening),
        })}
        action={batchLink(alert.batch_id)}
      />
    )),
    feeding: alerts.feeding.map((alert, index) => (
      <AlertRow
        key={`${alert.batch_id}-${index}`}
        severity={alert.severity}
        title={withFarm(
          `${alert.batchNo} · ${alert.unit}${alert.stage ? ` (${alert.stage})` : ''}`,
          alert.farm
        )}
        detail={format(alert.never ? t.neverFed : t.noFeed, { days: alert.days })}
        action={batchLink(alert.batch_id)}
      />
    )),
    stages: alerts.stages.map((alert, index) => (
      <AlertRow
        key={`${alert.batch_id}-${index}`}
        severity={alert.severity}
        title={withFarm(`${alert.batchNo} · ${alert.unit}`, alert.farm)}
        detail={format(t.overStage, {
          over: alert.over_days,
          expected: alert.expected_days,
          stage: alert.stage,
        })}
        action={batchLink(alert.batch_id)}
      />
    )),
    activities: activities.map((alert, index) => (
      <AlertRow
        key={`${alert.batch_id}-${alert.activity}-${index}`}
        severity={alert.severity}
        title={withFarm(`${alert.unit} · ${alert.activity} (${alert.batchNo})`, alert.farm)}
        detail={format(alert.never ? t.activityNever : t.activityLate, {
          days: alert.over_days,
          every: alert.frequency_days,
          last: alert.last_done ? dayjs(alert.last_done).format('D MMM') : '',
        })}
        action={batchLink(alert.batch_id)}
      />
    )),
  };
  const shown = expanded ? rows[tab] : rows[tab].slice(0, VISIBLE);

  return (
    <Panel title={t.title}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabs}
        accessibilityRole="tablist"
      >
        {TABS.map((key) => {
          const selected = key === tab;

          return (
            <Pressable
              key={key}
              onPress={() => {
                setTab(key);
                setExpanded(false);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={`${t.tabs[key]}: ${counts[key]}`}
              style={[
                styles.tab,
                {
                  borderColor: selected ? palette.primary : palette.divider,
                  backgroundColor: selected ? `${palette.primary}14` : 'transparent',
                },
              ]}
            >
              <Text style={{ color: selected ? palette.primary : palette.textPrimary }}>
                {t.tabs[key]}
              </Text>
              <Badge
                size={20}
                style={[
                  styles.badge,
                  { backgroundColor: selected ? palette.primary : palette.textSecondary },
                ]}
              >
                {counts[key] > 99 ? '99+' : counts[key]}
              </Badge>
            </Pressable>
          );
        })}
      </ScrollView>
      <Divider />

      {rows[tab].length === 0 ? (
        <Text style={[styles.none, { color: palette.textSecondary }]}>{t.none}</Text>
      ) : (
        <View>{shown}</View>
      )}
      {rows[tab].length > VISIBLE ? (
        <Button compact style={styles.more} onPress={() => setExpanded((open) => !open)}>
          {expanded ? t.showLess : format(t.showAll, { count: rows[tab].length })}
        </Button>
      ) : null}
    </Panel>
  );
}

const styles = StyleSheet.create({
  tabs: { gap: 8, paddingBottom: 10 },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 20,
  },
  badge: { alignSelf: 'center' },
  none: { paddingVertical: 16 },
  more: { alignSelf: 'flex-start', marginTop: 4 },
});
