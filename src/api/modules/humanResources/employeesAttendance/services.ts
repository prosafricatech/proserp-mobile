import { api } from '../../../client';
import { toFormData, type PickedFile } from '../../../upload';
import type { PageResult } from '../../masters/types';

// Port of live-repo employeesAttendance/EmployeeAttendanceType.tsx.
export type EmployeeAttendance = {
  id: number;
  employee_id: number;
  date: string;
  type: string;
  hours_worked: number | null;
  created_by: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  employee: {
    id: number;
    employee_number: string;
    first_name: string;
    last_name: string;
  };
};

export type EmployeeAttendanceListParams = {
  page: number;
  limit: number;
  keyword?: string;
  from?: string;
  to?: string;
  employee_id?: number | null;
  type?: string;
};

export type EmployeeAttendanceImportError = {
  row?: number | string;
  error?: string;
  message?: string;
  rowData?: unknown;
};

export type EmployeeAttendanceImportResult = {
  message?: string;
  imported?: number;
  skipped?: number;
  errors?: EmployeeAttendanceImportError[];
};

// Web: humanResourcesServices attendance calls → /api/humanResources/attendance/* BFF routes,
// which forward to /employee-attendances, /employee-attendances/import and
// /employee-attendances-import-template.
export const employeesAttendanceApi = {
  async list(params: EmployeeAttendanceListParams) {
    const { data } = await api.get<PageResult<EmployeeAttendance>>('/employee-attendances', {
      params,
    });
    return data;
  },
  // Web reads the reply as a blob and clicks a download link; mobile shares the bytes.
  async downloadTemplate() {
    const { data } = await api.post<ArrayBuffer>(
      '/employee-attendances-import-template',
      {},
      { responseType: 'arraybuffer' }
    );
    return data;
  },
  async importExcel(file: PickedFile) {
    const { data } = await api.post<EmployeeAttendanceImportResult>(
      '/employee-attendances/import',
      toFormData({ attendance_excel: file })
    );
    return data;
  },
};
