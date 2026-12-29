import React, { useMemo } from 'react';
import { employeesContractsApi } from '../../../../../api/modules/humanResources/employeesContracts/services';
import type { EmployeeContract } from '../../../../../api/modules/humanResources/employeesContracts/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import ProsRqList from '../../../../../components/list/ProsRqList';
import type { EmployeeProfileSectionProps } from '../types';
import EmployeesContractsActionTail from './EmployeesContractsActionTail';
import EmployeesContractsListItem from './EmployeesContractsListItem';

type Filters = { employee_id: number };

// Port of live-repo employees/profile/employeesContracts/EmployeesContracts.tsx: the employee's
// contracts, searchable, 10 per page (no permission gate on web). Web does not call
// reFetchEmployee after contract changes, so neither does mobile.
export function EmployeesContracts({ employee }: EmployeeProfileSectionProps) {
  const { authOrganization } = useAuth();
  const filters = useMemo<Filters>(() => ({ employee_id: employee.id }), [employee.id]);

  return (
    <ProsRqList<EmployeeContract, Filters>
      title=""
      queryKey={[
        'humanResources',
        authOrganization?.organization.id,
        'employeesContracts',
        employee.id,
      ]}
      fetchPage={employeesContractsApi.list}
      filters={filters}
      emptyFilters={filters}
      onFiltersChange={() => undefined}
      actionTail={<EmployeesContractsActionTail employeeId={employee.id} />}
      renderItem={(contract) => <EmployeesContractsListItem contract={contract} />}
      keyExtractor={(contract) => String(contract.id)}
      pageSize={10}
    />
  );
}
