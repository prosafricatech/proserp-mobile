import React, { useMemo } from 'react';
import {
  leaveAllocationsApi,
  type LeaveAllocation,
} from '../../../../../api/modules/humanResources/leaveAllocations/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import ProsRqList from '../../../../../components/list/ProsRqList';
import { PERMISSIONS } from '../../../../../constants/permissions';
import type { EmployeeProfileSectionProps } from '../types';
import LeaveAllocationActionTail from './LeaveAllocationActionTail';
import LeaveAllocationsListItem from './LeaveAllocationsListItem';

type Filters = { employee_id: number };

// Port of live-repo employees/profile/leaveAllocations/LeaveAllocations.tsx: the employee's
// leave allocations, searchable, 10 per page. Web's desktop column header is dropped; every row
// renders as web's own small-screen labelled card instead.
export function LeaveAllocations({ employee }: EmployeeProfileSectionProps) {
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const filters = useMemo<Filters>(() => ({ employee_id: employee.id }), [employee.id]);

  // WEB-QUIRK kept: the add button is gated by LEAVE_REQUESTS_CREATE, not LEAVE_ALLOCATIONS_CREATE.
  const canCreate = checkOrganizationPermission(PERMISSIONS.LEAVE_REQUESTS_CREATE);

  return (
    <ProsRqList<LeaveAllocation, Filters>
      title=""
      queryKey={[
        'humanResources',
        authOrganization?.organization.id,
        'leaveAllocations',
        employee.id,
      ]}
      fetchPage={leaveAllocationsApi.list}
      filters={filters}
      emptyFilters={filters}
      onFiltersChange={() => undefined}
      actionTail={canCreate ? <LeaveAllocationActionTail employeeId={employee.id} /> : undefined}
      renderItem={(leaveAllocation) => (
        <LeaveAllocationsListItem leaveAllocation={leaveAllocation} />
      )}
      keyExtractor={(leaveAllocation) => String(leaveAllocation.id)}
      pageSize={10}
    />
  );
}
