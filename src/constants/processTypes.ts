// Port of live-repo utilities/constants/processTypes.ts.
export const PROCESS_TYPES = [
  'PURCHASE',
  'PAYMENT',
  'IMPREST',
  // 'MATERIAL', // Disabled on web pending reassessment/improvement of the feature.
  'IMPREST RETIREMENT',
  'LEAVE REQUEST',
  'PAYROLL',
  'LOAN',
  'SUBCONTRACT CERTIFICATE',
  'PROJECT PAYMENT CLAIM',
  'STOCK ADJUSTMENT',
];

// Process types gated behind module subscriptions.
const HUMAN_RESOURCES_PROCESS_TYPES = ['LEAVE REQUEST', 'PAYROLL', 'LOAN'];
const PROJECT_MANAGEMENT_PROCESS_TYPES = ['SUBCONTRACT CERTIFICATE', 'PROJECT PAYMENT CLAIM'];
const PROCUREMENT_AND_SUPPLY_PROCESS_TYPES = ['STOCK ADJUSTMENT'];

export const getProcessTypes = (
  hasHumanResourcesModule: boolean,
  hasProjectManagementModule = true,
  hasProcurementAndSupplyModule = true
) =>
  PROCESS_TYPES.filter((type) => {
    if (HUMAN_RESOURCES_PROCESS_TYPES.includes(type)) return hasHumanResourcesModule;
    if (PROJECT_MANAGEMENT_PROCESS_TYPES.includes(type)) return hasProjectManagementModule;
    if (PROCUREMENT_AND_SUPPLY_PROCESS_TYPES.includes(type)) return hasProcurementAndSupplyModule;
    return true;
  });

// Process types whose approval chains are scoped to a department instead of a cost center
// (kept in sync with the backend ApprovalChainController::validator()).
export const DEPARTMENT_SCOPABLE_PROCESS_TYPES = ['LEAVE REQUEST', 'LOAN'];
