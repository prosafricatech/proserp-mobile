// Port of the permission grouping in live-repo organizations/profile/roles/OrganizationRoles.tsx
// (PERMISSION_MODULES and groupPermissionsByModule): a role's permissions grouped by business
// module, by the prefix before ':' in the permission name, in web's fixed order.

import type { OrganizationPermission } from '../../../../api/modules/organizations/roles/services';
import { MODULES } from '../../../../constants/modules';
import { dictionary } from '../../../../i18n';

const t = dictionary.organizationProfile.roles;

type PermissionModuleConfig = {
  key: string;
  displayName: string;
  prefixes: string[];
};

export type PermissionModuleGroup = {
  key: string;
  displayName: string;
  permissions: OrganizationPermission[];
};

// Web PERMISSION_MODULES, in web's display order. Web shows the module names (MODULES values)
// as they are.
const PERMISSION_MODULES: PermissionModuleConfig[] = [
  {
    key: 'accounts_and_finance',
    displayName: MODULES.ACCOUNTS_AND_FINANCE,
    prefixes: [
      'Accounts',
      'AccountsMasters',
      'AccountsTransactions',
      'BankReconciliation',
      'CostCenters',
      'FundTransfers',
      'JournalVouchers',
      'Payments',
      'Receipts',
      'RecurringTransactions',
      'Budgets',
    ],
  },
  {
    key: 'asset_register',
    displayName: MODULES.ASSET_REGISTER,
    prefixes: ['Assets'],
  },
  {
    key: 'asset_bookings',
    displayName: MODULES.ASSET_BOOKINGS,
    prefixes: ['AssetBookings'],
  },
  {
    key: 'process_approval',
    displayName: MODULES.PROCESS_APPROVAL,
    prefixes: [
      'Approvals',
      'ApprovalChains',
      'ApprovedRequisitions',
      'ImprestRetirements',
      'ImprestRetirementApprovals',
      'Requisitions',
      'RequisitionApprovals',
    ],
  },
  {
    key: 'point_of_sale',
    displayName: MODULES.POINT_OF_SALE,
    prefixes: ['Outlets', 'POS', 'PriceLists', 'ProformaInvoices', 'Sales', 'SalesDispatch'],
  },
  {
    key: 'fuel_station',
    displayName: MODULES.FUEL_STATION,
    prefixes: ['FuelSalesShifts', 'FuelStations'],
  },
  {
    key: 'procurement_and_supply',
    displayName: MODULES.PROCUREMENT_AND_SUPPLY,
    prefixes: [
      'InventoryConsumptions',
      'InventoryTransfers',
      'ProductCategories',
      'Products',
      'Purchases',
      'StockAdjustments',
      'Store',
      'Stores',
      'RFQs',
      'SupplierBills',
    ],
  },
  {
    key: 'manufacturing_and_processing',
    displayName: MODULES.MANUFACTURING_AND_PROCESSING,
    prefixes: ['BOM', 'ManufacturingOrders', 'ProductionBatches', 'WorkCenters'],
  },
  {
    key: 'bio_production',
    displayName: MODULES.BIO_PRODUCTION,
    prefixes: [
      'BioDashboard',
      'BioFarms',
      'BioProductionUnits',
      'BioUnitGroups',
      'BioSpeciesTemplates',
      'BioMeasurementParameters',
      'BioBatches',
      'BioRecords',
      'BioReports',
    ],
  },
  {
    key: 'project_management',
    displayName: MODULES.PROJECT_MANAGEMENT,
    prefixes: [
      'ProjectCategories',
      'Projects',
      'ProjectClaims',
      'ProjectSubcontracts',
      'ProjectSubcontractCertificates',
      'ProjectPaymentClaims',
    ],
  },
  {
    key: 'human_resources',
    displayName: MODULES.HUMAN_RESOURCES,
    prefixes: [
      'Employees',
      'Payroll',
      'PayrollRuns',
      'LeaveAllocations',
      'LeaveRequests',
      'LoanRequests',
      'Loans',
      'ApprovedLoans',
      'ApprovedPayroll',
    ],
  },
  {
    key: 'sms',
    displayName: MODULES.SMS,
    prefixes: ['Sms'],
  },
  {
    key: 'shared',
    // Web hardcodes 'Shared / Organization'.
    displayName: t.permissionGroups.shared,
    prefixes: [
      'FilesShelf',
      'MeasurementUnits',
      'Organization',
      'Roles',
      'Subscriptions',
      'Users',
      'Audit',
      'Stakeholders',
      'StakeholderGroups',
    ],
  },
];

const UNCATEGORIZED = 'uncategorized';

// Web groupPermissionsByModule: the groups in web's order, then 'Uncategorized'; empty groups
// are left out and each group is sorted by name.
export function groupPermissionsByModule(
  permissions: OrganizationPermission[]
): PermissionModuleGroup[] {
  const grouped = new Map<string, OrganizationPermission[]>();

  permissions.forEach((permission) => {
    const prefix = permission.name.split(':')[0];
    const matched = PERMISSION_MODULES.find((moduleConfig) =>
      moduleConfig.prefixes.includes(prefix)
    );
    const key = matched ? matched.key : UNCATEGORIZED;
    grouped.set(key, [...(grouped.get(key) ?? []), permission]);
  });

  const ordered = [
    ...PERMISSION_MODULES.map(({ key, displayName }) => ({ key, displayName })),
    // Web hardcodes 'Uncategorized'.
    { key: UNCATEGORIZED, displayName: t.permissionGroups.uncategorized },
  ];

  return ordered
    .filter(({ key }) => (grouped.get(key)?.length ?? 0) > 0)
    .map(({ key, displayName }) => ({
      key,
      displayName,
      permissions: [...(grouped.get(key) ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
    }));
}
