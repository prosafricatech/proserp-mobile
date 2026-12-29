import React, { useState } from 'react';
import {
  employeeEmployerContributionsApi,
  type EmployeeEmployerContribution,
} from '../../../../../api/modules/humanResources/employeeEmployerContributions/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import ProsRqList from '../../../../../components/list/ProsRqList/ProsRqList';
import type { ProsRqPageRequest } from '../../../../../components/list/ProsRqList/types';
import type { EmployeeProfileSectionProps } from '../types';
import EmployeeEmployerContributionActionTail from './EmployeeEmployerContributionActionTail';
import EmployeeEmployerContributionsListItem from './EmployeeEmployerContributionsListItem';

type Filters = Record<string, never>;
const emptyFilters: Filters = {};

// Port of live-repo employees/profile/employeeEmployerContributions/EmployeeEmployerContributions.tsx: the
// employee's employer contributions, searchable, 10 per page.
export function EmployeeEmployerContributions({ employee }: EmployeeProfileSectionProps) {
  const { authOrganization } = useAuth();
  const [filters, setFilters] = useState<Filters>(emptyFilters);

  const fetchPage = (params: ProsRqPageRequest<Filters>) =>
    employeeEmployerContributionsApi.list({ ...params, employee_id: employee.id });

  return (
    <ProsRqList<EmployeeEmployerContribution, Filters>
      title=""
      queryKey={[
        'humanResources',
        authOrganization?.organization.id,
        'employeeEmployerContributions',
        employee.id,
      ]}
      fetchPage={fetchPage}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={setFilters}
      actionTail={<EmployeeEmployerContributionActionTail employeeId={employee.id} />}
      renderItem={(employeeEmployerContribution) => (
        <EmployeeEmployerContributionsListItem
          employeeEmployerContribution={employeeEmployerContribution}
        />
      )}
      keyExtractor={(employeeEmployerContribution) => String(employeeEmployerContribution.id)}
      pageSize={10}
    />
  );
}
