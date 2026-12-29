import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import type { LeaveAllocation } from '../../../../../api/modules/humanResources/leaveAllocations/services';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../dashboard/format';
import LeaveAllocationItemActions from './LeaveAllocationItemActions';

const t = dictionary.hr.leaveAllocations.list;

// Port of live-repo employees/profile/leaveAllocations/LeaveAllocationsListItem.tsx (its
// small-screen labelled card).
export default function LeaveAllocationsListItem({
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

  // Web shows the exact cycle dates as the period tooltip.
  const periodDates =
    leaveAllocation.start_date && leaveAllocation.end_date
      ? `${readableDate(leaveAllocation.start_date, false)} – ${readableDate(leaveAllocation.end_date, false)}`
      : '';

  const carryForwardNote = leaveAllocation.carried_forward_days
    ? `${t.carryForwardNote.replace('{days}', String(leaveAllocation.carried_forward_days))}${
        leaveAllocation.carry_forward_expires_at
          ? t.carryForwardUntil.replace(
              '{date}',
              readableDate(leaveAllocation.carry_forward_expires_at, false)
            )
          : ''
      }`
    : null;

  const remainingDays = leaveAllocation.remaining_days ?? leaveAllocation.allocated_days;

  const stat = (label: string, value: React.ReactNode, accessibilityHint?: string) => (
    <View
      style={styles.stat}
      accessibilityLabel={`${label}: ${value ?? '—'}`}
      accessibilityHint={accessibilityHint}
    >
      <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
        {value ?? '—'}
      </Text>
    </View>
  );

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: palette.textPrimary }]}>
            {leaveAllocation.leave_type?.name ||
              t.typeFallback.replace('{id}', String(leaveAllocation.leave_type_id))}
          </Text>
          <LeaveAllocationItemActions leaveAllocation={leaveAllocation} />
        </View>

        <View style={styles.grid}>
          {stat(t.period, period, periodDates || undefined)}
          {stat(t.allocated, leaveAllocation.allocated_days)}
          {stat(t.used, leaveAllocation.used_days ?? 0)}
          {stat(t.remaining, remainingDays, carryForwardNote || undefined)}
        </View>

        {carryForwardNote ? (
          <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
            {carryForwardNote}
          </Text>
        ) : null}
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { gap: 8 },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: { fontFamily: fonts.bold, fontSize: 15, flexShrink: 1, paddingTop: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 },
  stat: { width: '50%' },
});
