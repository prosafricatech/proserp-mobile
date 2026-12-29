import { useRoute } from '@react-navigation/native';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import CashierReport from '../../accounts/reports/cashierReport/CashierReport';
import { ProductSalesReportDialog } from '../counter/ProductSalesReportDialog';
import DebtorsDailyBalances from './debtorsDailyBalances/DebtorsDailyBalances';
import SalesAndCashSummary from './salesAndCashSummary/SalesAndCashSummary';
import SalesManifest from './salesManifest/SalesManifest';
import SalesPerformance from './salesPerformance/SalesPerformance';
import TopProductsReport from './topProducts/TopProductsReport';

const t = dictionary.pos.reports;

type ReportKey =
  | 'cashier-report'
  | 'sales-manifest'
  | 'sales-cash-summary'
  | 'sales-performance'
  | 'product-sales-report'
  | 'top-products'
  | 'debtors-daily-balances';

// Route params: web's ?report=<key> opens that report straight away.
export type SalesReportsParams = { report?: string } | undefined;

// Web tiles, in web order. Every tile shows to anyone who can open the page.
const REPORTS: { key: ReportKey; title: string; icon: string; iconSize: number }[] = [
  { key: 'cashier-report', title: t.cashierReport, icon: 'cash', iconSize: 48 },
  { key: 'sales-manifest', title: t.salesManifestCard, icon: 'list-box-outline', iconSize: 40 },
  {
    key: 'sales-cash-summary',
    title: t.salesAndCashSummaryCard,
    icon: 'text-box-outline',
    iconSize: 40,
  },
  { key: 'sales-performance', title: t.salesPerformanceCard, icon: 'podium', iconSize: 40 },
  {
    key: 'product-sales-report',
    title: t.productSalesReportCard,
    icon: 'chart-box-outline',
    iconSize: 40,
  },
  { key: 'top-products', title: t.topProductsCard, icon: 'trophy-outline', iconSize: 40 },
  {
    key: 'debtors-daily-balances',
    title: t.debtorsDailyBalancesCard,
    icon: 'wallet-outline',
    iconSize: 40,
  },
];

// The reports web opens from ?report=.
const DEEP_LINKS: ReportKey[] = [
  'cashier-report',
  'sales-manifest',
  'sales-cash-summary',
  'sales-performance',
];

// Port of live-repo pos/reports/SalesReports.tsx (web route /pos/reports): the POS report tiles,
// each opening its report full screen.
export function SalesReports() {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission, organizationHasSubscribed } = useAuth();
  const route = useRoute();
  const reportParam = (route.params as SalesReportsParams)?.report;

  // The open report; a deep-link param opens its report until the user closes it.
  const [openKey, setOpenKey] = useState<ReportKey | null>(null);
  const [handledParam, setHandledParam] = useState<string | undefined>(undefined);
  if (reportParam !== handledParam) {
    // Adjust state while rendering (no setState in an effect): a new ?report= value opens its
    // report once, like web's searchParams effect.
    setHandledParam(reportParam);
    const linked = DEEP_LINKS.find((key) => key === reportParam);
    if (linked) setOpenKey(linked);
  }

  if (!organizationHasSubscribed(MODULES.POINT_OF_SALE)) {
    return (
      <AccessNotice
        kind="unsubscribed"
        strings={dictionary.posExtra.reports.access}
        modules={dictionary.posExtra.reports.access.posModule}
      />
    );
  }
  if (!checkOrganizationPermission(PERMISSIONS.SALES_REPORTS)) {
    return <AccessNotice kind="unauthorized" strings={dictionary.posExtra.reports.access} />;
  }

  const close = () => setOpenKey(null);

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="headlineSmall" style={[styles.title, { color: palette.textPrimary }]}>
          {t.title}
        </Text>

        <View style={[styles.card, { backgroundColor: palette.paper }]}>
          <View style={styles.grid}>
            {REPORTS.map((item) => (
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
                <View style={styles.iconBox}>
                  <Icon source={item.icon} size={item.iconSize} color={palette.textPrimary} />
                </View>
                <Text style={[styles.center, { color: palette.textPrimary }]}>{item.title}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>

      {openKey === 'cashier-report' ? <CashierReport onClose={close} /> : null}
      {openKey === 'sales-manifest' ? <SalesManifest onClose={close} /> : null}
      {openKey === 'sales-cash-summary' ? <SalesAndCashSummary onClose={close} /> : null}
      {openKey === 'sales-performance' ? <SalesPerformance onClose={close} /> : null}
      {openKey === 'product-sales-report' ? <ProductSalesReportDialog onClose={close} /> : null}
      {openKey === 'top-products' ? <TopProductsReport onClose={close} /> : null}
      {openKey === 'debtors-daily-balances' ? <DebtorsDailyBalances onClose={close} /> : null}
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
