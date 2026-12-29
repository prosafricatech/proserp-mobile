import { useRoute } from '@react-navigation/native';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Icon, Modal, Portal, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { PayrollComparisonDashboard } from '../payrollPeriods/PayrollComparison/PayrollComparisonDashboard';
import { PayrollSalaryComponentsDashboard } from '../payrollPeriods/PayrollSalaryComponents/PayrollSalaryComponentsDashboard';
import LeaveBalancesReport from './leaveBalances/LeaveBalancesReport';
import LeaveRenewalsReport from './leaveRenewals/LeaveRenewalsReport';
import StaffLoanReport from './staffLoans/StaffLoanReport';

const t = dictionary.hr.reports;

export type HrReportKey =
  | 'salary-components-summary'
  | 'payroll-comparison'
  | 'leave-balances'
  | 'leave-renewals'
  | 'staff-loans';

// Route params: web's ?report=<key> opens that report straight away.
export type HumanResourcesReportsParams = { report?: HrReportKey | string } | undefined;

type ReportCardItem = {
  key: HrReportKey;
  title: string;
  icon: string;
  Component: React.ComponentType;
  // Each card needs the same permission as its Quick Reports dashboard card.
  permission: string;
};

const REPORT_CARDS: ReportCardItem[] = [
  {
    key: 'salary-components-summary',
    title: t.cards.salaryComponentsSummary,
    icon: 'chart-box-outline',
    Component: PayrollSalaryComponentsDashboard,
    permission: PERMISSIONS.PAYROLL_READ,
  },
  {
    key: 'payroll-comparison',
    title: t.cards.payrollComparison,
    icon: 'compare-horizontal',
    Component: PayrollComparisonDashboard,
    permission: PERMISSIONS.PAYROLL_READ,
  },
  {
    key: 'leave-balances',
    title: t.cards.leaveBalances,
    icon: 'beach',
    Component: LeaveBalancesReport,
    permission: PERMISSIONS.LEAVE_ALLOCATIONS_READ,
  },
  {
    key: 'leave-renewals',
    title: t.cards.leaveRenewals,
    icon: 'calendar-sync-outline',
    Component: LeaveRenewalsReport,
    permission: PERMISSIONS.LEAVE_ALLOCATIONS_READ,
  },
  {
    key: 'staff-loans',
    title: t.cards.staffLoans,
    icon: 'cash-multiple',
    Component: StaffLoanReport,
    permission: PERMISSIONS.LOANS_READ,
  },
];

// Port of live-repo humanResources/reports/HumanResourcesReports.tsx
// (web route /humanResources/reports).
export function HumanResourcesReports() {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const route = useRoute();
  const reportParam = (route.params as HumanResourcesReportsParams)?.report;

  const reportCards = useMemo(
    () => REPORT_CARDS.filter((item) => checkOrganizationPermission(item.permission)),
    [checkOrganizationPermission]
  );

  // The open report; the deep-link param opens its report until the user closes it.
  const [openKey, setOpenKey] = useState<HrReportKey | null>(null);
  const [handledParam, setHandledParam] = useState<string | undefined>(undefined);
  if (reportParam !== handledParam) {
    // Adjust state while rendering (no setState in an effect): a new ?report= value opens
    // its report once, like web's searchParams effect.
    setHandledParam(reportParam);
    const matched = reportCards.find((item) => item.key === reportParam);
    if (matched) setOpenKey(matched.key);
  }

  const openReport = reportCards.find((item) => item.key === openKey);
  const close = () => setOpenKey(null);

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="headlineSmall" style={[styles.title, { color: palette.textPrimary }]}>
          {t.page.title}
        </Text>

        <View style={[styles.card, { backgroundColor: palette.paper }]}>
          {reportCards.length === 0 ? (
            <Text style={[styles.center, { color: palette.textSecondary }]}>
              {t.page.noPermission}
            </Text>
          ) : (
            <View style={styles.grid}>
              {reportCards.map((item) => (
                <Pressable
                  key={item.key}
                  accessibilityRole="button"
                  accessibilityLabel={item.title}
                  onPress={() => setOpenKey(item.key)}
                  style={({ pressed }) => [
                    styles.tile,
                    { backgroundColor: pressed ? `${palette.primary}14` : 'transparent' },
                  ]}
                >
                  <Icon source={item.icon} size={40} color={palette.textPrimary} />
                  <Text style={[styles.center, { color: palette.textPrimary }]}>{item.title}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Web: a Dialog (full screen below lg) holding the report, with a Close action. */}
      <Portal>
        <Modal
          visible={!!openReport}
          dismissable={false}
          contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
        >
          <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
            {openReport ? <openReport.Component /> : null}
            <View style={[styles.footer, { borderColor: palette.divider }]}>
              <Button mode="outlined" compact onPress={close}>
                {t.page.close}
              </Button>
            </View>
          </SafeAreaView>
        </Modal>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 12 },
  title: { fontFamily: fonts.bold },
  card: { borderRadius: 12, padding: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  tile: {
    width: '50%',
    alignItems: 'center',
    gap: 6,
    padding: 12,
    borderRadius: 8,
  },
  center: { textAlign: 'center' },
  modal: { flex: 1, margin: 0 },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', padding: 8, borderTopWidth: 1 },
});
