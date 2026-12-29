import { api } from '../../../client';
import type { PageResult } from '../../masters/types';

export type AllowanceType = {
  id: number;
  name: string;
  code?: string | null;
  is_taxable: boolean;
  default_value?: number | null;
  expense_ledger_id?: number | null;
  expense_ledger?: { id: number; name: string } | null;
  description?: string | null;
};

export type ApplyToEmployees = 'none' | 'all' | 'active_contracts';

export type AllowanceTypePayload = {
  name: string;
  code?: string;
  is_taxable: boolean;
  default_value: number;
  expense_ledger_id?: number | null;
  description?: string;
  apply_to_employees?: ApplyToEmployees;
  force_update?: boolean;
};

// Codes payroll recognizes a type by; web locks name/code/value/taxable for these.
export const RESERVED_ALLOWANCE_CODES = ['OVERTIME_PAY', 'HOLIDAY_PREMIUM', 'LEAVE_ENCASHMENT'];

// Web: humanResourcesServices allowance type calls → /api/humanResources/allowanceTypes/*
// BFF routes, which forward to the backend /allowance-types resource.
export const allowanceTypesApi = {
  async list(params: { page: number; limit: number; keyword?: string }) {
    const { data } = await api.get<PageResult<AllowanceType>>('/allowance-types', { params });
    return data;
  },
  async show(id: number) {
    const { data } = await api.get<AllowanceType>(`/allowance-types/${id}`);
    return data;
  },
  async create(values: AllowanceTypePayload) {
    const { data } = await api.post('/allowance-types', values);
    return data;
  },
  async update(values: AllowanceTypePayload & { id: number }) {
    const { data } = await api.put(`/allowance-types/${values.id}`, values);
    return data;
  },
  // force: also remove the type from every employee still assigned it.
  async remove({ id, force = false }: { id: number; force?: boolean }) {
    const { data } = await api.delete(`/allowance-types/${id}`, {
      params: force ? { force: true } : {},
    });
    return data;
  },
};
