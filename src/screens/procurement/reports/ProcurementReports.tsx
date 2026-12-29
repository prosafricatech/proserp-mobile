import { useRoute } from '@react-navigation/native';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Icon, Modal, Portal, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import StockMovement from '../stores/reports/stockMovement/StockMovement';
import ProductInsights from './productInsights/ProductInsights';
import PurchasesManifestReport from './purchasesManifest/PurchasesManifestReport';
import PurchasesReport from './PurchasesReport';
import { StockByCostCenterReport } from './StockByCostCenterReport';
import { StockTransfersReport } from './StockTransfersReport';

const t = dictionary.procurement.reports.procurementReports;

type ReportKey =
  | 'product-insights'
  | 'purchases-report'
  | 'purchases-manifest'
  | 'stock-by-cost-center'
  | 'stock-movement'
  | 'stock-transfers';

// Route params: web's ?report=<key> opens that report straight away.
export type ProcurementReportsParams = { report?: string } | undefined;

const REPORTS: {
  key: ReportKey;
  title: string;
  icon: string;
  // Rendered inside this page's report dialog. Stock Movement (none here) opens its own.
  Component?: React.ComponentType;
  // Tiles without a permission show to everyone who can open this page.
  permission?: string;
}[] = [
  {
    key: 'product-insights',
    title: t.productInsights.title,
    icon: 'chart-line',
    Component: ProductInsights,
  },
  {
    key: 'purchases-report',
    title: t.purchasesReport.title,
    icon: 'cart-outline',
    Component: PurchasesReport,
    permission: PERMISSIONS.PURCHASES_REPORTS,
  },
  {
    key: 'purchases-manifest',
    title: t.purchasesManifest.title,
    icon: 'receipt-text-outline',
    Component: PurchasesManifestReport,
  },
  {
    key: 'stock-by-cost-center',
    title: t.stockByCostCenter.title,
    icon: 'package-variant-closed',
    Component: StockByCostCenterReport,
    permission: PERMISSIONS.STORES_REPORTS,
  },
  {
    key: 'stock-movement',
    title: t.stockMovement,
    icon: 'newspaper-variant-outline',
    permission: PERMISSIONS.STORES_REPORTS,
  },
  {
    key: 'stock-transfers',
    title: t.stockTransfers.title,
    icon: 'swap-horizontal',
    Component: StockTransfersReport,
    permission: PERMISSIONS.STORES_REPORTS,
  },
];

// Reports web opens from ?report= (the Purchases Manifest has no deep link).
const DEEP_LINKS: ReportKey[] = [
  'product-insights',
  'purchases-report',
  'stock-movement',
  'stock-transfers',
  'stock-by-cost-center',
];

// Port of live-repo procurement/reports/ProcurementReports.jsx (web route /procurement/reports).
export function ProcurementReports() {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission, organizationHasSubscribed } = useAuth();
  const route = useRoute();
  const reportParam = (route.params as ProcurementReportsParams)?.report;

  // The open report; the deep-link param opens its report until the user closes it.
  const [openKey, setOpenKey] = useState<ReportKey | null>(null);
  const [handledParam, setHandledParam] = useState<string | undefined>(undefined);
  if (reportParam !== handledParam) {
    // Adjust state while rendering (no setState in an effect): a new ?report= value opens its
    // report once, like web's searchParams effect.
    setHandledParam(reportParam);
    // WEB-QUIRK: a deep link opens its report even when that tile is hidden for the user.
    const linked = DEEP_LINKS.find((key) => key === reportParam);
    if (linked) setOpenKey(linked);
  }

  if (!organizationHasSubscribed(MODULES.PROCUREMENT_AND_SUPPLY)) {
    return (
      <AccessNotice
        kind="unsubscribed"
        strings={dictionary.procurementExtra.stores.access}
        modules={MODULES.PROCUREMENT_AND_SUPPLY}
      />
    );
  }
  if (!checkOrganizationPermission([PERMISSIONS.PURCHASES_REPORTS])) {
    return <AccessNotice kind="unauthorized" strings={dictionary.procurementExtra.stores.access} />;
  }

  const tiles = REPORTS.filter(
    (item) => !item.permission || checkOrganizationPermission(item.permission)
  );
  const openReport = REPORTS.find((item) => item.key === openKey);
  const ReportComponent = openReport?.Component;

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="headlineSmall" style={[styles.title, { color: palette.textPrimary }]}>
          {t.title}
        </Text>

        <View style={[styles.card, { backgroundColor: palette.paper }]}>
          <View style={styles.grid}>
            {tiles.map((item) => (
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
        </View>
      </ScrollView>

      {/* Web: a Dialog (full screen below lg) holding the report, with a Close action. */}
      <Portal>
        <Modal
          visible={!!ReportComponent}
          dismissable={false}
          contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
        >
          <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
            <View style={styles.flex}>{ReportComponent ? <ReportComponent /> : null}</View>
            <View style={[styles.footer, { borderColor: palette.divider }]}>
              <Button mode="outlined" compact onPress={() => setOpenKey(null)}>
                {t.close}
              </Button>
            </View>
          </SafeAreaView>
        </Modal>
      </Portal>

      {/* Stock Movement opens its own full-screen dialog with its own Close; web skips the
          page's Close for this report too. */}
      {openKey === 'stock-movement' ? (
        <StockMovement isFromDashboard toggleOpen={(open) => !open && setOpenKey(null)} />
      ) : null}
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
  tile: { width: '50%', alignItems: 'center', gap: 6, padding: 12, borderRadius: 8 },
  center: { textAlign: 'center' },
  modal: { flex: 1, margin: 0 },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', padding: 8, borderTopWidth: 1 },
});
