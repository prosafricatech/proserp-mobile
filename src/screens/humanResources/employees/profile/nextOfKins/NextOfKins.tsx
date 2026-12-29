import React, { useMemo } from 'react';
import {
  nextOfKinsApi,
  type NextOfKin,
} from '../../../../../api/modules/humanResources/nextOfKins/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import ProsRqList from '../../../../../components/list/ProsRqList';
import type { EmployeeProfileSectionProps } from '../types';
import NextOfKinActionTail from './NextOfKinActionTail';
import NextOfKinsListItem from './NextOfKinsListItem';

type Filters = { employee_id: number };

// Port of live-repo employees/profile/nextOfKins/NextOfKins.tsx: the employee's next of kins,
// searchable, 10 per page, with an add button beside the search (no permission gate on web).
export function NextOfKins({ employee }: EmployeeProfileSectionProps) {
  const { authOrganization } = useAuth();
  const filters = useMemo<Filters>(() => ({ employee_id: employee.id }), [employee.id]);

  return (
    <ProsRqList<NextOfKin, Filters>
      title=""
      queryKey={[
        'humanResources',
        authOrganization?.organization.id,
        'employeeNextOfKins',
        employee.id,
      ]}
      fetchPage={nextOfKinsApi.list}
      filters={filters}
      emptyFilters={filters}
      onFiltersChange={() => undefined}
      actionTail={<NextOfKinActionTail employeeId={employee.id} />}
      renderItem={(nextOfKin) => <NextOfKinsListItem nextOfKin={nextOfKin} />}
      keyExtractor={(nextOfKin) => String(nextOfKin.id)}
      pageSize={10}
    />
  );
}
