import { api } from '../../../client';

// Port of live-repo employees/profile/auditTrail/AuditTrailType.ts.
type NamedRef = { id: number; name: string } | null;
type PersonRef = { id: number; first_name: string; last_name: string } | null;

export type Movement = {
  id: number;
  from_cost_center_id?: number | null;
  to_cost_center_id?: number | null;
  from_department_id?: number | null;
  to_department_id?: number | null;
  from_manager_id?: number | null;
  to_manager_id?: number | null;
  moved_date: string;
  reason?: string | null;
  created_by: number;
  created_at: string;
  from_cost_center?: NamedRef;
  to_cost_center?: NamedRef;
  from_department?: NamedRef;
  to_department?: NamedRef;
  from_manager?: PersonRef;
  to_manager?: PersonRef;
  creator?: { id: number; first_name?: string; last_name?: string };
};

export type SalaryChange = {
  id: number;
  from_basic_salary: number;
  to_basic_salary: number;
  effective_date: string;
  reason?: string | null;
  created_by: number;
  created_at: string;
  creator?: { id: number; first_name?: string; last_name?: string };
};

export type SalaryHistoryResponse = {
  contract: {
    id: number;
    employee_id: number;
    employee_name: string;
    current_basic_salary: number;
  };
  salary_changes: SalaryChange[];
};

export type MovementType = 'all' | 'cost_center' | 'department' | 'manager';

// Web BFF /api/humanResources/employees/[id]/movements picks the backend endpoint by `type`.
const MOVEMENT_ENDPOINTS: Record<MovementType, string> = {
  cost_center: 'cost-center-movements',
  department: 'department-movements',
  manager: 'manager-movements',
  all: 'all-movements',
};

// The backend may answer with a bare array or a { data } wrapper; return the rows.
const rowsOf = <T>(result: unknown): T[] => {
  if (Array.isArray(result)) return result as T[];
  const data = (result as { data?: unknown } | null)?.data;
  if (Array.isArray(data)) return data as T[];
  const nested = (data as { data?: unknown } | null)?.data;
  return Array.isArray(nested) ? (nested as T[]) : [];
};

export const employeeAuditTrailApi = {
  // WEB-QUIRK kept: web sends page/limit/keyword to its BFF, but the route handler drops the
  // query string before calling the backend, so the backend returns one unfiltered list.
  async movements(employeeId: number, type: MovementType) {
    const endpoint = MOVEMENT_ENDPOINTS[type] ?? MOVEMENT_ENDPOINTS.all;
    const { data } = await api.get(`/employees/${employeeId}/${endpoint}`);
    return rowsOf<Movement>(data);
  },
  // WEB-QUIRK kept: same as movements — the BFF forwards no query parameters.
  async salaryHistory(employeeId: number) {
    const { data } = await api.get<SalaryHistoryResponse>(
      `/employees/${employeeId}/salary-history`
    );
    return data;
  },
};
