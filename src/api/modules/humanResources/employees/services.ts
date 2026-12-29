import { api } from '../../../client';
import { appendFile, type PickedFile } from '../../../upload';
import type { PageResult } from '../../masters/types';

export type EmployeeOption = {
  id: number;
  employee_number?: string;
  first_name: string;
  middle_name?: string | null;
  last_name: string;
  is_active?: boolean;
};

// live-repo employees/EmployeesType.ts.
export type Employee = {
  id: number;
  employee_number: string;
  first_name: string;
  middle_name: string;
  last_name: string;
  gender: string;
  email: string;
  phone_number: string;
  address: string;
  date_of_birth: string;
  designation_id?: number;
  basic_salary?: number | null;
  contract_start_date?: string | null;
  national_id: string;
  passport_number?: string;
  tin?: string;
  residence_status?: string;
  photo_path?: string;
  department_id?: number;
  cost_center_id?: number | null;
  manager_id?: number | null;
  payable_ledger_id?: number | null;
  create_payable?: boolean;
  payable_ledger_name?: string | null;
  employment_type?: string;
  // Deactivated employees are off selectors, payroll and My HR but keep all history.
  is_active?: boolean;
  deactivated_at?: string | null;
  deactivation_reason?: string | null;
  join_date?: string;
  user_id?: number | null;
  created_by: number;
  created_at?: string;
  updated_at?: string;
  department: { id: number; name: string; code: string };
  cost_center?: { id: number; name: string } | null;
  manager?: { id: number; first_name: string; middle_name?: string; last_name: string } | null;
  active_contract: {
    id: number;
    basic_salary: number;
    contract_type: string;
    status: string;
    // Web EmployeeForm reads active_contract.start_date through an `any` cast.
    start_date?: string | null;
    designation: { id: number; title: string };
  };
};

// Web EmployeeForm FormData (Employee fields + contract fields), as sent to add/update.
export type EmployeePayload = {
  id?: number;
  employee_number: string | null;
  first_name: string;
  middle_name: string | null;
  last_name: string;
  gender: string;
  email: string | null;
  phone_number: string | null;
  address: string | null;
  date_of_birth: string | null;
  national_id: string | null;
  passport_number: string | null;
  tin: string | null;
  residence_status: string | null;
  department_id: number | null | undefined;
  cost_center_id: number | null;
  manager_id: number | null;
  payable_ledger_id: number | null;
  create_payable: boolean;
  payable_ledger_name: string | null;
  employment_type: string;
  join_date: string | null;
  designation_id: number | null | undefined;
  basic_salary: number | null;
  contract_start_date: string | null;
  contract_type: string | null;
  reason: string | null;
  user_id: number | null;
};

export type EmployeesListParams = {
  page: number;
  limit: number;
  keyword?: string;
  status: 'active' | 'inactive' | 'all';
  cost_center_ids: (number | string)[];
  department_ids: number[];
  designation_ids: number[];
};

export type EmployeeMessageResponse = { message: string };

// Onboarding optional data rows (web DeductionsTab / ContributionsTab / LeaveAllocationsTab).
export type OnboardingDeduction = {
  id: number;
  deduction_name: string;
  scope: string;
  scope_lable: string;
};
export type OnboardingContribution = {
  id: number;
  contribution_name: string;
  scope: string;
  scope_lable: string;
};
export type OnboardingLeaveAllocation = {
  id: number;
  leave_name: string;
  allocation_amount: number;
};

export type EmployeesImportPayload = {
  employees_excel: PickedFile;
  create_payable_ledgers: 0 | 1;
  update_existing: 0 | 1;
  deductions: OnboardingDeduction[];
  contributions: OnboardingContribution[];
  leave_allocations: OnboardingLeaveAllocation[];
};

export type EmployeesImportResult = {
  message?: string;
  imported?: number;
  updated?: number;
  skipped?: number;
  errors?: { row?: number | string; error?: string; message?: string; rowData?: unknown }[];
};

// Lookups used by the employee list filters and form (web DepartmentsProvider /
// DesignationsProvider).
export type EmployeeDepartmentOption = { id: number; name: string; code?: string | null };
export type EmployeeDesignationOption = { id: number; title: string };

const unwrapList = <T>(data: T[] | { data: T[] } | null | undefined): T[] =>
  Array.isArray(data) ? data : (data?.data ?? []);

// Web posts the onboarding payload as a plain object with a multipart header, so axios
// serialises it (arrays of objects as key[index][field], numbers as strings, empty arrays
// left out). React Native's FormData needs that done by hand.
const buildImportFormData = (payload: EmployeesImportPayload) => {
  const form = new FormData();
  appendFile(form, 'employees_excel', payload.employees_excel);
  form.append('create_payable_ledgers', String(payload.create_payable_ledgers));
  form.append('update_existing', String(payload.update_existing));
  const appendRows = (key: string, rows: Record<string, unknown>[]) =>
    rows.forEach((row, index) =>
      Object.entries(row).forEach(([field, value]) => {
        if (value === undefined) return;
        form.append(`${key}[${index}][${field}]`, value === null ? '' : String(value));
      })
    );
  appendRows('deductions', payload.deductions);
  appendRows('contributions', payload.contributions);
  appendRows('leave_allocations', payload.leave_allocations);
  return form;
};

