import { useQuery } from '@tanstack/react-query';
import { orgChartApi } from '../../../api/modules/humanResources/orgChart/services';
import { useAuth } from '../../../auth/AuthProvider';

// Port of live-repo orgChart/EmployeeOrgChartProvider.tsx: the context only wrapped this
// single query, so mobile exposes it as a hook.
export function useEmployeeOrgChart() {
  const { authOrganization } = useAuth();
  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['humanResources', authOrganization?.organization.id, 'orgChart'],
    queryFn: () => orgChartApi.get(),
  });

  return {
    refetchOrgChart: refetch,
    orgChart: data?.data,
    isLoading,
    isFetching,
  };
}
