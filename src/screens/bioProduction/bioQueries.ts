// Port of the query keys live-repo bioProduction screens write inline: one factory for every
// Bio Farming key, all under ['bioProduction', organizationId, ...]. Lists rendered by
// ProsRqList pass a `list` key as `queryKey`; ProsRqList appends { keyword, filters } itself.
// A call without its trailing arguments is the prefix of the longer keys, so it invalidates
// them all: bioKeys.batches.inputs(org) is every batch's inputs, inputs(org, id) one batch's.
// Saved on the device (persistedQuery, see shared/bioReferenceQueries.ts): farms.active,
// unitGroups.options, productionUnits.farmUnits, measurementParameters.options and
// rounds.batches. Nothing else is persisted.
//
// Web key → mobile key:
// - ['bioFarms'] farms.list · ['bioFarmOptions'] farms.options · ['bioActiveFarms']
//   farms.active · ['bioFarm', id] farms.detail · ['bioFarmInputCategories']
//   farms.inputCategories · localStorage bioFarm:{userId} → farms.remembered (FarmFirstPage).
// - ['bioUnitGroups'] unitGroups.list · ['bioUnitGroupOptions', farmId, status]
//   unitGroups.options.
// - ['bioProductionUnits'] productionUnits.list · ['bioFarmUnits', farmId]
//   productionUnits.farmUnits · ['bioUnitEnvironment', unitId, days] productionUnits.environment.
// - ['bioMeasurementParameters'] measurementParameters.list · ['bioMeasurementParameterOptions']
//   measurementParameters.options.
// - ['bioSpeciesTemplates'] speciesTemplates.list · ['bioSpeciesTemplateOptions']
//   speciesTemplates.options · ['bioSpeciesTemplateStages'] speciesTemplates.stages ·
//   ['bioSpeciesTemplate', id] and ['bioSpeciesTemplate', id, 'products'] are one key,
//   speciesTemplates.detail (same request, same answer).
// - ['bioBatches'] batches.list · ['bioBatch', id] batches.detail · ['bioBatchInputs',
//   'bioBatchExpenses', 'bioBatchMortalities', 'bioBatchProduce', id, { ...filters, page, limit }]
//   batches.inputs / expenses / mortalities / produce · ['bioBatchSummary', id] batches.summary ·
//   ['bioWriteOffPreview', id] batches.writeOffPreview · ['bioBatchWeightChecks', id, count]
//   batches.weightChecks · ['bioBatchMeasurementTrend', id, parameterId] batches.measurementTrend ·
//   ['bioBatchMergeTargets', id] batches.mergeTargets · ['bioBatchMergePreview', params]
//   batches.mergePreview · ['bioProduceCost', id, date] batches.produceCost · ['bioFeedGuide', id,
//   quantity] batches.feedGuide · ['bioWeightCheck', id, grams, date, size, sampleId]
//   batches.weightCheck.
// - [`bioDailyRecords-${mode}`] rounds.list(mode) · ['bioDailyRecord', id] rounds.detail ·
//   ['bioDailyRecord', id, 'edit'] rounds.editDetail · ['bioRoundBatches', farmId, kind,
//   productId] rounds.batches · localStorage bio-measure-parameters-{farmId} →
//   rounds.rememberedParameters (MeasurementForm).
// - ['bioStock', productId, storeId, costCenterId, unitId, date] stock ·
//   ['bioFeedProjection', scope, days] feedProjection · ['bioDashboard', params] dashboard.data ·
//   ['bioDashboardTrend', metric, by, params] dashboard.trend · ['bioReport', id, filters]
//   reports.report · ['currencies'] (useBioMoney) is the shared currencyKeys.options(org)
//   (masters/currencies/currencyQueries).
//
// Invalidations (web lists; "mobile" marks where a wider prefix is used on purpose):
// - Any batch action (web useBatchAction) and the batch page's refresh after a row delete:
//   batchActionKeys(org, id) = batches.detail(id), inputs(id), expenses(id), mortalities(id),
//   produce(id), summary(id), writeOffPreview(id) and batches.list.
// - BatchForm save, batch delete: batches.list.
// - RoundForm save (feeding, mortality, weighing, cost, harvest, produce): rounds.list(mode),
//   rounds.detail(), batches.produce(), rounds.batches(), stock(), batches.list,
//   batches.detail(), batches.inputs(), batches.mortalities().
// - MeasurementForm save: rounds.list('measurement'), rounds.detail(),
//   productionUnits.environment(), batches.summary().
// - ActivityForm save: rounds.list('activity'), rounds.detail(), rounds.batches(),
//   batches.summary(), dashboard.data().
// - Daily record delete (RoundListItem): rounds.list(mode), batches.detail(), batches.list,
//   batches.inputs(), batches.mortalities(), batches.summary(), dashboard.data().
// - FarmForm save: farms.list, farms.options, farms.detail() (mobile: farms.all, so the
//   offline farms.active and farms.inputCategories refresh too).
// - UnitGroupForm save: unitGroups.list, unitGroups.options(), productionUnits.list
//   (unitGroups.all covers the first two).
// - ProductionUnitForm save: productionUnits.list, farms.list, unitGroups.list (mobile:
//   productionUnits.all, so the offline farmUnits refresh too).
// - BulkUnitsForm save, move to group: productionUnits.list, unitGroups.list (mobile:
//   productionUnits.all).
// - ParameterForm save: measurementParameters.all (list and options).
// - SpeciesTemplateForm save: speciesTemplates.list (mobile: speciesTemplates.all, so options,
//   stages and the template's detail refresh too).
// - A master row delete (web BioItemActions): that master's list.

