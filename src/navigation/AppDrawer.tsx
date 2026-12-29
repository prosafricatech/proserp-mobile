import { createDrawerNavigator } from '@react-navigation/drawer';
import React from 'react';
import DrawerHeaderLeft from '../components/common/DrawerHeaderLeft';
import HeaderActions from '../components/common/HeaderActions';
import { dictionary, language } from '../i18n';
import DashboardScreen from '../screens/dashboard/DashboardScreen';
import ComingSoonScreen from '../screens/shell/ComingSoonScreen';
import NotificationsScreen from '../screens/shell/NotificationsScreen';
import PendingSyncScreen from '../screens/shell/PendingSyncScreen';
import ProfileScreen from '../screens/shell/ProfileScreen';
import { menuLabel } from '../i18n/menu';
import { Banks } from '../screens/masters/banks/Banks';
import { ApprovedPayrollRuns } from '../screens/accounts/approvedPayrollRuns/ApprovedPayrollRuns';
import { PayrollApprovals, PayrollRuns } from '../screens/humanResources/payrollRuns/PayrollRuns';
import { PayrollPeriods } from '../screens/humanResources/payrollPeriods/PayrollPeriods';
import {
  HumanResourcesReports,
  type HumanResourcesReportsParams,
} from '../screens/humanResources/reports/HumanResourcesReports';
import { HrDashboard } from '../screens/humanResources/hrDashboard/HrDashboard';
import { EmployeeOrgChart } from '../screens/humanResources/orgChart/EmployeeOrgChart';
import { EmployeesAttendance } from '../screens/humanResources/employeesAttendance/EmployeesAttendance';
import { EmployeeProfile } from '../screens/humanResources/employees/profile/EmployeeProfile';
import { Employees } from '../screens/humanResources/employees/Employees';
import { Products } from '../screens/procurement/products/Products';
import { ProductCategories } from '../screens/procurement/productCategories/ProductCategories';
import { Stores } from '../screens/procurement/stores/Stores';
import { StoreProfile } from '../screens/procurement/stores/profile/StoreProfile';
import { PurchasesOrdersList } from '../screens/procurement/purchases/PurchasesOrdersList';
import { InventoryConsumptions } from '../screens/procurement/inventoryConsumptions/InventoryConsumptions';
import { RFQs } from '../screens/procurement/rfqs/RFQs';
import { RFQDetail } from '../screens/procurement/rfqs/detail/RFQDetail';
import { ProcurementReports } from '../screens/procurement/reports/ProcurementReports';
import { SalesCounter } from '../screens/pos/counter/SalesCounter';
import { ProformaInvoices } from '../screens/pos/proformaInvoices/ProformaInvoices';
import { SalesReports } from '../screens/pos/reports/SalesReports';
import { Outlet } from '../screens/pos/outlet/Outlet';
import { PriceLists } from '../screens/pos/priceLists/PriceLists';
import { FuelPriceLists } from '../screens/fuelStations/priceLists/FuelPriceLists';
import { FuelSalesShifts } from '../screens/fuelStations/salesShifts/SalesShifts';
import { FuelDippings } from '../screens/fuelStations/dippings/Dippings';
import { FuelReports } from '../screens/fuelStations/reports/FuelReports';
import { FuelStations } from '../screens/fuelStations/stations/Stations';
import { ProductionBatches } from '../screens/manufacturing/productionBatches/ProductionBatches';
import { ManufacturingReports } from '../screens/manufacturing/reports/ManufacturingReports';
import { BillOfMaterials } from '../screens/manufacturing/billOfMaterials/BillOfMaterials';
import { PoSSettings } from '../screens/pos/posSettings/PoSSettings';
import { PayeTaxBands } from '../screens/humanResources/payeTaxBands/PayeTaxBands';
import { ApprovedLoans } from '../screens/accounts/approvedLoans/ApprovedLoans';
import { Transactions } from '../screens/accounts/transactions/Transactions';
import { RecurringTransactions } from '../screens/accounts/recurringTransactions/RecurringTransactions';
import { BankAccounts } from '../screens/accounts/bankReconciliation/BankAccounts';
import { BankReconciliationWorkspace } from '../screens/accounts/bankReconciliation/reconciliation/BankReconciliationWorkspace';
import { PurchaseBills } from '../screens/accounts/purchaseBills/PurchaseBills';
import { CustomerInvoices } from '../screens/accounts/customerInvoices/CustomerInvoices';
import { AccountsReports } from '../screens/accounts/reports/AccountsReports';
import { Budgets } from '../screens/accounts/budgets/Budgets';
import { Projects } from '../screens/projectManagement/projects/Projects';
import { ProjectProfile } from '../screens/projectManagement/projects/profile/ProjectProfile';
import { ProjectCategories } from '../screens/projectManagement/projectCategories/ProjectCategories';
import { ApprovedSubcontractCertificates } from '../screens/projectManagement/approvedSubcontractCertificates/ApprovedSubcontractCertificates';
import { ApprovedProjectPaymentClaims } from '../screens/projectManagement/approvedProjectPaymentClaims/ApprovedProjectPaymentClaims';
import { ProjectReports } from '../screens/projectManagement/reports/ProjectReports';
import { BioDashboard } from '../screens/bioProduction/dashboard/BioDashboard';
import { BioBatches } from '../screens/bioProduction/batches/Batches';
import { BioBatchDetail } from '../screens/bioProduction/batches/BatchDetail';
import {
  BioActivityRecords,
  BioCostRecords,
  BioFeedingRecords,
  BioHarvestRecords,
  BioMeasurementRecords,
  BioMortalityRecords,
  BioProduceRecords,
  BioWeightRecords,
} from '../screens/bioProduction/rounds/DailyRecords';
import { BioReports } from '../screens/bioProduction/reports/BioReports';
import { BioFarms } from '../screens/bioProduction/farms/Farms';
import { BioUnitGroups } from '../screens/bioProduction/unitGroups/UnitGroups';
import { BioProductionUnits } from '../screens/bioProduction/productionUnits/ProductionUnits';
import { BioSpeciesTemplates } from '../screens/bioProduction/speciesTemplates/SpeciesTemplates';
import { BioMeasurementParameters } from '../screens/bioProduction/measurementParameters/MeasurementParameters';
import { LedgerGroup } from '../screens/accounts/ledgerGroups/LedgerGroup';
import { Ledgers } from '../screens/accounts/ledgers/Ledgers';
import { UserLedgersMasters } from '../screens/accounts/ledgers/userLedgers/UserLedgersMasters';
import { LoanRequests } from '../screens/humanResources/loanRequests/LoanRequests';
import { LeaveRequests } from '../screens/humanResources/leaveRequests/LeaveRequests';
import { EmployerContributionTypes } from '../screens/humanResources/employerContributionTypes/EmployerContributionTypes';
import { DeductionTypes } from '../screens/humanResources/deductionTypes/DeductionTypes';
import { AllowanceTypes } from '../screens/humanResources/allowanceTypes/AllowanceTypes';
import { LeaveTypes } from '../screens/humanResources/leaveTypes/LeaveTypes';
import { OvertimeTypes } from '../screens/humanResources/overtimeTypes/OvertimeTypes';
import { PublicHolidays } from '../screens/humanResources/publicHolidays/PublicHolidays';
import { Designations } from '../screens/humanResources/designations/Designations';
import { Departments } from '../screens/humanResources/departments/Departments';
import { CostCenters } from '../screens/masters/costCenters/CostCenters';
import { Currencies } from '../screens/masters/currencies/Currencies';
import { MeasurementUnits } from '../screens/masters/measurementUnits/MeasurementUnits';
import { StakeholderGroups } from '../screens/masters/stakeholderGroups/StakeholderGroups';
import { Stakeholders } from '../screens/masters/stakeholders/Stakeholders';
import { ApprovalChains } from '../screens/masters/approvalChains/ApprovalChains';
import MyHr from '../screens/humanResources/myHr/MyHr';
import MyHrImprestAccounts from '../screens/humanResources/myHr/imprestAccounts/MyHrImprestAccounts';
import RequisitionsScreen from '../screens/processApproval/requisitions/RequisitionsScreen';
import RequisitionDetailsScreen from '../screens/processApproval/requisitions/RequisitionDetailsScreen';
import ApprovedRequisitionsScreen from '../screens/processApproval/approvedRequisitions/ApprovedRequisitionsScreen';
import ApprovedRequisitionDetailsScreen from '../screens/processApproval/approvedRequisitions/ApprovedRequisitionDetailsScreen';
import type { ApprovedRequisition } from '../api/modules/processApproval/approvedRequisitions/services';
import RetirementsScreen from '../screens/processApproval/retirements/RetirementsScreen';
import RetirementDetailsScreen from '../screens/processApproval/retirements/RetirementDetailsScreen';
import { AssetRegister } from '../screens/assets/register/AssetRegister';
import { DepreciationRuns } from '../screens/assets/depreciationRuns/DepreciationRuns';
import { AssetReports } from '../screens/assets/reports/AssetReports';
import { AssetGlMappings } from '../screens/assets/glMappings/AssetGlMappings';
import { AssetBookings } from '../screens/assetBookings/AssetBookings';
import { FilesShelf } from '../screens/filesShelf/FilesShelf';
import { AuditTrail } from '../screens/audits/AuditTrail';
import { AccessControlReports } from '../screens/organizations/accessControlReports/AccessControlReports';
import { Sms } from '../screens/sms/Sms';
import { fonts } from '../theme/palette';
import { useAppTheme } from '../theme/ThemeProvider';
import AppDrawerContent from './AppDrawerContent';

