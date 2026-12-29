import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../../auth/AuthProvider';
import {
  EMPTY_PENDING_APPROVALS,
  pendingApprovalsApi,
} from '../../../api/modules/processApproval/pendingApprovals/services';

export const pendingApprovalCountsKey = (organizationId?: number | string) => [
  'processApproval',
  organizationId,
  'pendingApprovalCounts',
];

// Shared by the drawer's Process Approval badges and the notification bell total; one query
// key, so one request serves both. Same polling as web: every minute, stale after 30 seconds.
export const usePendingApprovalCounts = (enabled = true) => {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;

  const { data } = useQuery({
    queryKey: pendingApprovalCountsKey(organizationId),
    queryFn: pendingApprovalsApi.counts,
    enabled: enabled && !!organizationId,
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

  return data ?? EMPTY_PENDING_APPROVALS;
};