import type { QueryKey } from '@tanstack/react-query';
import type { RoundMode } from '../../api/modules/bioProduction/types';

type OrganizationId = number | string | undefined;
type Id = number | string | null | undefined;

// The key up to the first part not given (undefined), so shorter calls are prefixes.
const key = (base: QueryKey, ...parts: unknown[]): QueryKey => {
  const end = parts.indexOf(undefined);
  return [...base, ...(end === -1 ? parts : parts.slice(0, end))];
};

const root = (organizationId: OrganizationId) => ['bioProduction', organizationId];
const farmsRoot = (organizationId: OrganizationId) => [...root(organizationId), 'farms'];
const unitGroupsRoot = (organizationId: OrganizationId) => [...root(organizationId), 'unitGroups'];
const unitsRoot = (organizationId: OrganizationId) => [...root(organizationId), 'productionUnits'];
const parametersRoot = (organizationId: OrganizationId) => [
  ...root(organizationId),
  'measurementParameters',
];
const templatesRoot = (organizationId: OrganizationId) => [
  ...root(organizationId),
  'speciesTemplates',
];
const batchesRoot = (organizationId: OrganizationId) => [...root(organizationId), 'batches'];
const roundsRoot = (organizationId: OrganizationId) => [...root(organizationId), 'rounds'];
const dashboardRoot = (organizationId: OrganizationId) => [...root(organizationId), 'dashboard'];
const reportsRoot = (organizationId: OrganizationId) => [...root(organizationId), 'reports'];

/** The open batches a daily record is entered against: every batch, bearer batches, or due activities. */
export type RoundBatchesKind = 'all' | 'produce' | 'activity';