// Web employeeName label: "First Middle Last".
export const employeeName = (employee?: Partial<EmployeeOption> | null) =>
  employee
    ? `${employee.first_name ?? ''} ${employee.middle_name ? employee.middle_name : ''} ${employee.last_name ?? ''}`
    : '';

export const employeesApi = {
  // Web: getAllEmployees → /api/humanResources/employees/all_employees → GET /employees.
  async all() {
    const { data } = await api.get<EmployeeOption[] | { data: EmployeeOption[] }>('/employees');
    return Array.isArray(data) ? data : (data?.data ?? []);
  },
  // Web: showEmployee → /api/humanResources/employees/{id} → GET /employees/{id}.
  async show(id: number | string) {
    const { data } = await api.get<Employee | { data: Employee }>(`/employees/${id}`);
    return (
      data && 'data' in (data as object) && !('id' in (data as object))
        ? (data as { data: Employee }).data
        : data
    ) as Employee;
  },
  // Web: getEmployeesList → /api/humanResources/employees → GET /employees?{query}.
  async list(params: EmployeesListParams) {
    const { data } = await api.get<PageResult<Employee>>('/employees', { params });
    return data;
  },
  // Web: getNextEmployeeNumber → /api/humanResources/employees/next-number → GET same path.
  async nextNumber() {
    const { data } = await api.get<{ employee_number?: string }>('/employees/next-number');
    return data;
  },
  // Web: addEmployee → /api/humanResources/employees/add → POST /employees.
  async create(values: EmployeePayload) {
    const { data } = await api.post<EmployeeMessageResponse>('/employees', values);
    return data;
  },
  // Web: updateEmployee → /api/humanResources/employees/{id}/update → PUT /employees/{id}.
  async update(values: EmployeePayload & { id: number }) {
    const { data } = await api.put<EmployeeMessageResponse>(`/employees/${values.id}`, values);
    return data;
  },
  // Web: deleteEmployee → /api/humanResources/employees/{id}/delete → DELETE /employees/{id}.
  async remove(id: number) {
    const { data } = await api.delete<EmployeeMessageResponse>(`/employees/${id}`);
    return data;
  },
  // Web: deactivateEmployee({ id, reason = '' }) → POST /employees/{id}/deactivate { reason }.
  async deactivate({ id, reason = '' }: { id: number; reason?: string }) {
    const { data } = await api.post<EmployeeMessageResponse>(`/employees/${id}/deactivate`, {
      reason,
    });
    return data;
  },
  // Web: reactivateEmployee(id) → POST /employees/{id}/reactivate (no body).
  async reactivate(id: number) {
    const { data } = await api.post<EmployeeMessageResponse>(`/employees/${id}/reactivate`);
    return data;
  },
  // Web: uploadEmployeePhoto → POST /employees/{id}/photo (multipart, field "photo").
  async uploadPhoto(id: number, file: PickedFile) {
    const form = new FormData();
    appendFile(form, 'photo', file);
    const { data } = await api.post<EmployeeMessageResponse>(`/employees/${id}/photo`, form);
    return data;
  },
  // Web: deleteEmployeePhoto → DELETE /employees/{id}/photo.
  async removePhoto(id: number) {
    const { data } = await api.delete<EmployeeMessageResponse>(`/employees/${id}/photo`);
    return data;
  },
  // Web: exportEmployeesExcel → /api/humanResources/employees/export-excel →
  // GET /employees-export-excel (binary xlsx).
  async exportExcel(params: Record<string, unknown> = {}) {
    const { data } = await api.get<ArrayBuffer>('/employees-export-excel', {
      params,
      responseType: 'arraybuffer',
    });
    return data;
  },
  // Web: downloadEmployeesRegistrationTemplate →
  // POST /employees-registration-excel-template (binary xlsx, no body).
  async registrationTemplate() {
    const { data } = await api.post<ArrayBuffer>('/employees-registration-excel-template', null, {
      responseType: 'arraybuffer',
    });
    return data;
  },
  // Web: importEmployeesRegistrationExcel → /api/humanResources/employees/import-registration-excel
  // → POST /employees/import_registration_excel (multipart).
  async importRegistrationExcel(payload: EmployeesImportPayload) {
    const { data } = await api.post<EmployeesImportResult>(
      '/employees/import_registration_excel',
      buildImportFormData(payload)
    );
    return data;
  },
  // Web: getAllDepartments → /api/humanResources/departments/all_departments → GET /departments.
  async allDepartments() {
    const { data } = await api.get<
      EmployeeDepartmentOption[] | { data: EmployeeDepartmentOption[] }
    >('/departments');
    return unwrapList(data);
  },
  // Web: getAllDesignations → /api/humanResources/designations/all_designations →
  // GET /designations.
  async allDesignations() {
    const { data } = await api.get<
      EmployeeDesignationOption[] | { data: EmployeeDesignationOption[] }
    >('/designations');
    return unwrapList(data);
  },
};
