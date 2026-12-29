import type { Employee } from '../../../../api/modules/humanResources/employees/services';

// Mobile stand-in for web's useEmployeeProfile() context: every profile section receives the
// loaded employee and a way to refetch it (web reFetchEmployee).
export type EmployeeProfileSectionProps = {
  employee: Employee;
  reFetchEmployee: () => void;
};
