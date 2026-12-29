import { useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { myHrProfileApi } from '../../../api/modules/humanResources/myHr/profile/services';
import { useAuth } from '../../../auth/AuthProvider';

export const isNotLinkedError = (error: unknown) =>
  isAxiosError(error) && error.response?.status === 404;

// Web key ['showMyHr'] is shared by Profile.tsx (to decide whether the "My Hr" tab exists)
// and MyHr.tsx; mobile scopes it to the organization because /me/employee depends on it.
export function useMyHrProfile(enabled = true) {
  const { authUser, authOrganization } = useAuth();
  const organizationId = authOrganization?.organization?.id;
  return useQuery({
    queryKey: ['myHr', organizationId, 'profile'],
    queryFn: myHrProfileApi.profile,
    enabled: enabled && !!authUser && !!organizationId,
    // A 404 means "not linked to an employee"; retrying cannot change that.
    retry: (failureCount, error) => !isNotLinkedError(error) && failureCount < 2,
  });
}
