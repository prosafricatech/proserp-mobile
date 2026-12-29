import React, { useMemo } from 'react';
import {
  employeeBankAccountsApi,
  type EmployeeBankAccount,
} from '../../../../../api/modules/humanResources/employeeBankAccounts/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import ProsRqList from '../../../../../components/list/ProsRqList';
import type { EmployeeProfileSectionProps } from '../types';
import EmployeeBankAccountActionTail from './EmployeeBankAccountActionTail';
import EmployeeBankAccountsListItem from './EmployeeBankAccountsListItem';

type Filters = { employee_id: number };

// Port of live-repo employees/profile/employeeBankAccounts/EmployeeBankAccounts.tsx: the
// employee's bank accounts, searchable, 10 per page (no permission gate on web).
export function EmployeeBankAccounts({ employee }: EmployeeProfileSectionProps) {
  const { authOrganization } = useAuth();
  const filters = useMemo<Filters>(() => ({ employee_id: employee.id }), [employee.id]);

  return (
    <ProsRqList<EmployeeBankAccount, Filters>
      title=""
      queryKey={[
        'humanResources',
        authOrganization?.organization.id,
        'employeeBankAccounts',
        employee.id,
      ]}
      fetchPage={employeeBankAccountsApi.list}
      filters={filters}
      emptyFilters={filters}
      onFiltersChange={() => undefined}
      actionTail={<EmployeeBankAccountActionTail employeeId={employee.id} />}
      renderItem={(account) => <EmployeeBankAccountsListItem account={account} />}
      keyExtractor={(account) => String(account.id)}
      pageSize={10}
    />
  );
}