export const bioKeys = {
  all: root,

  farms: {
    all: farmsRoot,
    list: (organizationId: OrganizationId) => [...farmsRoot(organizationId), 'list'],
    /** Every farm (limit 500), for the masters' farm pickers and the report filter. */
    options: (organizationId: OrganizationId) => [...farmsRoot(organizationId), 'options'],
    /** Active farms (limit 500): FarmFirstPage and the dashboard. Persisted. */
    active: (organizationId: OrganizationId) => [...farmsRoot(organizationId), 'active'],
    detail: (organizationId: OrganizationId, id?: Id) =>
      key(farmsRoot(organizationId), 'detail', id),
    inputCategories: (organizationId: OrganizationId) => [
      ...farmsRoot(organizationId),
      'inputCategories',
    ],
    /** The farm last chosen by this user (AsyncStorage bioFarm:{userId}). */
    remembered: (organizationId: OrganizationId, userId?: Id) =>
      key(farmsRoot(organizationId), 'remembered', userId ?? null),
  },

  unitGroups: {
    all: unitGroupsRoot,
    list: (organizationId: OrganizationId) => [...unitGroupsRoot(organizationId), 'list'],
    /** A farm's groups (limit 1000); farmId null is every farm's. Persisted. */
    options: (organizationId: OrganizationId, farmId?: Id, status?: string | null) =>
      key(unitGroupsRoot(organizationId), 'options', farmId, status),
  },

  productionUnits: {
    all: unitsRoot,
    list: (organizationId: OrganizationId) => [...unitsRoot(organizationId), 'list'],
    /** A farm's active units (limit 2000). Persisted. */
    farmUnits: (organizationId: OrganizationId, farmId?: Id) =>
      key(unitsRoot(organizationId), 'farmUnits', farmId),
    environment: (organizationId: OrganizationId, unitId?: Id, days?: number) =>
      key(unitsRoot(organizationId), 'environment', unitId, days),
  },

  measurementParameters: {
    all: parametersRoot,
    list: (organizationId: OrganizationId) => [...parametersRoot(organizationId), 'list'],
    /** Active parameters (limit 500). Persisted. */
    options: (organizationId: OrganizationId) => [...parametersRoot(organizationId), 'options'],
  },

  speciesTemplates: {
    all: templatesRoot,
    list: (organizationId: OrganizationId) => [...templatesRoot(organizationId), 'list'],
    /** Active templates (limit 500). */
    options: (organizationId: OrganizationId) => [...templatesRoot(organizationId), 'options'],
    /** Every template (limit 1000), for the batches list's stage filter. */
    stages: (organizationId: OrganizationId) => [...templatesRoot(organizationId), 'stages'],
    detail: (organizationId: OrganizationId, id?: Id) =>
      key(templatesRoot(organizationId), 'detail', id),
  },

  batches: {
    all: batchesRoot,
    list: (organizationId: OrganizationId) => [...batchesRoot(organizationId), 'list'],
    detail: (organizationId: OrganizationId, id?: Id) =>
      key(batchesRoot(organizationId), 'detail', id),
    inputs: (organizationId: OrganizationId, id?: Id, params?: Record<string, unknown>) =>
      key(batchesRoot(organizationId), 'inputs', id, params),
    expenses: (organizationId: OrganizationId, id?: Id, params?: Record<string, unknown>) =>
      key(batchesRoot(organizationId), 'expenses', id, params),
    mortalities: (organizationId: OrganizationId, id?: Id, params?: Record<string, unknown>) =>
      key(batchesRoot(organizationId), 'mortalities', id, params),
    produce: (organizationId: OrganizationId, id?: Id, params?: Record<string, unknown>) =>
      key(batchesRoot(organizationId), 'produce', id, params),
    summary: (organizationId: OrganizationId, id?: Id) =>
      key(batchesRoot(organizationId), 'summary', id),
    writeOffPreview: (organizationId: OrganizationId, id?: Id) =>
      key(batchesRoot(organizationId), 'writeOffPreview', id),
    weightChecks: (organizationId: OrganizationId, id?: Id, count?: number) =>
      key(batchesRoot(organizationId), 'weightChecks', id, count),
    measurementTrend: (organizationId: OrganizationId, id?: Id, parameterId?: Id) =>
      key(batchesRoot(organizationId), 'measurementTrend', id, parameterId),
    mergeTargets: (organizationId: OrganizationId, id?: Id) =>
      key(batchesRoot(organizationId), 'mergeTargets', id),
    mergePreview: (organizationId: OrganizationId, params?: Record<string, unknown>) =>
      key(batchesRoot(organizationId), 'mergePreview', params),
    produceCost: (organizationId: OrganizationId, id?: Id, date?: string) =>
      key(batchesRoot(organizationId), 'produceCost', id, date),
    feedGuide: (organizationId: OrganizationId, id?: Id, quantity?: number) =>
      key(batchesRoot(organizationId), 'feedGuide', id, quantity),
    /** WeightCheckHint: { batchId, grams, date, sampleSize, sampleId }. */
    weightCheck: (organizationId: OrganizationId, params?: Record<string, unknown>) =>
      key(batchesRoot(organizationId), 'weightCheck', params),
  },

  rounds: {
    all: roundsRoot,
    list: (organizationId: OrganizationId, mode?: RoundMode) =>
      key(roundsRoot(organizationId), 'list', mode),
    detail: (organizationId: OrganizationId, id?: Id) =>
      key(roundsRoot(organizationId), 'detail', id),
    /** A record loaded for its edit form (web gcTime 0). */
    editDetail: (organizationId: OrganizationId, id: Id) => [
      ...roundsRoot(organizationId),
      'detail',
      id,
      'edit',
    ],
    /** A farm's open batches; productId null for none ('activity' takes none). Persisted. */
    batches: (
      organizationId: OrganizationId,
      farmId?: Id,
      kind?: RoundBatchesKind,
      productId?: Id
    ) => key(roundsRoot(organizationId), 'batches', farmId, kind, productId),
    /** The parameters last measured on a farm (AsyncStorage bio-measure-parameters-{farmId}). */
    rememberedParameters: (organizationId: OrganizationId, farmId?: Id) =>
      key(roundsRoot(organizationId), 'rememberedParameters', farmId),
  },

  /** useAvailableStock: { productId, storeId, costCenterId, unitId, date }. */
  stock: (organizationId: OrganizationId, params?: Record<string, unknown>) =>
    key([...root(organizationId), 'stock'], params),

  feedProjection: (organizationId: OrganizationId, scope?: string, days?: number | 'cycle') =>
    key([...root(organizationId), 'feedProjection'], scope, days),

  dashboard: {
    all: dashboardRoot,
    data: (organizationId: OrganizationId, params?: Record<string, unknown>) =>
      key(dashboardRoot(organizationId), 'data', params),
    trend: (
      organizationId: OrganizationId,
      metric?: string,
      by?: string,
      params?: Record<string, unknown>
    ) => key(dashboardRoot(organizationId), 'trend', metric, by, params),
  },

  reports: {
    all: reportsRoot,
    report: (organizationId: OrganizationId, id?: string, filters?: Record<string, unknown>) =>
      key(reportsRoot(organizationId), 'report', id, filters),
  },
};

/** What every batch action refreshes (web useBatchAction and BatchDetail's refresh). */
export const batchActionKeys = (organizationId: OrganizationId, batchId: Id): QueryKey[] => [
  bioKeys.batches.detail(organizationId, batchId),
  bioKeys.batches.inputs(organizationId, batchId),
  bioKeys.batches.expenses(organizationId, batchId),
  bioKeys.batches.mortalities(organizationId, batchId),
  bioKeys.batches.produce(organizationId, batchId),
  bioKeys.batches.summary(organizationId, batchId),
  bioKeys.batches.writeOffPreview(organizationId, batchId),
  bioKeys.batches.list(organizationId),
];
