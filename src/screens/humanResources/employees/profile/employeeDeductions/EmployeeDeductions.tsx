import React, { useState } from 'react';
import {
  employeeDeductionsApi,
  type EmployeeDeduction,
} from '../../../../../api/modules/humanResources/employeeDeductions/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import ProsRqList from '../../../../../components/list/ProsRqList/ProsRqList';
import type { ProsRqPageRequest } from '../../../../../components/list/ProsRqList/types';
import type { EmployeeProfileSectionProps } from '../types';
import EmployeeDeductionActionTail from './EmployeeDeductionActionTail';
import EmployeeDeductionsListItem from './EmployeeDeductionsListItem';

type Filters = Record<string, never>;
const emptyFilters: Filters = {};

// Port of live-repo employees/profile/employeeDeductions/EmployeeDeductions.tsx: the
// employee's deductions, searchable, 10 per page.
export function EmployeeDeductions({ employee }: EmployeeProfileSectionProps) {
  const { authOrganization } = useAuth();
  const [filters, setFilters] = useState<Filters>(emptyFilters);

  const fetchPage = (params: ProsRqPageRequest<Filters>) =>
    employeeDeductionsApi.list({ ...params, employee_id: employee.id });

  return (
    <ProsRqList<EmployeeDeduction, Filters>
      title=""
      queryKey={[
        'humanResources',
        authOrganization?.organization.id,
        'employeeDeductions',
        employee.id,
      ]}
      fetchPage={fetchPage}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={setFilters}
      actionTail={<EmployeeDeductionActionTail employeeId={employee.id} />}
      renderItem={(employeeDeduction) => (
        <EmployeeDeductionsListItem employeeDeduction={employeeDeduction} />
      )}
      keyExtractor={(employeeDeduction) => String(employeeDeduction.id)}
      pageSize={10}
    />
  );
}
