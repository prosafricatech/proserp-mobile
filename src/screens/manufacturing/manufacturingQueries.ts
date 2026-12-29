// Port of the query keys live-repo production screens write inline: one factory for every
// Manufacturing key, all under ['manufacturing', organizationId, ...]. Lists rendered by
// ProsRqList pass a `list` key as `queryKey`; ProsRqList appends { keyword, filters } itself.
// A call without its trailing arguments is the prefix of the longer keys, so it invalidates
// them all: mfgKeys.productionBatches.detail(org) is every batch's details, detail(org, id) one
// batch's. Manufacturing is online only: nothing here is saved on the device (no persistedQuery).
//
// Web key → mobile key:
// - ['userWorkCenters', { userId, type: 'work center' }] (the batches page picker and the
//   reports' work center filter) → userWorkCenters(org, userId).
// - 'productionBatches' (the batches list; params keyword, work_center_id) →
//   productionBatches.list(org, workCenterId) · ['showBatchDetails', id] (View, Edit) →
//   productionBatches.detail(org, id).
// - Imperative calls of the batch form, which web does not cache: expensesManifest (the Other
//   expenses "Fetch") → productionBatches.expensesManifest(org, params); getStoreBalances (the
//   inventory inputs' available and current balance) → productionBatches.storeBalances(org,
//   params). Use them with useQuery or queryClient.fetchQuery; read fresh (staleTime 0), as web
//   asks the server each time.
// - 'billOfMaterials' (the BOMs list; param keyword) → billOfMaterials.list(org) ·
//   ['bomsOptions'] (the "Use BOM" picker) → billOfMaterials.options(org) ·
//   ['billOfMaterialDetails', { id }] (View, Edit), and the imperative billOfMaterialDetails(id)
//   of "Use BOM" → billOfMaterials.detail(org, id).
// - The reports (imperative on web: getOutputReport and getCostReport run on "Generate") →
//   reports.output(org, params) and reports.cost(org, params). Generate must fetch again even
//   when the filters did not change, as web does.
//
// Invalidations (web lists; "mobile" marks additions on purpose):
// - Batch save, both forms (Initiate / Close; web ['productionBatches']):
//   productionBatches.list(org), plus productionBatches.detail(org, id) (mobile: the drawer keeps
//   screens mounted, and web reads the details fresh on every View and Edit).
// - Batch delete (web ['productionBatches']): productionBatches.list(org), plus
//   productionBatches.detail(org, id) (mobile).
// - Inventory consumption delete in the edit form (web ['showBatchDetails'], every batch's
//   details): productionBatches.detail(org); the open form then shows the reloaded batch.
// - BOM save and BOM delete (web ['billOfMaterials']): billOfMaterials.list(org), plus
//   billOfMaterials.detail(org, id) and billOfMaterials.options(org) (mobile: web reads both
//   fresh on every open, and "Use BOM" offers the options).
// - Nothing invalidates userWorkCenters on web.

import type { QueryKey } from '@tanstack/react-query';
import type {
  ExpensesManifestParams,
  ProductionCostReportParams,
  ProductionOutputReportParams,
} from '../../api/modules/manufacturing/types';
import type { ProductStoreBalancesParams } from '../../api/modules/procurement/products/types';

type OrganizationId = number | string | undefined;
type Id = number | string | null | undefined;

// The key up to the first part not given (undefined), so shorter calls are prefixes.
const key = (base: QueryKey, ...parts: unknown[]): QueryKey => {
  const end = parts.indexOf(undefined);
  return [...base, ...(end === -1 ? parts : parts.slice(0, end))];
};

const root = (organizationId: OrganizationId) => ['manufacturing', organizationId];
const batchesRoot = (organizationId: OrganizationId) => [
  ...root(organizationId),
  'productionBatches',
];
const bomsRoot = (organizationId: OrganizationId) => [...root(organizationId), 'billOfMaterials'];
const reportsRoot = (organizationId: OrganizationId) => [...root(organizationId), 'reports'];

export const mfgKeys = {
  all: root,

  /** The user's work centers (useUserWorkCenters). Without a user, every user's. */
  userWorkCenters: (organizationId: OrganizationId, userId?: Id) =>
    key(root(organizationId), 'userWorkCenters', userId),

  productionBatches: {
    all: batchesRoot,
    /** A work center's batches list; without a work center, every work center's. */
    list: (organizationId: OrganizationId, workCenterId?: Id) =>
      key(batchesRoot(organizationId), 'list', workCenterId),
    detail: (organizationId: OrganizationId, id?: Id) =>
      key(batchesRoot(organizationId), 'detail', id),
    /** The Other expenses tab's journals for these dates and cost center. */
    expensesManifest: (organizationId: OrganizationId, params?: ExpensesManifestParams) =>
      key(batchesRoot(organizationId), 'expensesManifest', params),
    /** A product's stock in a work center store at a date (the inventory inputs' balances). */
    storeBalances: (organizationId: OrganizationId, params?: ProductStoreBalancesParams) =>
      key(batchesRoot(organizationId), 'storeBalances', params),
  },

  billOfMaterials: {
    all: bomsRoot,
    list: (organizationId: OrganizationId) => [...bomsRoot(organizationId), 'list'],
    /** Every BOM as `{ id, bomNo, product_name }` (useBomOptions). */
    options: (organizationId: OrganizationId) => [...bomsRoot(organizationId), 'options'],
    /** A BOM with its items and alternatives (useBomDetails). */
    detail: (organizationId: OrganizationId, id?: Id) =>
      key(bomsRoot(organizationId), 'detail', id),
  },

  reports: {
    all: reportsRoot,
    output: (organizationId: OrganizationId, params?: ProductionOutputReportParams) =>
      key(reportsRoot(organizationId), 'output', params),
    cost: (organizationId: OrganizationId, params?: ProductionCostReportParams) =>
      key(reportsRoot(organizationId), 'cost', params),
  },
};
