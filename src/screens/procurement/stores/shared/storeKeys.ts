// Query keys for the stores feature. Web keys: ['stores'], ['showStore'], ['storeStock'],
// ['lowStockAlerts']; mobile scopes them to the organization like the rest of procurement.
// StoreProfileProvider's show key (['procurement', org, 'stores', 'show', id]) sits under
// storesKey, so invalidating storesKey refreshes the list and every open store profile.
type OrganizationId = number | string | undefined;

export const storesKey = (organizationId: OrganizationId) => [
  'procurement',
  organizationId,
  'stores',
];

export const storesListKey = (organizationId: OrganizationId) => [
  ...storesKey(organizationId),
  'list',
];

export const storeStockKey = (organizationId: OrganizationId, storeId?: number) =>
  storeId === undefined
    ? ['procurement', organizationId, 'storeStock']
    : ['procurement', organizationId, 'storeStock', storeId];

export const lowStockThresholdsKey = (organizationId: OrganizationId, storeId?: number) =>
  storeId === undefined
    ? ['procurement', organizationId, 'lowStockThresholds']
    : ['procurement', organizationId, 'lowStockThresholds', storeId];

// Report data keyed by every filter the request sends.
export const storeReportKey = (organizationId: OrganizationId, report: string, params: unknown) => [
  'procurement',
  organizationId,
  'storeReports',
  report,
  params,
];
