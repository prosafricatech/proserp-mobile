import type { DrawerScreenProps } from '@react-navigation/drawer';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import type { DrawerParamList } from '../../../navigation/AppDrawer';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import ApArAgingReport from './agingReport/ApArAgingReport';
import BalanceSheet from './balanceSheet/BalanceSheet';
import CashFlow from './cashFlow/CashFlow';
import CashierReport from './cashierReport/CashierReport';
import DebtorCreditorReport from './debtorCreditor/DebtorCreditorReport';
import IncomeStatement from './incomeStatement/IncomeStatement';
import ReconciliationStatementReport from './reconciliationStatement/ReconciliationStatementReport';
import TrialBalance from './trialBalance/TrialBalance';
import ZReport from './zReport/ZReport';

const t = dictionary.accounts.reports;
// The tile shares the report's own title (web AccountsReports.jsx hardcodes it).
const reconciliationTitle = dictionary.accountsExtra.bankReconciliation.statementReport.title;

// The report ids web uses in ?report=<id> (stable across languages).
type ReportKey =
  | 'cashier-report'
  | 'income-statement'
  | 'trial-balance'
  | 'cash-flow'
  | 'balance-sheet'
  | 'z-report'
  | 'debtors-creditors'
  | 'ap-ar-aging'
  | 'reconciliation-statement';

type Tile = { key: ReportKey; title: string; icon: string; iconSize: number; show: boolean };

// Every report web opens from ?report=.
const DEEP_LINKS: ReportKey[] = [
  'trial-balance',
  'cash-flow',
  'income-statement',
  'cashier-report',
  'balance-sheet',
  'debtors-creditors',
  'ap-ar-aging',
  'reconciliation-statement',
  'z-report',
];

type Props = DrawerScreenProps<DrawerParamList, 'AccountsReports'>;

// Port of live-repo accounts/reports/AccountsReports.jsx (web route /accounts/reports): the
// financial report tiles, each opening its report full screen. The dashboard opens a report
// directly with the `report` param (web ?report=<id>).
export function AccountsReports({ navigation, route }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission, organizationHasSubscribed } = useAuth();
  const reportParam = route.params?.report;

  // The open report; a deep-link param opens its report until the user closes it.
  // WEB-QUIRK: like web, a link opens the Z Report and the Reconciliation Statement even where
  // their tiles are hidden (no TRA serial number / no bank reconciliation permission).
  const [openKey, setOpenKey] = useState<ReportKey | null>(null);
  const [handledParam, setHandledParam] = useState<string | undefined>(undefined);
  if (reportParam !== handledParam) {
    // Adjust state while rendering (no setState in an effect): a new param value opens its
    // report once, like web's searchParams effect.
    setHandledParam(reportParam);
    const linked = DEEP_LINKS.find((key) => key === reportParam);
    if (linked) setOpenKey(linked);
  }

  if (!organizationHasSubscribed(MODULES.ACCOUNTS_AND_FINANCE)) {
    return (
      <AccessNotice
        kind="unsubscribed"
        strings={dictionary.procurementExtra.stores.access}
        modules={MODULES.ACCOUNTS_AND_FINANCE}
      />
    );
  }
  if (!checkOrganizationPermission(PERMISSIONS.ACCOUNTS_REPORTS)) {
    return <AccessNotice kind="unauthorized" strings={dictionary.procurementExtra.stores.access} />;
  }

  // Web tiles, in web order.
  const tiles: Tile[] = [
    { key: 'cashier-report', title: t.cashierReport.title, icon: 'cash', iconSize: 48, show: true },
    {
      key: 'income-statement',
      title: t.incomeStatement.title,
      icon: 'chart-gantt',
      iconSize: 40,
      show: true,
    },
    {
      key: 'trial-balance',
      title: t.trialBalance.title,
      icon: 'table-picnic',
      iconSize: 40,
      show: true,
    },
    {
      key: 'cash-flow',
      title: t.cashFlow.title,
      icon: 'chart-waterfall',
      iconSize: 40,
      show: true,
    },
    {
      key: 'balance-sheet',
      title: t.balanceSheet.title,
      icon: 'scale-balance',
      iconSize: 40,
      show: true,
    },
    {
      key: 'z-report',
      title: t.zReport.title,
      icon: 'receipt-text-outline',
      iconSize: 40,
      // Only organizations registered with TRA (a VFD serial number) have Z Reports.
      show: !!authOrganization?.organization?.tra_serial_number,
    },
    {
      key: 'debtors-creditors',
      title: t.debtorCreditor.title,
      icon: 'cash-multiple',
      iconSize: 40,
      show: true,
    },
    {
      key: 'ap-ar-aging',
      title: t.agingReport.title,
      icon: 'chart-timeline-variant',
      iconSize: 40,
      show: true,
    },
    {
      key: 'reconciliation-statement',
      title: reconciliationTitle,
      icon: 'clipboard-check-outline',
      iconSize: 40,
      show: checkOrganizationPermission(PERMISSIONS.BANK_RECONCILIATION_READ),
    },
  ];

  // Closing a linked report also clears the link, so the same link opens it again later (the
  // drawer keeps this screen mounted, where web loads the page afresh).
  const close = () => {
    setOpenKey(null);
    if (reportParam) navigation.setParams({ report: undefined });
  };

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="headlineSmall" style={[styles.title, { color: palette.textPrimary }]}>
          {t.main.financialReports}
        </Text>

        <View style={[styles.card, { backgroundColor: palette.paper }]}>
          <View style={styles.grid}>
            {tiles
              .filter((tile) => tile.show)
              .map((tile) => (
                <Pressable
                  key={tile.key}
                  accessibilityRole="button"
                  accessibilityLabel={tile.title}
                  onPress={() => setOpenKey(tile.key)}
                  style={({ pressed }) => [
                    styles.tile,
                    { backgroundColor: pressed ? `${palette.primary}14` : 'transparent' },
                  ]}
                >
                  <View style={styles.iconBox}>
                    <Icon source={tile.icon} size={tile.iconSize} color={palette.textPrimary} />
                  </View>
                  <Text style={[styles.center, { color: palette.textPrimary }]}>{tile.title}</Text>
                </Pressable>
              ))}
          </View>
        </View>
      </ScrollView>

      {openKey === 'cashier-report' ? <CashierReport onClose={close} /> : null}
      {openKey === 'income-statement' ? <IncomeStatement onClose={close} /> : null}
      {openKey === 'trial-balance' ? <TrialBalance onClose={close} /> : null}
      {openKey === 'cash-flow' ? <CashFlow onClose={close} /> : null}
      {openKey === 'balance-sheet' ? <BalanceSheet onClose={close} /> : null}
      {openKey === 'z-report' ? <ZReport onClose={close} /> : null}
      {openKey === 'debtors-creditors' ? <DebtorCreditorReport onClose={close} /> : null}
      {openKey === 'ap-ar-aging' ? <ApArAgingReport onClose={close} /> : null}
      {openKey === 'reconciliation-statement' ? (
        <ReconciliationStatementReport onClose={close} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 12 },
  title: { fontFamily: fonts.bold },
  card: { borderRadius: 12, padding: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  tile: { width: '50%', alignItems: 'center', gap: 6, padding: 12, borderRadius: 8 },
  iconBox: { height: 48, justifyContent: 'center' },
  center: { textAlign: 'center' },
});
