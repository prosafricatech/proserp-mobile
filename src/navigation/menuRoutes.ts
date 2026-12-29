import { CommonActions, type NavigationProp, type ParamListBase } from '@react-navigation/native';
import { language } from '../i18n';
import { menuLabel } from '../i18n/menu';
import type { DrawerParamList } from './AppDrawer';
import type { MenuNode } from './moduleRegistry';

// The drawer screen behind each ported menu item, keyed by menu item ID (moduleRegistry).
// A menu item that is not listed here opens "Coming soon". The drawer and the dashboard links
// both go through openMenuNode, so a newly ported screen only needs a line here.
export const MENU_ROUTES: Readonly<Record<string, keyof DrawerParamList>> = {
  // Masters
  currencies: 'Currencies',
  measurementUnits: 'MeasurementUnits',
  banks: 'Banks',
  stakeholdersList: 'Stakeholders',
  stakeholderGroups: 'StakeholderGroups',
  costCenters: 'CostCenters',
  approvalChains: 'ApprovalChains',
  // Process approval
  requisitions: 'Requisitions',
  approvals: 'ApprovedRequisitions',
  approvedPurchases: 'ApprovedPurchases',
  retirements: 'Retirements',
  // Human resources and payroll
  employees: 'Employees',
  attendance: 'EmployeesAttendance',
  orgChart: 'EmployeeOrgChart',
  hrDashboard: 'HrDashboard',
  hrReports: 'HumanResourcesReports',
  leaveRequests: 'LeaveRequests',
  paLeaveRequests: 'LeaveRequests',
  loanRequests: 'LoanRequests',
  paLoanRequests: 'LoanRequests',
  approvedLoans: 'ApprovedLoans',
  payrollPeriods: 'PayrollPeriods',
  payrollRuns: 'PayrollRuns',
  paPayrollRuns: 'PayrollApprovals',
  approvedPayrollRuns: 'ApprovedPayrollRuns',
  payeTaxBands: 'PayeTaxBands',
  allowanceTypes: 'AllowanceTypes',
  deductionTypes: 'DeductionTypes',
  employerContributionTypes: 'EmployerContributionTypes',
  leaveTypes: 'LeaveTypes',
  overtimeTypes: 'OvertimeTypes',
  publicHolidays: 'PublicHolidays',
  designations: 'Designations',
  departments: 'Departments',
  // Procurement and supply
  products: 'Products',
  productCategories: 'ProductCategories',
  stores: 'Stores',
  purchases: 'PurchaseOrders',
  consumptions: 'InventoryConsumptions',
  rfqs: 'Rfqs',
  procurementReports: 'ProcurementReports',
  // Point of sale
  salesCounter: 'SalesCounter',
  proformas: 'ProformaInvoices',
  posReports: 'PosReports',
  outlets: 'Outlets',
  posPriceLists: 'PriceLists',
  posSettings: 'PosSettings',
  // Fuel stations
  salesShifts: 'FuelSalesShifts',
  dippings: 'FuelDippings',
  fuelReports: 'FuelReports',
  stations: 'FuelStations',
  fuelPriceLists: 'FuelPriceLists',
  // Manufacturing
  productionBatches: 'ProductionBatches',
  manufacturingReports: 'ManufacturingReports',
  boms: 'BillOfMaterials',
  // Project management
  projects: 'Projects',
  subcontractCertificates: 'ApprovedSubcontractCertificates',
  projectPaymentClaims: 'ApprovedProjectPaymentClaims',
  projectReports: 'ProjectReports',
  projectCategories: 'ProjectCategories',
  // Bio Farming
  bioDashboard: 'BioDashboard',
  bioBatches: 'BioBatches',
  feedingRound: 'BioFeedingRecords',
  mortalityRound: 'BioMortalityRecords',
  weightsRound: 'BioWeightRecords',
  costsRound: 'BioCostRecords',
  harvestRound: 'BioHarvestRecords',
  produceRound: 'BioProduceRecords',
  measurementsRound: 'BioMeasurementRecords',
  activitiesRound: 'BioActivityRecords',
  bioReports: 'BioReports',
  farms: 'BioFarms',
  unitGroups: 'BioUnitGroups',
  productionUnits: 'BioProductionUnits',
  speciesTemplates: 'BioSpeciesTemplates',
  measurementParameters: 'BioMeasurementParameters',
  // Accounts and finance
  approvedPayments: 'ApprovedPayments',
  transactions: 'Transactions',
  recurringTransactions: 'RecurringTransactions',
  bankReconciliation: 'BankReconciliation',
  supplierBills: 'SupplierBills',
  customerInvoices: 'CustomerInvoices',
  accountsReports: 'AccountsReports',
  budgets: 'Budgets',
  ledgerGroups: 'LedgerGroups',
  ledgers: 'Ledgers',
  userLedgers: 'UserLedgers',
  // Assets and asset bookings
  assetRegister: 'AssetRegister',
  depreciationRuns: 'DepreciationRuns',
  assetReports: 'AssetReports',
  assetGlMappings: 'AssetGlMappings',
  bookings: 'AssetBookings',
  // Tools, Masters and SMS
  filesShelf: 'FilesShelf',
  auditTrail: 'AuditTrail',
  accessControlReports: 'AccessControlReports',
  smsOverview: 'Sms',
};

// What openMenuNode needs from a navigation object; the drawer content props and
// useNavigation() both provide it.
type MenuNavigation = Pick<NavigationProp<ParamListBase>, 'dispatch' | 'getParent'>;

// Opens a menu item the way the drawer does: its screen when ported, otherwise "Coming soon".
export function openMenuNode(navigation: MenuNavigation, node: MenuNode) {
  if (node.screen === 'Dashboard') {
    navigation.dispatch(CommonActions.navigate({ name: 'Dashboard' }));
    return;
  }
  // Organizations and Invitations live on the root stack, outside the drawer.
  if (node.screen === 'Organizations' || node.screen === 'Invitations') {
    navigation.getParent()?.dispatch(CommonActions.navigate({ name: node.screen }));
    return;
  }
  const route = MENU_ROUTES[node.id];
  navigation.dispatch(
    route
      ? CommonActions.navigate({ name: route })
      : CommonActions.navigate({
          name: 'ComingSoon',
          params: { id: node.id, title: menuLabel(node.labelKey, language), path: node.path },
        })
  );
}
