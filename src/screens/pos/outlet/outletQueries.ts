import type { QueryClient } from '@tanstack/react-query';
import { userOutletsQueryKey } from '../shared/useUserOutlets';

type OrganizationId = number | string | undefined;

// Query keys of the outlet screens (web keys 'Outlets' and 'projectOptions').
export const outletKeys = {
  list: (organizationId: OrganizationId) => ['pos', organizationId, 'outlets', 'list'] as const,
  projectOptions: (organizationId: OrganizationId, keyword: string) =>
    ['pos', organizationId, 'projectOptions', keyword] as const,
};

// After an outlet is saved: the outlets list, and the user's outlets that every OutletSelector
// and CounterSelector reads (GET /pos/user_outlets/{userId}).
export function invalidateOutlets(
  queryClient: QueryClient,
  organizationId: OrganizationId,
  userId: unknown
) {
  void queryClient.invalidateQueries({ queryKey: outletKeys.list(organizationId) });
  void queryClient.invalidateQueries({ queryKey: userOutletsQueryKey(organizationId, userId) });
}
