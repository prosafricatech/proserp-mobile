// Port of the small parts of live-repo bioProduction/dashboard/BioDashboard.tsx: KpiCard (a figure
// with its change against the previous period), Panel (a titled card) and AlertRow (one thing that
// needs attention, with a coloured edge for how serious it is).

import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, ProgressBar, Text } from 'react-native-paper';
import type { AlertSeverity } from '../../../api/modules/bioProduction/types';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { Card } from '../../dashboard/ui';
import InfoHint from '../shared/InfoHint';

export type KpiChange = { delta: number; goodWhenDown: boolean; text: string };

/** Web figureSize(): a figure shrinks as it gets longer, so a large amount stays on one line. */
const figureSize = (value: string) => (value.length > 16 ? 13 : value.length > 12 ? 15 : 18);

/**
 * A figure, an optional bar of how full, and its change against the previous period: an arrow up
 * or down, red when it moved the wrong way. Web explains the comparison in a tooltip; a tap on
 * the change shows it here.
 */
export function KpiCard({
  label,
  value,
  hint,
  progress,
  change,
  info,
  comparison,
}: {
  label: string;
  value: string;
  hint?: string;
  /** 0–100. */
  progress?: number;
  change?: KpiChange;
  /** The longer explanation behind the info icon. */
  info?: string;
  /** Which dates the change is measured against. */
  comparison?: string;
}) {
  const { palette } = useAppTheme();
  const [showComparison, setShowComparison] = useState(false);
  const worse = change ? change.delta > 0 === change.goodWhenDown : false;
  const changeColor = worse ? palette.error : palette.success;

  return (
    <View style={[styles.kpi, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <View style={styles.kpiLabelRow}>
        <Text style={[styles.kpiLabel, { color: palette.textSecondary }]}>{label}</Text>
        {info ? <InfoHint text={info} /> : null}
      </View>
      <Text style={[styles.kpiValue, { fontSize: figureSize(value), color: palette.textPrimary }]}>
        {value}
      </Text>
      {progress != null ? (
        <ProgressBar
          progress={Math.min(100, Math.max(0, progress)) / 100}
          color={palette.primary}
          style={styles.progress}
        />
      ) : null}
      {change && change.delta !== 0 ? (
        <Pressable
          onPress={() => setShowComparison((shown) => !shown)}
          disabled={!comparison}
          accessibilityRole="button"
          accessibilityLabel={change.text}
          accessibilityHint={comparison}
          hitSlop={8}
          style={styles.change}
        >
          <Icon
            source={change.delta > 0 ? 'arrow-up' : 'arrow-down'}
            size={14}
            color={changeColor}
          />
          <Text style={[styles.changeText, { color: changeColor }]}>{change.text}</Text>
        </Pressable>
      ) : null}
      {showComparison && comparison ? (
        <Text style={[styles.caption, { color: palette.textSecondary }]}>{comparison}</Text>
      ) : null}
      {hint ? <Text style={[styles.caption, { color: palette.textSecondary }]}>{hint}</Text> : null}
    </View>
  );
}

/** Web Panel: a card with a title and an optional action on its right. */
export function Panel({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card title={title} action={action}>
      {children}
    </Card>
  );
}

/** Web AlertRow: a coloured edge for how serious, what it is, the detail, and where to go. */
export function AlertRow({
  severity,
  title,
  detail,
  action,
}: {
  severity: AlertSeverity;
  title: string;
  detail: string;
  action?: React.ReactNode;
}) {
  const { palette } = useAppTheme();
  const edge =
    severity === 'critical'
      ? palette.error
      : severity === 'watch'
        ? palette.warning
        : palette.success;

  return (
    <View style={[styles.alertRow, { borderLeftColor: edge }]}>
      <View style={styles.alertText}>
        <Text style={[styles.alertTitle, { color: palette.textPrimary }]}>{title}</Text>
        <Text style={[styles.alertDetail, { color: palette.textSecondary }]}>{detail}</Text>
      </View>
      {action ? <View style={styles.alertAction}>{action}</View> : null}
    </View>
  );
}

/** Web Typography variant='overline' above each group of figures. */
export function Overline({ children }: { children: string }) {
  const { palette } = useAppTheme();

  return (
    <Text accessibilityRole="header" style={[styles.overline, { color: palette.textSecondary }]}>
      {children.toUpperCase()}
    </Text>
  );
}

const styles = StyleSheet.create({
  kpi: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, gap: 2 },
  kpiLabelRow: { flexDirection: 'row', alignItems: 'center', minHeight: 24 },
  kpiLabel: { fontSize: 13, flexShrink: 1 },
  kpiValue: { fontFamily: fonts.bold, lineHeight: 26 },
  progress: { height: 6, borderRadius: 3, marginVertical: 4 },
  change: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 28 },
  changeText: { fontSize: 12, flexShrink: 1 },
  caption: { fontSize: 12 },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderLeftWidth: 4,
    paddingLeft: 12,
    paddingVertical: 6,
    marginVertical: 6,
  },
  alertText: { flex: 1, minWidth: 0 },
  alertTitle: { fontFamily: fonts.semiBold, fontSize: 14 },
  alertDetail: { fontSize: 13 },
  alertAction: { flexShrink: 0 },
  overline: { fontFamily: fonts.semiBold, fontSize: 12, letterSpacing: 1, marginTop: 8 },
});