export type DrawerParamList = {
  Dashboard: undefined;
  ComingSoon: { id: string; title: string; path?: string };
  Notifications: undefined;
  // Records saved on the device that wait for the network (Hatua 12 outbox).
  PendingSync: undefined;
  Profile: undefined;
  MyHr: undefined;
  MyHrImprestAccounts: undefined;
  Currencies: undefined;
  MeasurementUnits: undefined;
  Banks: undefined;
  ApprovedPayrollRuns: undefined;
  PayrollApprovals: undefined;
  PayrollRuns: undefined;
  PayrollPeriods: undefined;
  HumanResourcesReports: HumanResourcesReportsParams | undefined;
  HrDashboard: undefined;
  EmployeeOrgChart: undefined;
  EmployeesAttendance: undefined;
  EmployeeProfile: { id: number };
  Employees: undefined;
  PayeTaxBands: undefined;
  SalesCounter: undefined;
  ProformaInvoices: undefined;
  PosReports: { report?: string } | undefined;
  Outlets: undefined;
  PriceLists: undefined;
  PosSettings: undefined;
  FuelSalesShifts: undefined;
  FuelDippings: undefined;
  FuelReports: { report?: string } | undefined;
  FuelStations: undefined;
  FuelPriceLists: undefined;
  // Manufacturing (web /manufacturing/batches, /manufacturing/reports, /manufacturing/boms).
  ProductionBatches: undefined;
  ManufacturingReports: undefined;
  BillOfMaterials: undefined;
  Products: undefined;
  ProductCategories: undefined;
  Stores: undefined;
  StoreProfile: { id: number };
  PurchaseOrders: undefined;
  InventoryConsumptions: undefined;
  Rfqs: undefined;
  RfqDetail: { id: number };
  ProcurementReports: { report?: string } | undefined;
  ApprovedLoans: undefined;
  Transactions: undefined;
  RecurringTransactions: undefined;
  BankReconciliation: undefined;
  // Web accounts/bank-reconciliation/[bankAccountId].
  BankReconciliationWorkspace: { bankAccountId: number };
  // `search`: a document number to look up (Project Management's InvoiceLinkChip passes it). The
  // list puts it in its search box and clears the param.
  SupplierBills: { search?: string } | undefined;
  CustomerInvoices: { search?: string } | undefined;
  // `report` opens one report directly (dashboard quick reports, deep links).
  AccountsReports: { report?: string } | undefined;
  Budgets: undefined;
  Projects: undefined;
  ProjectProfile: { id: number };
  ProjectCategories: undefined;
  ApprovedSubcontractCertificates: undefined;
  ApprovedProjectPaymentClaims: undefined;
  ProjectReports: { report?: string } | undefined;
  // Bio Farming. BioBatchDetail is web /bioProduction/batches/[id] (not in the menu).
  // `outboxItemId` opens a daily record saved on the device for fixing (pending sync's "Fix").
  BioDashboard: undefined;
  BioBatches: undefined;
  BioBatchDetail: { id: number };
  BioFeedingRecords: { outboxItemId?: string } | undefined;
  BioMortalityRecords: { outboxItemId?: string } | undefined;
  BioWeightRecords: { outboxItemId?: string } | undefined;
  BioCostRecords: { outboxItemId?: string } | undefined;
  BioHarvestRecords: { outboxItemId?: string } | undefined;
  BioProduceRecords: { outboxItemId?: string } | undefined;
  BioMeasurementRecords: { outboxItemId?: string } | undefined;
  BioActivityRecords: { outboxItemId?: string } | undefined;
  // `report` opens one report directly (web ?report=<id>).
  BioReports: { report?: string } | undefined;
  BioFarms: undefined;
  BioUnitGroups: undefined;
  BioProductionUnits: undefined;
  BioSpeciesTemplates: undefined;
  BioMeasurementParameters: undefined;
  LedgerGroups: undefined;
  Ledgers: undefined;
  UserLedgers: undefined;
  LoanRequests: undefined;
  LeaveRequests: undefined;
  EmployerContributionTypes: undefined;
  DeductionTypes: undefined;
  AllowanceTypes: undefined;
  LeaveTypes: undefined;
  OvertimeTypes: undefined;
  PublicHolidays: undefined;
  Designations: undefined;
  Departments: undefined;
  Stakeholders: undefined;
  ApprovalChains: undefined;
  StakeholderGroups: undefined;
  CostCenters: undefined;
  Requisitions: { notice?: string } | undefined;
  RequisitionDetails: { id: number };
  ApprovedRequisitions: { notice?: string } | undefined;
  ApprovedPurchases: { notice?: string } | undefined;
  ApprovedPayments: { notice?: string } | undefined;
  ApprovedRequisitionDetails: { approved: ApprovedRequisition };
  Retirements: { notice?: string } | undefined;
  RetirementDetails: { id: number; approvedRequisition?: ApprovedRequisition };
  // Assets (web /assets, /assets/depreciation-runs, /assets/reports, /assets/gl-mappings) and
  // Asset Bookings (web /asset-bookings).
  AssetRegister: undefined;
  DepreciationRuns: undefined;
  AssetReports: undefined;
  AssetGlMappings: undefined;
  AssetBookings: undefined;
  // Tools, Masters and SMS (web /filesShelf, /audit-trail, /accessControlReports, /sms).
  FilesShelf: undefined;
  AuditTrail: undefined;
  AccessControlReports: undefined;
  Sms: undefined;
};

