import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { employeeName } from '../../../api/modules/humanResources/employees/services';
import { hrReportsApi } from '../../../api/modules/humanResources/reports/services';
import { useAuth } from '../../../auth/AuthProvider';
import { dictionary } from '../../../i18n';
import { useAllEmployees } from '../employees/EmployeeSelector';

const allLabel = dictionary.processApproval.processTypes.all;

// Web: getAllLeaveTypes (queryKey 'all-leave-types-for-report', staleTime 5 min).
export function useReportLeaveTypes() {
  const { authOrganization } = useAuth();
  return useQuery({
    queryKey: ['humanResources', authOrganization?.organization.id, 'leaveTypes', 'all'],
    queryFn: () => hrReportsApi.allLeaveTypes(),
    staleTime: 5 * 60_000,
  });
}

// Web DepartmentsProvider + DepartmentSelector.
export function useReportDepartments() {
  const { authOrganization } = useAuth();
  return useQuery({
    queryKey: ['humanResources', authOrganization?.organization.id, 'departments', 'all'],
    queryFn: () => hrReportsApi.allDepartments(),
  });
}

// Web EmployeeSelector / DepartmentSelector are clearable Autocompletes: on mobile an "All"
// option (value '') clears them.
export function useReportFilterOptions() {
  const employeesQuery = useAllEmployees();
  const departmentsQuery = useReportDepartments();

  const employeeOptions = useMemo(
    () => [
      { value: '', label: allLabel },
      ...(employeesQuery.data ?? []).map((employee) => ({
        value: String(employee.id),
        label: employeeName(employee),
        description: employee.employee_number,
      })),
    ],
    [employeesQuery.data]
  );

  const departmentOptions = useMemo(
    () => [
      { value: '', label: allLabel },
      ...(departmentsQuery.data ?? []).map((department) => ({
        value: String(department.id),
        label: department.name,
      })),
    ],
    [departmentsQuery.data]
  );

  return {
    employees: employeesQuery.data ?? [],
    departments: departmentsQuery.data ?? [],
    employeeOptions,
    departmentOptions,
  };
}
