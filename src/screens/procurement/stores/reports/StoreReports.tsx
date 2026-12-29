import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Icon, Modal, Portal, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { StockByCostCenterReport } from '../../reports/StockByCostCenterReport';
import { StockTransfersReport } from '../../reports/StockTransfersReport';
import { useStoreProfile } from '../profile/StoreProfileProvider';
import ItemMovement from '../storeStock/ItemMovement';
import StockReport from '../storeStock/StockReport';
import StockMovement from './stockMovement/StockMovement';

const dict = dictionary.procurement.reports.storeReports;
const tooltips = dictionary.tooltips;

type ReportKey =
  | 'stockReport'
  | 'itemMovement'
  | 'stockMovement'
  | 'dormantStock'
  | 'stockDistribution'
  | 'stockTransfers';

// The report buttons in web order. Web shows a tooltip on the first four only.
const REPORTS: { key: ReportKey; label: string; icon: string; tooltip?: string }[] = [
  {
    key: 'stockReport',
    label: dict.stockReport,
    icon: 'cube-outline',
    tooltip: tooltips.stockReport,
  },
  {
    key: 'itemMovement',
    label: dict.itemMovement,
    icon: 'timeline-outline',
    tooltip: tooltips.itemMovement,
  },
  {
    key: 'stockMovement',
    label: dict.stockMovement,
    icon: 'newspaper-variant-outline',
    tooltip: tooltips.stockMovement,
  },
  {
    key: 'dormantStock',
    label: dict.dormantStock,
    icon: 'trending-down',
    tooltip: tooltips.dormantStock,
  },
  { key: 'stockDistribution', label: dict.stockDistribution, icon: 'file-tree-outline' },
  { key: 'stockTransfers', label: dict.stockTransfers, icon: 'swap-horizontal' },
];

// Port of live-repo stores/[store_id]/reports/StoreReports.jsx: the store profile's Reports tab.
// Each button opens its report full screen (web Dialog, full screen below lg). Stock
// distribution and stock transfers are the procurement reports scoped to the active store.
export function StoreReports(_props: Record<string, never>) {
  const { palette } = useAppTheme();
  const { activeStore } = useStoreProfile();
  const [openReport, setOpenReport] = useState<ReportKey | null>(null);

  const close = () => setOpenReport(null);
  const toggleOpen = (open: boolean) => {
    if (!open) close();
  };
  const storeRef = activeStore ? { id: activeStore.id, name: activeStore.name } : null;

  return (
    <>
      <ScrollView contentContainerStyle={styles.grid}>
        {REPORTS.map((report) => (
          <Pressable
            key={report.key}
            accessibilityRole="button"
            accessibilityLabel={report.label}
            accessibilityHint={report.tooltip}
            onPress={() => setOpenReport(report.key)}
            style={({ pressed }) => [
              styles.report,
              { backgroundColor: pressed ? `${palette.primary}14` : 'transparent' },
            ]}
          >
            <Icon source={report.icon} size={30} color={palette.primary} />
            <Text style={[styles.label, { color: palette.primary }]}>{report.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {openReport === 'stockReport' ? <StockReport onClose={close} /> : null}
      {openReport === 'itemMovement' ? <ItemMovement toggleOpen={toggleOpen} /> : null}
      {openReport === 'stockMovement' ? <StockMovement toggleOpen={toggleOpen} /> : null}
      {openReport === 'dormantStock' ? (
        <StockMovement toggleOpen={toggleOpen} dormantStock />
      ) : null}

      {/* Web: the procurement report in the same Dialog, with a Close action under it. */}
      <Portal>
        <Modal
          visible={openReport === 'stockDistribution' || openReport === 'stockTransfers'}
          onDismiss={close}
          contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
        >
          <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
            <View style={styles.flex}>
              {openReport === 'stockDistribution' ? (
                <StockByCostCenterReport store={storeRef} />
              ) : null}
              {openReport === 'stockTransfers' ? <StockTransfersReport store={storeRef} /> : null}
            </View>
            <View style={[styles.footer, { borderColor: palette.divider }]}>
              <Button mode="outlined" onPress={close}>
                {dictionary.procurement.reports.procurementReports.close}
              </Button>
            </View>
          </SafeAreaView>
        </Modal>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  grid: { padding: 16, gap: 4 },
  report: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 56,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
  },
  label: { fontFamily: fonts.semiBold, fontSize: 16, textTransform: 'uppercase' },
  flex: { flex: 1 },
  modal: { flex: 1, margin: 0 },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', padding: 12, borderTopWidth: 1 },
});
