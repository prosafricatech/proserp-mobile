import React, { useState } from 'react';
import {
  leaveRequestsApi,
  type LeaveRequest,
} from '../../../api/modules/humanResources/leaveRequests/services';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import type { ProsRqPageRequest } from '../../../components/list/ProsRqList/types';
import { PERMISSIONS } from '../../../constants/permissions';
import { language } from '../../../i18n';
import { menuLabel } from '../../../i18n/menu';
import RequisitionsWaitingForSelector from '../../processApproval/requisitions/RequisitionsWaitingForSelector';
import LeaveRequestActionTail from './LeaveRequestActionTail';
import LeaveRequestsListItem from './LeaveRequestsListItem';

type Filters = { next_approval_role_id: number | null };
const emptyFilters: Filters = { next_approval_role_id: null };

// Port of live-repo employees/profile/leaveRequests/LeaveRequests.tsx. Used by the HR and
// Process Approval menus, and (with employeeId) inside an employee's profile.
export function LeaveRequests({ employeeId }: { employeeId?: number }) {
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const fetchPage = (params: ProsRqPageRequest<Filters>) =>
    leaveRequestsApi.list({ ...params, employee_id: employeeId });

  return (
    <ProsRqList<LeaveRequest, Filters>
      title={employeeId ? '' : menuLabel('leaveRequests', language)}
      queryKey={[
        'humanResources',
        authOrganization?.organization.id,
        'leaveRequests',
        { employeeId },
      ]}
      fetchPage={fetchPage}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={setFilters}
      actionTail={
        checkOrganizationPermission(PERMISSIONS.LEAVE_REQUESTS_CREATE) ? (
          <LeaveRequestActionTail employeeId={employeeId} />
        ) : undefined
      }
      toolbar={
        <RequisitionsWaitingForSelector
          value={filters.next_approval_role_id}
          onChange={(next_approval_role_id) => setFilters({ next_approval_role_id })}
        />
      }
      renderItem={(leaveRequest) => <LeaveRequestsListItem leaveRequest={leaveRequest} />}
      keyExtractor={(leaveRequest) => String(leaveRequest.id)}
      pageSize={10}
    />
  );
}
