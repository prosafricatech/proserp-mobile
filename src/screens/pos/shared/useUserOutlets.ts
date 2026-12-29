import { useQuery } from '@tanstack/react-query';
import { posCounterApi } from '../../../api/modules/pos/counter/services';
import { useAuth } from '../../../auth/AuthProvider';

// Web query ['userSalesOutlets', userId] → posServices.getUserOutlets (CounterSelector and
// OutletSelector both use it). Shared so every POS screen reuses one cached list.
export function userOutletsQueryKey(organizationId: number | string | undefined, userId: unknown) {
  return ['pos', organizationId, 'userOutlets', userId];
}

export function useUserOutlets() {
  const { authUser, authOrganization } = useAuth();
  const userId = authUser?.user?.id;
  return useQuery({
    queryKey: userOutletsQueryKey(authOrganization?.organization.id, userId),
    queryFn: () => posCounterApi.userOutlets(String(userId)),
    enabled: !!userId,
  });
}
