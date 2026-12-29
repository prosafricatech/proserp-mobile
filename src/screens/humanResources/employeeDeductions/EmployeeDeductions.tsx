// Port of live-repo humanResources/employeeDeductions/EmployeeDeductions.tsx (10 per page,
// searchable, optionally scoped to one employee). On web this top-level list is not linked
// from any page; EmployeeProfile uses employees/profile/employeeDeductions instead.
import React, { useState } from 'react';
import { payrollEmployeeDeductionsApi } from '../../../api/modules/humanResources/payrollEmployeeDeductions/services';
import type { EmployeeDeduction } from '../../../api/modules/humanResources/payrollEmployeeDeductions/types';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import { dictionary } from '../../../i18n';
import EmployeeDeductionActionTail from './EmployeeDeductionActionTail';
import EmployeeDeductionsListItem from './EmployeeDeductionsListItem';

type Filters = { employee_id?: number };

// Mobile: web also reads employee_id from the URL (?employee_id= or the route param); here
// the navigator passes it as the employeeId prop.
export function EmployeeDeductions({ employeeId }: { employeeId?: number }) {
  const { authOrganization } = useAuth();
  const emptyFilters: Filters = { employee_id: employeeId };
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  return (
    <ProsRqList<EmployeeDeduction, Filters>
      title={dictionary.hr.employeeDeductions.title}
      queryKey={[
        'humanResources',
        authOrganization?.organization.id,
        'employeeDeductions',
        employeeId,
      ]}
      fetchPage={payrollEmployeeDeductionsApi.list}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={setFilters}
      actionTail={<EmployeeDeductionActionTail employeeId={employeeId} />}
      renderItem={(employeeDeduction) => (
        <EmployeeDeductionsListItem employeeDeduction={employeeDeduction} />
      )}
      keyExtractor={(employeeDeduction) => String(employeeDeduction.id)}
      pageSize={10}
    />
  );
}

export default EmployeeDeductions;
