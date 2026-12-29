import { useQuery } from '@tanstack/react-query';
import { employeesApi } from '../../../api/modules/humanResources/employees/services';
import { useAuth } from '../../../auth/AuthProvider';
import { dictionary } from '../../../i18n';

const t = dictionary.hr.employees;

// Every employee query lives under this key (list, 'all', 'detail'), so one invalidation
// refreshes the list, the selectors (web 'fetchEmployees') and open profiles.
export const useEmployeesKey = () => {
  const { authOrganization } = useAuth();
  return ['humanResources', authOrganization?.organization.id, 'employees'] as const;
};

// Web EmployeesListItem formatEmploymentType: "full_time" → "Full Time".
export const formatEmploymentType = (value?: string | null) =>
  (value || '').replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());

// Web EmployeeProfile / PersonalInfoTab formatEnumLabel: words capitalised, rest lowercased.
export const formatEnumLabel = (value?: string | null) => {
  if (!value) return '';
  return value
    .replace(/_/g, ' ')
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
};

export const employmentTypeLabel = (
  value: string | null | undefined,
  fallback: (value?: string | null) => string
) => (t.employmentTypes as Record<string, string>)[value as string] || fallback(value);

// Web DepartmentsProvider (getAllDepartments).
export const useAllDepartments = (enabled = true) => {
  const { authOrganization } = useAuth();
  return useQuery({
    queryKey: ['humanResources', authOrganization?.organization.id, 'departments', 'all'],
    queryFn: () => employeesApi.allDepartments(),
    enabled,
  });
};

// Web DesignationsProvider (getAllDesignations).
export const useAllDesignations = (enabled = true) => {
  const { authOrganization } = useAuth();
  return useQuery({
    queryKey: ['humanResources', authOrganization?.organization.id, 'designations', 'all'],
    queryFn: () => employeesApi.allDesignations(),
    enabled,
  });
};
