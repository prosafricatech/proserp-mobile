// Port of the employee-deduction calls in live-repo humanResourcesServices.js. Web calls the
// /api/humanResources/employeeDeductions/* BFF routes, which forward to /employee-deductions.
import { api } from '../../../client';
import type { PageResult } from '../../masters/types';
import type { EmployeeDeduction, EmployeeDeductionPayload } from './types';

type Message = { message?: string; [key: string]: unknown };

export const payrollEmployeeDeductionsApi = {
  // Web getEmployeeDeductionsList: page, limit (default 20) and any extra query (employee_id).
  async list(params: { page?: number; limit?: number; [key: string]: unknown }) {
    const { page = 1, limit = 20, ...rest } = params;
    const { data } = await api.get<PageResult<EmployeeDeduction>>('/employee-deductions', {
      params: { page, limit, ...rest },
    });
    return data;
  },
  async show(id: number) {
    const { data } = await api.get<EmployeeDeduction>(`/employee-deductions/${id}`);
    return data;
  },
  async create(values: EmployeeDeductionPayload) {
    const { data } = await api.post<Message>('/employee-deductions', values);
    return data;
  },
  async update(values: EmployeeDeductionPayload & { id: number }) {
    const { data } = await api.put<Message>(`/employee-deductions/${values.id}`, values);
    return data;
  },
  async remove(id: number) {
    const { data } = await api.delete<Message>(`/employee-deductions/${id}`);
    return data;
  },
};
