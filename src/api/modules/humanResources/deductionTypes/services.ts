import { api } from '../../../client';
import type { PageResult } from '../../masters/types';
import type { ApplyToEmployees } from '../allowanceTypes/services';

export type DeductionCategory = 'statutory' | 'voluntary';
export type DeductionComputationMethod = 'fixed' | 'percentage_of_basic' | 'percentage_of_gross';

export type DeductionType = {
  id: number;
  name: string;
  code?: string | null;
  category: DeductionCategory;
  computation_method: DeductionComputationMethod;
  default_value: number;
  payable_ledger_id?: number | null;
  payable_ledger?: { id: number; name: string } | null;
  is_pre_tax: boolean;
  description?: string | null;
};

export type DeductionTypePayload = {
  name: string;
  code?: string;
  category: DeductionCategory;
  computation_method: DeductionComputationMethod;
  default_value: number;
  payable_ledger_id?: number | null;
  is_pre_tax: boolean;
  description?: string;
  apply_to_employees?: ApplyToEmployees;
  force_update?: boolean;
};

// Codes payroll/loans recognize a type by; web locks everything but ledger and description.
export const RESERVED_DEDUCTION_CODES = ['STAFF_LOAN', 'ABSENT_DEDUCTION', 'SALARY_ADVANCE'];

// Web: humanResourcesServices deduction type calls → /api/humanResources/deductionTypes/*
// BFF routes, which forward to the backend /deduction-types resource.
export const deductionTypesApi = {
  async list(params: { page: number; limit: number; keyword?: string }) {
    const { data } = await api.get<PageResult<DeductionType>>('/deduction-types', { params });
    return data;
  },
  async show(id: number) {
    const { data } = await api.get<DeductionType>(`/deduction-types/${id}`);
    return data;
  },
  async create(values: DeductionTypePayload) {
    const { data } = await api.post('/deduction-types', values);
    return data;
  },
  async update(values: DeductionTypePayload & { id: number }) {
    const { data } = await api.put(`/deduction-types/${values.id}`, values);
    return data;
  },
  // force: also remove the type from every employee still assigned it.
  async remove({ id, force = false }: { id: number; force?: boolean }) {
    const { data } = await api.delete(`/deduction-types/${id}`, {
      params: force ? { force: true } : {},
    });
    return data;
  },
};
