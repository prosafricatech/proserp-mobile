import React, { useState } from 'react';
import {
  employeeAllowancesApi,
  type EmployeeAllowance,
} from '../../../../../api/modules/humanResources/employeeAllowances/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import ProsRqList from '../../../../../components/list/ProsRqList/ProsRqList';
import type { ProsRqPageRequest } from '../../../../../components/list/ProsRqList/types';
import type { EmployeeProfileSectionProps } from '../types';
import EmployeeAllowanceActionTail from './EmployeeAllowanceActionTail';
import EmployeeAllowancesListItem from './EmployeeAllowancesListItem';

type Filters = Record<string, never>;
const emptyFilters: Filters = {};

// Port of live-repo employees/profile/employeeAllowances/EmployeeAllowances.tsx: the
// employee's standing allowances, searchable, 10 per page.
export function EmployeeAllowances({ employee }: EmployeeProfileSectionProps) {
  const { authOrganization } = useAuth();
  const [filters, setFilters] = useState<Filters>(emptyFilters);

  const fetchPage = (params: ProsRqPageRequest<Filters>) =>
    employeeAllowancesApi.list({ ...params, employee_id: employee.id });

  return (
    <ProsRqList<EmployeeAllowance, Filters>
      title=""
      queryKey={[
        'humanResources',
        authOrganization?.organization.id,
        'employeeAllowances',
        employee.id,
      ]}
      fetchPage={fetchPage}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={setFilters}
      actionTail={<EmployeeAllowanceActionTail employeeId={employee.id} />}
      renderItem={(employeeAllowance) => (
        <EmployeeAllowancesListItem employeeAllowance={employeeAllowance} />
      )}
      keyExtractor={(employeeAllowance) => String(employeeAllowance.id)}
      pageSize={10}
    />
  );
}
