import React, { useState } from 'react';
import {
  employeeAuditTrailApi,
  type SalaryChange,
} from '../../../../../api/modules/humanResources/employeeAuditTrail/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import ProsRqList from '../../../../../components/list/ProsRqList/ProsRqList';
import type { EmployeeProfileSectionProps } from '../types';
import SalaryHistoryListItem from './SalaryHistoryListItem';

type Filters = Record<string, never>;
const emptyFilters: Filters = {};

// Port of live-repo employees/profile/auditTrail/SalaryHistoryTab.tsx: the employee's basic
// salary changes (web list dataKey: salary_changes).
export function SalaryHistoryTab({ employee }: EmployeeProfileSectionProps) {
  const { authOrganization } = useAuth();
  const [filters, setFilters] = useState<Filters>(emptyFilters);

  // WEB-QUIRK kept: the web search box and pagination reach only the BFF, which does not
  // forward them, so the backend always returns the whole history (shown as a single page).
  const fetchPage = async () => {
    const history = await employeeAuditTrailApi.salaryHistory(employee.id);
    return { data: history?.salary_changes ?? [], current_page: 1, last_page: 1 };
  };

  return (
    <ProsRqList<SalaryChange, Filters>
      title=""
      queryKey={[
        'humanResources',
        authOrganization?.organization.id,
        'employeeSalaryHistory',
        employee.id,
      ]}
      fetchPage={fetchPage}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={setFilters}
      renderItem={(change) => <SalaryHistoryListItem change={change} />}
      keyExtractor={(change) => String(change.id)}
      pageSize={20}
    />
  );
}
