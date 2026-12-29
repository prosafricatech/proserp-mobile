import { api } from '../../../client';
import type { PageResult } from '../../masters/types';
import type { ApplyToEmployees } from '../allowanceTypes/services';
import type { DeductionCategory, DeductionComputationMethod } from '../deductionTypes/services';

export type EmployerContributionType = {
  id: number;
  name: string;
  code?: string | null;
  category: DeductionCategory;
  computation_method: DeductionComputationMethod;
  default_value: number;
  payable_ledger_id?: number | null;
  payable_ledger?: { id: number; name: string } | null;
  expense_ledger_id?: number | null;
  expense_ledger?: { id: number; name: string } | null;
  description?: string | null;
};

export type EmployerContributionTypePayload = {
  name: string;
  code?: string;
  category: DeductionCategory;
  computation_method: DeductionComputationMethod;
  // WEB-QUIRK: web's schema has no rule for default_value, so it is sent as typed text.
  default_value: string | number;
  payable_ledger_id?: number | null;
  expense_ledger_id?: number | null;
  description?: string;
  apply_to_employees?: ApplyToEmployees;
  force_update?: boolean;
};

// Web: humanResourcesServices employer contribution type calls →
// /api/humanResources/employerContributionTypes/* BFF routes, which forward to the
// backend /employer-contribution-types resource.
export const employerContributionTypesApi = {
  async list(params: { page: number; limit: number; keyword?: string }) {
    const { data } = await api.get<PageResult<EmployerContributionType>>(
      '/employer-contribution-types',
      { params }
    );
    return data;
  },
  async show(id: number) {
    const { data } = await api.get<EmployerContributionType>(`/employer-contribution-types/${id}`);
    return data;
  },
  async create(values: EmployerContributionTypePayload) {
    const { data } = await api.post('/employer-contribution-types', values);
    return data;
  },
  async update(values: EmployerContributionTypePayload & { id: number }) {
    const { data } = await api.put(`/employer-contribution-types/${values.id}`, values);
    return data;
  },
  // force: also remove the type from every employee still assigned it.
  async remove({ id, force = false }: { id: number; force?: boolean }) {
    const { data } = await api.delete(`/employer-contribution-types/${id}`, {
      params: force ? { force: true } : {},
    });
    return data;
  },
};
