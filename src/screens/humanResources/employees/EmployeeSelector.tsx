import { useQuery } from '@tanstack/react-query';
import React, { useMemo } from 'react';
import { ActivityIndicator } from 'react-native-paper';
import {
  employeeName,
  employeesApi,
  type EmployeeOption,
} from '../../../api/modules/humanResources/employees/services';
import { useAuth } from '../../../auth/AuthProvider';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';

type Props = {
  value: number | null | undefined;
  onChange: (employee: EmployeeOption | null) => void;
  label?: string;
  error?: string;
  excludeId?: number;
};

export const useAllEmployees = () => {
  const { authOrganization } = useAuth();
  return useQuery({
    queryKey: ['humanResources', authOrganization?.organization.id, 'employees', 'all'],
    queryFn: () => employeesApi.all(),
  });
};

// Port of live-repo EmployeeSelector (single select over getAllEmployees).
export default function EmployeeSelector({ value, onChange, label, error, excludeId }: Props) {
  const employeesQuery = useAllEmployees();
  const employees = useMemo(
    () => (employeesQuery.data ?? []).filter((employee) => employee.id !== excludeId),
    [employeesQuery.data, excludeId]
  );

  if (employeesQuery.isLoading) return <ActivityIndicator />;

  return (
    <SelectInput
      label={label ?? dictionary.hr.employees.selector.label}
      options={employees.map((employee) => ({
        value: String(employee.id),
        label: employeeName(employee),
        description: employee.employee_number,
      }))}
      value={value ? String(value) : ''}
      error={error}
      onChange={(option) =>
        onChange(employees.find((employee) => String(employee.id) === option.value) ?? null)
      }
    />
  );
}
