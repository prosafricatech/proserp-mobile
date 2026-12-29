import { isAxiosError } from 'axios';
import { api } from '../../../client';
import { appendFile, type PickedFile } from '../../../upload';
import type { PageResult } from '../../masters/types';

// Port of live-repo employees/profile/employeeAllowances/EmployeeAllowanceType.ts.
export type EmployeeAllowance = {
  id: number;
  employee_id: number;
  allowance_type_id: number;
  amount: number;
  effective_from: string;
  effective_to?: string | null;
  created_by: number;
  created_at?: string;
  updated_at?: string;
  employee?: {
    id: number;
    first_name: string;
    middle_name?: string;
    last_name: string;
    employee_number?: string;
  };
  allowance_type?: {
    id: number;
    name: string;
    code?: string;
    is_taxable?: boolean;
  };
};

export type EmployeeAllowancePayload = {
  id?: number;
  employee_id?: number;
  allowance_type_id: number;
  amount: number;
  effective_from: string;
  effective_to?: string | null;
};

export type EmployeeAllowanceListParams = {
  page: number;
  limit: number;
  keyword?: string;
  employee_id?: number;
};

export type BulkAssignPayload = {
  allowance_type_id?: number;
  amount: number;
  effective_from?: string;
  effective_to: string | null;
  department_ids: number[];
  designation_ids: number[];
  cost_center_ids: number[];
  dry_run: boolean;
};

export type BulkAssignResponse = {
  dry_run?: boolean;
  message?: string;
  assigned?: number;
  skipped?: number;
  employees?: string[];
  skipped_employees?: string[];
};

export type BulkUploadResponse = {
  message?: string;
  errors?: { row: number | string; error: string }[];
};

// The template is requested as binary, so a JSON error body also arrives as bytes (web reads
// the Blob as text). Decode it so getErrorMessage() can read `message`.
const decodeBinaryError = (error: unknown) => {
  if (isAxiosError(error) && error.response?.data instanceof ArrayBuffer) {
    try {
      const bytes = new Uint8Array(error.response.data);
      let text = '';
      bytes.forEach((byte) => {
        text += String.fromCharCode(byte);
      });
      error.response.data = JSON.parse(text);
    } catch {
      error.response.data = {};
    }
  }
  return error;
};

// Web: humanResourcesServices employee allowance calls → /api/humanResources/employeeAllowances/*
// BFF routes, which forward to the backend /employee-allowances resource.
export const employeeAllowancesApi = {
  async list(params: EmployeeAllowanceListParams) {
    const { data } = await api.get<PageResult<EmployeeAllowance>>('/employee-allowances', {
      params,
    });
    return data;
  },
  async show(id: number) {
    const { data } = await api.get<EmployeeAllowance>(`/employee-allowances/${id}`);
    return data;
  },
  async create(values: EmployeeAllowancePayload) {
    const { data } = await api.post<{ message: string }>('/employee-allowances', values);
    return data;
  },
  async update(values: EmployeeAllowancePayload & { id: number }) {
    const { data } = await api.put<{ message: string }>(
      `/employee-allowances/${values.id}`,
      values
    );
    return data;
  },
  async remove(id: number) {
    const { data } = await api.delete<{ message: string }>(`/employee-allowances/${id}`);
    return data;
  },
  async bulkAssign(payload: BulkAssignPayload) {
    const { data } = await api.post<BulkAssignResponse>(
      '/employee-allowances/bulk-assign',
      payload
    );
    return data;
  },
  async downloadTemplate() {
    try {
      const { data } = await api.post<ArrayBuffer>(
        '/employee-allowances-excel-template',
        {},
        { responseType: 'arraybuffer' }
      );
      return data;
    } catch (error) {
      throw decodeBinaryError(error);
    }
  },
  async importExcel(file: PickedFile) {
    const form = new FormData();
    appendFile(form, 'allowances_excel', file);
    const { data } = await api.post<BulkUploadResponse>('/employee-allowances/import_excel', form);
    return data;
  },
};
