// Port of live-repo humanResources/payrollPeriods/tabs/PayrollPeriodRunsTab.tsx.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  ActivityIndicator,
  Badge,
  Chip,
  Icon,
  IconButton,
  Portal,
  Snackbar,
  Text,
} from 'react-native-paper';
import { payrollPeriodsApi } from '../../../../api/modules/humanResources/payrollPeriods/services';
import type { PayrollPeriod } from '../../../../api/modules/humanResources/payrollPeriods/types';
import type { PayrollRun } from '../../../../api/modules/humanResources/payrollRuns/types';
import { useAuth } from '../../../../auth/AuthProvider';
import { dictionary } from '../../../../i18n';
import { fonts, type Palette } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { payrollRunKeys } from '../../payrollRuns/payrollRunShared';
import PayrollRunForm from '../../payrollRuns/PayrollRunForm';
import PayrollRunItemAction from '../../payrollRuns/PayrollRunItemAction';
import { periodQueryKey } from '../periodUtils';

const t = dictionary.hr.payrollPeriods;
const tips = dictionary.tooltips;

type Props = {
  payrollPeriodId: number;
  payrollPeriod: PayrollPeriod;
  year: number;
  month: number;
};

// Web runStatusColor().
const runStatusColor = (palette: Palette, status: string) => {
  switch (status?.toLowerCase()) {
    case 'paid':
      return palette.success;
    case 'approved':
      return palette.info;
    case 'submitted':
      return palette.warning;
    case 'rejected':
    case 'cancelled':
      return palette.error;
    default:
      return palette.textSecondary;
  }
};

export default function PayrollPeriodRunsTab({ payrollPeriodId, payrollPeriod }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [openCreateRunDialog, setOpenCreateRunDialog] = useState(false);
  const [notice, setNotice] = useState('');

  // ---- Runs of this period ----
  const runsQuery = useQuery({
    queryKey: payrollRunKeys.forPeriod(organizationId, payrollPeriodId),
    queryFn: () => payrollPeriodsApi.runs({ payroll_period_id: payrollPeriodId }),
  });
  const runs: PayrollRun[] = runsQuery.data?.data || [];

  // A company-wide run (no cost center) blocks further runs; branch runs allow more.
  const hasCompanyWideRun = runs.some((run) => run.cost_center_id === null);
  const hasBranchRuns = runs.some((run) => run.cost_center_id !== null);
  const canCreateRun = !hasCompanyWideRun && (runs.length === 0 || hasBranchRuns);

  const handleRunCreated = () => {
    setOpenCreateRunDialog(false);
    void runsQuery.refetch();
    void queryClient.invalidateQueries({ queryKey: periodQueryKey(organizationId) });
  };

  if (runsQuery.isLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        {canCreateRun ? (
          <IconButton
            icon="receipt-text-plus-outline"
            iconColor={palette.primary}
            accessibilityLabel={tips.createNewRun}
            onPress={() => setOpenCreateRunDialog(true)}
          />
        ) : null}
      </View>

      {runs.length === 0 ? (
        <View style={[styles.alert, { borderColor: palette.info }]}>
          <Text style={{ color: palette.textPrimary }}>{t.runsTab.empty}</Text>
        </View>
      ) : (
        // Mobile: the runs table becomes one card per run (cost center, status, employees,
        // actions).
        runs.map((run) => {
          const isCompanyWide = run.cost_center_id === null;
          const statusValue = run.status || 'draft';
          const statusColor = runStatusColor(palette, run.status || '');
          const fullyProcessed =
            run.status === 'paid' || run.status === 'finalized' || run.status === 'completed';
          return (
            <View key={run.id} style={[styles.runCard, { borderColor: palette.divider }]}>
              <View style={styles.row}>
                <Icon source="wallet-outline" size={20} color={palette.textSecondary} />
                <View style={styles.flex}>
                  <Text
                    style={[styles.runName, { color: palette.textPrimary }]}
                    accessibilityLabel={`${t.runsTab.columns.costCenter}: ${
                      isCompanyWide ? t.runsTab.companyWideRun : run.cost_center?.name
                    }`}
                  >
                    {isCompanyWide
                      ? t.runsTab.companyWideRun
                      : run.cost_center?.name || t.runsTab.unnamedRun}
                  </Text>
                  {run.created_by_user ? (
                    <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                      (
                      {t.runsTab.createdBy
                        .replace('{first}', run.created_by_user.first_name)
                        .replace('{last}', run.created_by_user.last_name)}
                      )
                    </Text>
                  ) : null}
                </View>
              </View>

              <View style={styles.row}>
                <Chip
                  compact
                  mode="outlined"
                  accessibilityLabel={t.runsTab.columns.status}
                  style={{ borderColor: statusColor }}
                  textStyle={[styles.capitalize, { color: statusColor }]}
                >
                  {(t.common.status as Record<string, string>)[statusValue.toLowerCase()] ||
                    run.status ||
                    'draft'}
                </Chip>
                <View
                  style={styles.employees}
                  accessibilityLabel={`${t.runsTab.columns.employees}: ${run.payslips_count || 0}`}
                >
                  <Icon source="account-group-outline" size={18} color={palette.textSecondary} />
                  <Badge
                    size={20}
                    style={{ backgroundColor: palette.divider, color: palette.textPrimary }}
                  >
                    {run.payslips_count || 0}
                  </Badge>
                </View>
                <View style={styles.actions}>
                  {fullyProcessed ? (
                    <View accessibilityLabel={tips.fullyProcessed}>
                      <Icon source="check-decagram" size={20} color={palette.success} />
                    </View>
                  ) : null}
                  <PayrollRunItemAction payrollRun={run} isFromPayrollPeriodsList />
                </View>
              </View>
            </View>
          );
        })
      )}

      {openCreateRunDialog ? (
        <PayrollRunForm
          onClose={() => setOpenCreateRunDialog(false)}
          payrollPeriod={payrollPeriod}
          onSuccess={handleRunCreated}
          runs={runs}
          onNotice={setNotice}
        />
      ) : null}
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
          {notice}
        </Snackbar>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  loading: { paddingVertical: 48, alignItems: 'center' },
  header: { flexDirection: 'row', justifyContent: 'flex-end', minHeight: 8 },
  alert: { borderWidth: 1, borderRadius: 10, padding: 12 },
  runCard: { borderWidth: 1, borderRadius: 10, padding: 10, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  flex: { flex: 1 },
  runName: { fontFamily: fonts.medium },
  capitalize: { textTransform: 'capitalize' },
  employees: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  actions: { flexDirection: 'row', alignItems: 'center', marginLeft: 'auto' },
});
