import type { QueryClient } from '@tanstack/react-query';
import type { CostInsightsParams } from '../../../api/modules/pos/priceLists/services';

type OrganizationId = number | string | undefined;

// Query keys of the price list screens (web keys 'priceLists' and ['priceList', { id }]).
export const priceListKeys = {
  lists: (organizationId: OrganizationId) => ['pos', organizationId, 'priceLists', 'list'] as const,
  list: (organizationId: OrganizationId, fuelPriceLists: boolean) =>
    ['pos', organizationId, 'priceLists', 'list', { fuelPriceLists }] as const,
  detail: (organizationId: OrganizationId, id: number) =>
    ['pos', organizationId, 'priceLists', 'detail', id] as const,
  costInsights: (organizationId: OrganizationId, params: CostInsightsParams | null) =>
    ['pos', organizationId, 'priceLists', 'costInsights', params] as const,
};

// After a price list is created, updated, imported or deleted.
export function invalidatePriceLists(
  queryClient: QueryClient,
  organizationId: OrganizationId,
  id?: number
) {
  void queryClient.invalidateQueries({ queryKey: priceListKeys.lists(organizationId) });
  if (id)
    void queryClient.invalidateQueries({ queryKey: priceListKeys.detail(organizationId, id) });
}
