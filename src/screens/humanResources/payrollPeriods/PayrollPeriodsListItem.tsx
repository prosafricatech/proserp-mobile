// Port of live-repo humanResources/payrollPeriods/PayrollPeriodsListItem.tsx.
import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Badge, Chip, Icon, Text } from 'react-native-paper';
import { payrollPeriodsApi } from '../../../api/modules/humanResources/payrollPeriods/services';
import type { PayrollPeriod } from '../../../api/modules/humanResources/payrollPeriods/types';
import type { PayrollRun } from '../../../api/modules/humanResources/payrollRuns/types';
import { useAuth } from '../../../auth/AuthProvider';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { payrollRunKeys } from '../payrollRuns/payrollRunShared';
import PayrollPeriodDetails from './PayrollPeriodDetails';
import { monthLabel, periodStatusColor, periodStatusLabel } from './periodUtils';

// WEB-QUIRK kept: web also mounts a "create run" PayrollRunForm dialog here, but nothing ever
// opens it (openCreateRunDialog is never set to true); runs are created from the Runs tab. The
// dead dialog is not ported.
export default function PayrollPeriodsListItem({
  payrollPeriod,
}: {
  payrollPeriod: PayrollPeriod;
}) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const [expanded, setExpanded] = useState(false);

  // ---- Runs of this period (only once expanded, for the badge fallback) ----
  const runsQuery = useQuery({
    queryKey: payrollRunKeys.forPeriod(authOrganization?.organization.id, payrollPeriod.id),
    queryFn: () => payrollPeriodsApi.runs({ payroll_period_id: payrollPeriod.id }),
    enabled: expanded,
  });
  const runs: PayrollRun[] = runsQuery.data?.data || [];
  const runCount = payrollPeriod.runs_count ?? runs.length ?? 0;

  const statusColor = periodStatusColor(palette, payrollPeriod.status || '');
  const title = `${monthLabel(payrollPeriod.month)} ${payrollPeriod.year}`;

  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={title}
        onPress={() => setExpanded((value) => !value)}
        style={styles.summary}
      >
        <Icon
          source={expanded ? 'minus-box-outline' : 'plus-box-outline'}
          size={22}
          color={expanded ? palette.primary : palette.textSecondary}
        />
        <Text style={[styles.title, { color: palette.textPrimary }]}>{title}</Text>
        <Chip
          compact
          mode="outlined"
          style={{ borderColor: statusColor }}
          textStyle={[styles.capitalize, { color: statusColor }]}
        >
          {periodStatusLabel(payrollPeriod.status)}
        </Chip>
        <View style={styles.badgeWrap}>
          <Icon source="receipt-text-outline" size={22} color={palette.textSecondary} />
          <Badge size={18} style={[styles.badge, { backgroundColor: palette.info }]}>
            {runCount}
          </Badge>
        </View>
      </Pressable>

      {expanded ? (
        <View style={[styles.details, { borderColor: palette.divider }]}>
          <PayrollPeriodDetails
            payrollPeriodId={payrollPeriod.id}
            payrollPeriod={payrollPeriod}
            year={payrollPeriod.year}
            month={payrollPeriod.month}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, marginBottom: 10, overflow: 'hidden' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  title: { flex: 1, fontFamily: fonts.semiBold, fontSize: 15 },
  capitalize: { textTransform: 'capitalize' },
  badgeWrap: { paddingRight: 6, paddingTop: 4 },
  badge: { position: 'absolute', top: -4, right: -4 },
  details: { borderTopWidth: 1, padding: 12 },
});
