import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Modal, Portal } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { dictionary } from '../../i18n';
import { useAppTheme } from '../../theme/ThemeProvider';
import ApArAgingReport from '../accounts/reports/agingReport/ApArAgingReport';
import CashierReport from '../accounts/reports/cashierReport/CashierReport';
import DebtorCreditorReport from '../accounts/reports/debtorCreditor/DebtorCreditorReport';
import DippingReport from '../fuelStations/reports/dippingReport/DippingReport';
import FuelVouchersReport from '../fuelStations/reports/fuelVouchersReport/FuelVouchersReport';
import ShiftsSummaryReport from '../fuelStations/reports/shiftsSummaryReport/ShiftsSummaryReport';
import TankStockReport from '../fuelStations/reports/tankStockReport/TankStockReport';
import { PayrollSalaryComponentsDashboard } from '../humanResources/payrollPeriods/PayrollSalaryComponents/PayrollSalaryComponentsDashboard';
import LeaveBalancesReport from '../humanResources/reports/leaveBalances/LeaveBalancesReport';
import StaffLoanReport from '../humanResources/reports/staffLoans/StaffLoanReport';
import ProductInsights from '../procurement/reports/productInsights/ProductInsights';
import ProjectStatusReport from '../projectManagement/reports/projectStatusReport/ProjectStatusReport';
import StockMovement from '../procurement/stores/reports/stockMovement/StockMovement';
import ItemMovement from '../procurement/stores/storeStock/ItemMovement';
import StockReport from '../procurement/stores/storeStock/StockReport';
import SalesAndCashSummary from '../pos/reports/salesAndCashSummary/SalesAndCashSummary';
import SalesManifest from '../pos/reports/salesManifest/SalesManifest';
import SalesPerformance from '../pos/reports/salesPerformance/SalesPerformance';

// Reports whose module is ported and that web opens in a dialog over the dashboard: the Quick
// Reports tiles plus the Product Insights quick link (web DashboardQuickLink). The other tiles
// still open "Coming soon".
const DASHBOARD_REPORTS = [
  'productInsights',
  'salesCashSummary',
  'salesManifest',
  'salesPerformance',
  'cashierReport',
  'stockReport',
  'itemMovement',
  'stockMovement',
  'debtorsCreditors',
  'apArAging',
  'payrollComponentsSummary',
  'leaveBalances',
  'staffLoans',
  'projectStatusReport',
  'dippingReport',
  'tankStockReport',
  'fvReport',
  'shiftsSummaryReport',
] as const;

export type DashboardReport = (typeof DASHBOARD_REPORTS)[number];

export const isDashboardReport = (id: string): id is DashboardReport =>
  (DASHBOARD_REPORTS as readonly string[]).includes(id);

// The report a dashboard tile opened. The POS, accounts and store reports bring their own
// full-screen dialog; the others sit in ReportModal, as on their reports pages.
export function QuickReportDialog({
  report,
  onClose,
}: {
  report: DashboardReport;
  onClose: () => void;
}) {
  const closeWhenHidden = (open: boolean) => {
    if (!open) onClose();
  };

  switch (report) {
    case 'productInsights':
      return (
        <ReportModal
          onClose={onClose}
          closeLabel={dictionary.procurement.reports.procurementReports.close}
        >
          <ProductInsights />
        </ReportModal>
      );
    case 'salesCashSummary':
      return <SalesAndCashSummary onClose={onClose} />;
    case 'salesManifest':
      return <SalesManifest onClose={onClose} />;
    case 'salesPerformance':
      // Like the POS reports page, web's dashboard gives this report no base currency.
      return <SalesPerformance onClose={onClose} />;
    case 'cashierReport':
      return <CashierReport onClose={onClose} />;
    case 'stockReport':
      return <StockReport isFromDashboard onClose={onClose} />;
    case 'itemMovement':
      return <ItemMovement isFromDashboard toggleOpen={closeWhenHidden} />;
    case 'stockMovement':
      return <StockMovement isFromDashboard toggleOpen={closeWhenHidden} />;
    case 'debtorsCreditors':
      return <DebtorCreditorReport onClose={onClose} />;
    case 'apArAging':
      return <ApArAgingReport onClose={onClose} />;
    case 'payrollComponentsSummary':
      // Web passes onClose and the report draws its own Close button.
      return (
        <ReportModal>
          <PayrollSalaryComponentsDashboard onClose={onClose} />
        </ReportModal>
      );
    case 'leaveBalances':
      return (
        <ReportModal onClose={onClose} closeLabel={dictionary.hr.reports.page.close}>
          <LeaveBalancesReport />
        </ReportModal>
      );
    case 'staffLoans':
      return (
        <ReportModal onClose={onClose} closeLabel={dictionary.hr.reports.page.close}>
          <StaffLoanReport />
        </ReportModal>
      );
    case 'projectStatusReport':
      // Brings its own full-screen dialog with web's Close button.
      return <ProjectStatusReport onClose={onClose} />;
    // The fuel reports bring their own full-screen dialog; its close button stands for web's
    // Close.
    case 'dippingReport':
      return <DippingReport onClose={onClose} />;
    case 'tankStockReport':
      return <TankStockReport onClose={onClose} />;
    case 'fvReport':
      return <FuelVouchersReport onClose={onClose} />;
    case 'shiftsSummaryReport':
      return <ShiftsSummaryReport onClose={onClose} />;
  }
}

// Full-screen dialog (web Dialog below lg). With onClose it adds the Close footer.
function ReportModal({
  onClose,
  closeLabel,
  children,
}: {
  onClose?: () => void;
  closeLabel?: string;
  children: React.ReactNode;
}) {
  const { palette } = useAppTheme();

  return (
    <Portal>
      <Modal
        visible
        dismissable={false}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          {children}
          {onClose ? (
            <View style={[styles.footer, { borderColor: palette.divider }]}>
              <Button mode="outlined" compact onPress={onClose}>
                {closeLabel}
              </Button>
            </View>
          ) : null}
        </SafeAreaView>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', padding: 8, borderTopWidth: 1 },
});
