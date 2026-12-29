import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { LeaveAllocation } from '../../../../../api/modules/humanResources/myHr/leave/services';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../dashboard/format';

const t = dictionary.myHr.leaves.balances;

// Port of live-repo leaveBalances/MyHrLeaveBalancesListItem.tsx (its mobile card layout).
export default function MyHrLeaveBalancesListItem({
  leaveAllocation,
}: {
  leaveAllocation: LeaveAllocation;
}) {
  const { palette } = useAppTheme();
  const startYear = leaveAllocation.start_date
    ? new Date(leaveAllocation.start_date).getFullYear()
    : undefined;
  const endYear = leaveAllocation.end_date
    ? new Date(leaveAllocation.end_date).getFullYear()
    : startYear;
  const period =
    startYear && endYear && startYear !== endYear ? `${startYear} – ${endYear}` : startYear;
  const carryForwardNote = leaveAllocation.carried_forward_days
    ? t.carryForwardNote.replace('{days}', String(leaveAllocation.carried_forward_days)) +
      (leaveAllocation.carry_forward_expires_at
        ? t.carryForwardUsableUntil.replace(
            '{date}',
            readableDate(leaveAllocation.carry_forward_expires_at, false)
          )
        : '')
    : null;
  const remainingDays = leaveAllocation.remaining_days ?? leaveAllocation.allocated_days;
  // Web shows the full date range as the period tooltip on desktop.
  const range =
    leaveAllocation.start_date && leaveAllocation.end_date
      ? `${readableDate(leaveAllocation.start_date, false)} – ${readableDate(leaveAllocation.end_date, false)}`
      : undefined;

  const cell = (label: string, value: React.ReactNode, accessibilityLabel?: string) => (
    <View style={styles.cell} accessibilityLabel={accessibilityLabel}>
      <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={{ color: palette.textPrimary }}>{value}</Text>
    </View>
  );

  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      <Text style={[styles.title, { color: palette.textPrimary }]}>
        {leaveAllocation.leave_type?.name ||
          t.typeNumber.replace('{id}', String(leaveAllocation.leave_type_id))}
      </Text>
      <View style={styles.grid}>
        {cell(t.period, period ?? '—', range)}
        {cell(t.allocated, leaveAllocation.allocated_days)}
        {cell(t.used, leaveAllocation.used_days ?? 0)}
        {cell(t.remaining, remainingDays)}
      </View>
      {carryForwardNote ? (
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {carryForwardNote}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 10, gap: 8 },
  title: { fontFamily: fonts.semiBold, fontSize: 15 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 },
  cell: { width: '50%' },
});