const Drawer = createDrawerNavigator<DrawerParamList>();

// The signed-in app: a drawer (live-repo's sidebar) around the module screens.
export default function AppDrawer() {
  const { palette } = useAppTheme();
  return (
    <Drawer.Navigator
      drawerContent={(props) => <AppDrawerContent {...props} />}
      // Back walks through the screens you opened, like the browser history web relies on.
      backBehavior="history"
      screenOptions={{
        // Web's mobile header has no page title: toggle/back/refresh left, actions right.
        headerTitle: () => null,
        headerLeft: () => <DrawerHeaderLeft />,
        headerTitleStyle: { fontFamily: fonts.semiBold },
        headerTintColor: palette.textPrimary,
        drawerStyle: { backgroundColor: palette.paper, width: 300 },
        // live-repo Header.tsx: theme mode, notifications and the user avatar menu.
        headerRight: () => <HeaderActions />,
      }}
    >
      <Drawer.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{ title: dictionary.dashboard.title }}
      />
      {/* The drawer computes options for every screen up front, before ComingSoon has been
          opened with params — hence initialParams and the optional chaining. */}
      <Drawer.Screen
        name="ComingSoon"
        component={ComingSoonScreen}
        initialParams={{ id: '', title: '' }}
        options={({ route }) => ({ title: route.params?.title ?? '' })}
      />
      <Drawer.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{ title: dictionary.notifications.title }}
      />
      <Drawer.Screen
        name="PendingSync"
        component={PendingSyncScreen}
        options={{ title: dictionary.offline.pendingSync.title }}
      />
      <Drawer.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ title: dictionary.profile.title }}
      />
      <Drawer.Screen name="MyHr" component={MyHr} options={{ title: dictionary.myHr.title }} />
      <Drawer.Screen
        name="MyHrImprestAccounts"
        component={MyHrImprestAccounts}
        options={{ title: dictionary.myHr.imprestAccounts }}
      />
      <Drawer.Screen
        name="Currencies"
        component={Currencies}
        options={{ title: dictionary.masters.currencies.title }}
      />
      <Drawer.Screen
        name="MeasurementUnits"
        component={MeasurementUnits}
        options={{ title: dictionary.masters.measurementUnits.title }}
      />
      <Drawer.Screen
        name="Banks"
        component={Banks}
        options={{ title: dictionary.masters.banks.title }}
      />
      <Drawer.Screen
        name="ApprovedPayrollRuns"
        component={ApprovedPayrollRuns}
        options={{ title: menuLabel('approvedPayroll', language) }}
      />
      <Drawer.Screen
        name="PayrollApprovals"
        component={PayrollApprovals}
        options={{ title: dictionary.hr.payrollRuns.list.approvalsTitle }}
      />
      <Drawer.Screen
        name="PayrollRuns"
        component={PayrollRuns}
        options={{ title: menuLabel('payrollRuns', language) }}
      />
      <Drawer.Screen
        name="PayrollPeriods"
        component={PayrollPeriods}
        options={{ title: menuLabel('payrollPeriods', language) }}
      />
      <Drawer.Screen
        name="HumanResourcesReports"
        component={HumanResourcesReports}
        options={{ title: menuLabel('humanResourcesReports', language) }}
      />
      <Drawer.Screen
        name="HrDashboard"
        component={HrDashboard}
        options={{ title: menuLabel('dashboard', language) }}
      />
      <Drawer.Screen
        name="EmployeeOrgChart"
        component={EmployeeOrgChart}
        options={{ title: menuLabel('orgChart', language) }}
      />
      <Drawer.Screen
        name="EmployeesAttendance"
        component={EmployeesAttendance}
        options={{ title: menuLabel('attendance', language) }}
      />
      <Drawer.Screen
        name="EmployeeProfile"
        component={EmployeeProfile}
        options={{ title: menuLabel('employees', language) }}
      />
      <Drawer.Screen
        name="Employees"
        component={Employees}
        options={{ title: menuLabel('employees', language) }}
      />
      <Drawer.Screen
        name="Products"
        component={Products}
        options={{ title: menuLabel('products', language) }}
      />
      <Drawer.Screen
        name="ProductCategories"
        component={ProductCategories}
        options={{ title: menuLabel('productCategories', language) }}
      />
      <Drawer.Screen
        name="Stores"
        component={Stores}
        options={{ title: menuLabel('stores', language) }}
      />
      <Drawer.Screen
        name="StoreProfile"
        component={StoreProfile}
        options={{ title: menuLabel('stores', language) }}
      />
      <Drawer.Screen
        name="PurchaseOrders"
        component={PurchasesOrdersList}
        options={{ title: menuLabel('purchases', language) }}
      />
      <Drawer.Screen
        name="InventoryConsumptions"
        component={InventoryConsumptions}
        options={{ title: menuLabel('consumptions', language) }}
      />
      <Drawer.Screen
        name="Rfqs"
        component={RFQs}
        options={{ title: menuLabel('rfqs', language) }}
      />
      <Drawer.Screen
        name="RfqDetail"
        component={RFQDetail}
        options={{ title: menuLabel('rfqs', language) }}
      />
      <Drawer.Screen
        name="ProcurementReports"
        component={ProcurementReports}
        options={{ title: dictionary.procurement.reports.procurementReports.title }}
      />
      <Drawer.Screen
        name="SalesCounter"
        component={SalesCounter}
        options={{ title: menuLabel('salesCounter', language) }}
      />
      <Drawer.Screen
        name="ProformaInvoices"
        component={ProformaInvoices}
        options={{ title: menuLabel('proformas', language) }}
      />
      <Drawer.Screen
        name="PosReports"
        component={SalesReports}
        options={{ title: dictionary.pos.reports.title }}
      />
      <Drawer.Screen
        name="Outlets"
        component={Outlet}
        options={{ title: menuLabel('outlets', language) }}
      />
      <Drawer.Screen
        name="PriceLists"
        component={PriceLists}
        options={{ title: menuLabel('priceLists', language) }}
      />
      <Drawer.Screen
        name="PosSettings"
        component={PoSSettings}
        options={{ title: menuLabel('settings', language) }}
      />
      <Drawer.Screen
        name="FuelSalesShifts"
        component={FuelSalesShifts}
        options={{ title: menuLabel('salesShifts', language) }}
      />
      <Drawer.Screen
        name="FuelDippings"
        component={FuelDippings}
        options={{ title: menuLabel('dippings', language) }}
      />
      <Drawer.Screen
        name="FuelReports"
        component={FuelReports}
        options={{ title: menuLabel('reports', language) }}
      />
      <Drawer.Screen
        name="FuelStations"
        component={FuelStations}
        options={{ title: menuLabel('stations', language) }}
      />
      <Drawer.Screen
        name="FuelPriceLists"
        component={FuelPriceLists}
        options={{ title: menuLabel('priceLists', language) }}
      />
      <Drawer.Screen
        name="ProductionBatches"
        component={ProductionBatches}
        options={{ title: menuLabel('productionBatches', language) }}
      />
      <Drawer.Screen
        name="ManufacturingReports"
        component={ManufacturingReports}
        options={{ title: menuLabel('reports', language) }}
      />
      <Drawer.Screen
        name="BillOfMaterials"
        component={BillOfMaterials}
        options={{ title: menuLabel('boms', language) }}
      />
      <Drawer.Screen
        name="PayeTaxBands"
        component={PayeTaxBands}
        options={{ title: dictionary.hr.payeTaxBands.list.title }}
      />
      <Drawer.Screen
        name="ApprovedLoans"
        component={ApprovedLoans}
        options={{ title: menuLabel('approvedLoans', language) }}
      />
      <Drawer.Screen
        name="Transactions"
        component={Transactions}
        options={{ title: menuLabel('transactions', language) }}
      />
      <Drawer.Screen
        name="RecurringTransactions"
        component={RecurringTransactions}
        options={{ title: menuLabel('recurringTransactions', language) }}
      />
      <Drawer.Screen
        name="BankReconciliation"
        component={BankAccounts}
        options={{ title: menuLabel('bankReconciliation', language) }}
      />
      <Drawer.Screen
        name="BankReconciliationWorkspace"
        component={BankReconciliationWorkspace}
        options={{ title: menuLabel('bankReconciliation', language) }}
      />
      <Drawer.Screen
        name="SupplierBills"
        component={PurchaseBills}
        options={{ title: menuLabel('supplierBills', language) }}
      />
      <Drawer.Screen
        name="CustomerInvoices"
        component={CustomerInvoices}
        options={{ title: menuLabel('customerInvoices', language) }}
      />
      <Drawer.Screen
        name="AccountsReports"
        component={AccountsReports}
        options={{ title: menuLabel('reports', language) }}
      />
      <Drawer.Screen
        name="Budgets"
        component={Budgets}
        options={{ title: menuLabel('budgets', language) }}
      />
      <Drawer.Screen
        name="Projects"
        component={Projects}
        options={{ title: menuLabel('projects', language) }}
      />
      <Drawer.Screen
        name="ProjectProfile"
        component={ProjectProfile}
        options={{ title: menuLabel('projects', language) }}
      />
      <Drawer.Screen
        name="ProjectCategories"
        component={ProjectCategories}
        options={{ title: menuLabel('projectCategories', language) }}
      />
      <Drawer.Screen
        name="ApprovedSubcontractCertificates"
        component={ApprovedSubcontractCertificates}
        options={{ title: menuLabel('subcontractCertificates', language) }}
      />
      <Drawer.Screen
        name="ApprovedProjectPaymentClaims"
        component={ApprovedProjectPaymentClaims}
        options={{ title: menuLabel('projectPaymentClaims', language) }}
      />
      <Drawer.Screen
        name="ProjectReports"
        component={ProjectReports}
        options={{ title: dictionary.projectManagement.core.reports.title }}
      />
      <Drawer.Screen
        name="BioDashboard"
        component={BioDashboard}
        options={{ title: menuLabel('dashboard', language) }}
      />
      <Drawer.Screen
        name="BioBatches"
        component={BioBatches}
        options={{ title: menuLabel('batches', language) }}
      />
      <Drawer.Screen
        name="BioBatchDetail"
        component={BioBatchDetail}
        options={{ title: menuLabel('batches', language) }}
      />
      <Drawer.Screen
        name="BioFeedingRecords"
        component={BioFeedingRecords}
        options={{ title: menuLabel('feeding', language) }}
      />
      <Drawer.Screen
        name="BioMortalityRecords"
        component={BioMortalityRecords}
        options={{ title: menuLabel('mortality', language) }}
      />
      <Drawer.Screen
        name="BioWeightRecords"
        component={BioWeightRecords}
        options={{ title: menuLabel('weightSamples', language) }}
      />
      <Drawer.Screen
        name="BioCostRecords"
        component={BioCostRecords}
        options={{ title: menuLabel('costs', language) }}
      />
      <Drawer.Screen
        name="BioHarvestRecords"
        component={BioHarvestRecords}
        options={{ title: menuLabel('harvest', language) }}
      />
      <Drawer.Screen
        name="BioProduceRecords"
        component={BioProduceRecords}
        options={{ title: menuLabel('produce', language) }}
      />
      <Drawer.Screen
        name="BioMeasurementRecords"
        component={BioMeasurementRecords}
        options={{ title: menuLabel('measurements', language) }}
      />
      <Drawer.Screen
        name="BioActivityRecords"
        component={BioActivityRecords}
        options={{ title: menuLabel('activities', language) }}
      />
      <Drawer.Screen
        name="BioReports"
        component={BioReports}
        options={{ title: menuLabel('reports', language) }}
      />
      <Drawer.Screen
        name="BioFarms"
        component={BioFarms}
        options={{ title: menuLabel('farms', language) }}
      />
      <Drawer.Screen
        name="BioUnitGroups"
        component={BioUnitGroups}
        options={{ title: menuLabel('unitGroups', language) }}
      />
      <Drawer.Screen
        name="BioProductionUnits"
        component={BioProductionUnits}
        options={{ title: menuLabel('productionUnits', language) }}
      />
      <Drawer.Screen
        name="BioSpeciesTemplates"
        component={BioSpeciesTemplates}
        options={{ title: menuLabel('speciesTemplates', language) }}
      />
      <Drawer.Screen
        name="BioMeasurementParameters"
        component={BioMeasurementParameters}
        options={{ title: menuLabel('measurementParameters', language) }}
      />
      <Drawer.Screen
        name="LedgerGroups"
        component={LedgerGroup}
        options={{ title: menuLabel('ledgerGroups', language) }}
      />
      <Drawer.Screen
        name="Ledgers"
        component={Ledgers}
        options={{ title: menuLabel('ledgers', language) }}
      />
      <Drawer.Screen
        name="UserLedgers"
        component={UserLedgersMasters}
        options={{ title: menuLabel('userLedgers', language) }}
      />
      <Drawer.Screen
        name="LoanRequests"
        component={LoanRequests}
        options={{ title: menuLabel('loanRequests', language) }}
      />
      <Drawer.Screen
        name="LeaveRequests"
        component={LeaveRequests}
        options={{ title: menuLabel('leaveRequests', language) }}
      />
      <Drawer.Screen
        name="EmployerContributionTypes"
        component={EmployerContributionTypes}
        options={{ title: dictionary.hr.employerContributionTypes.list.title }}
      />
      <Drawer.Screen
        name="DeductionTypes"
        component={DeductionTypes}
        options={{ title: dictionary.hr.deductionTypes.list.title }}
      />
      <Drawer.Screen
        name="AllowanceTypes"
        component={AllowanceTypes}
        options={{ title: dictionary.hr.allowanceTypes.list.title }}
      />
      <Drawer.Screen
        name="LeaveTypes"
        component={LeaveTypes}
        options={{ title: dictionary.hr.leaveTypes.list.title }}
      />
      <Drawer.Screen
        name="OvertimeTypes"
        component={OvertimeTypes}
        options={{ title: dictionary.hr.overtimeTypes.list.title }}
      />
      <Drawer.Screen
        name="PublicHolidays"
        component={PublicHolidays}
        options={{ title: dictionary.hr.publicHolidays.title }}
      />
      <Drawer.Screen
        name="Designations"
        component={Designations}
        options={{ title: dictionary.hr.designations.list.title }}
      />
      <Drawer.Screen
        name="Departments"
        component={Departments}
        options={{ title: dictionary.hr.departments.list.title }}
      />
      <Drawer.Screen
        name="Stakeholders"
        component={Stakeholders}
        options={{ title: dictionary.masters.stakeholders.title }}
      />
      <Drawer.Screen
        name="StakeholderGroups"
        component={StakeholderGroups}
        options={{ title: dictionary.masters.stakeholderGroups.title }}
      />
      <Drawer.Screen
        name="CostCenters"
        component={CostCenters}
        options={{ title: dictionary.masters.costCenters.title }}
      />
      <Drawer.Screen
        name="Requisitions"
        component={RequisitionsScreen}
        options={{ title: dictionary.processApproval.requisitions }}
      />
      <Drawer.Screen
        name="RequisitionDetails"
        component={RequisitionDetailsScreen}
        options={{ title: dictionary.processApproval.details }}
      />
      <Drawer.Screen
        name="ApprovedRequisitions"
        component={ApprovedRequisitionsScreen}
        options={{ title: dictionary.approvedRequisitions.title }}
      />
      <Drawer.Screen
        name="ApprovedPurchases"
        component={ApprovedRequisitionsScreen}
        options={{ title: menuLabel('approvedPurchases', language) }}
      />
      <Drawer.Screen
        name="ApprovedPayments"
        component={ApprovedRequisitionsScreen}
        options={{ title: menuLabel('approvedPayments', language) }}
      />
      <Drawer.Screen
        name="ApprovedRequisitionDetails"
        component={ApprovedRequisitionDetailsScreen}
        options={{ title: dictionary.approvedRequisitions.details }}
      />
      <Drawer.Screen
        name="Retirements"
        component={RetirementsScreen}
        options={{ title: dictionary.retirements.title }}
      />
      <Drawer.Screen
        name="ApprovalChains"
        component={ApprovalChains}
        options={{ title: dictionary.approvalChains.title }}
      />
      <Drawer.Screen
        name="RetirementDetails"
        component={RetirementDetailsScreen}
        options={{ title: dictionary.retirements.details }}
      />
      <Drawer.Screen
        name="AssetRegister"
        component={AssetRegister}
        options={{ title: menuLabel('assetRegister', language) }}
      />
      <Drawer.Screen
        name="DepreciationRuns"
        component={DepreciationRuns}
        options={{ title: menuLabel('depreciationRuns', language) }}
      />
      <Drawer.Screen
        name="AssetReports"
        component={AssetReports}
        options={{ title: menuLabel('reports', language) }}
      />
      <Drawer.Screen
        name="AssetGlMappings"
        component={AssetGlMappings}
        options={{ title: menuLabel('glMappings', language) }}
      />
      <Drawer.Screen
        name="AssetBookings"
        component={AssetBookings}
        options={{ title: menuLabel('assetBookings', language) }}
      />
      <Drawer.Screen
        name="FilesShelf"
        component={FilesShelf}
        options={{ title: menuLabel('filesShelf', language) }}
      />
      <Drawer.Screen
        name="AuditTrail"
        component={AuditTrail}
        options={{ title: menuLabel('auditTrail', language) }}
      />
      <Drawer.Screen
        name="AccessControlReports"
        component={AccessControlReports}
        options={{ title: menuLabel('accessControlReports', language) }}
      />
      <Drawer.Screen name="Sms" component={Sms} options={{ title: menuLabel('sms', language) }} />
    </Drawer.Navigator>
  );
}
