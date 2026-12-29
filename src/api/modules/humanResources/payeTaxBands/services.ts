import { api } from '../../../client';
import type { PageResult } from '../../masters/types';

export type PayeTaxBand = {
  id: number;
  country_code: string;
  region?: string | null;
  min_income: number;
  max_income?: number | null;
  rate: number;
  fixed_tax: number;
  excess_over: number;
  effective_from: string;
  effective_to?: string | null;
  created_by: number;
  created_at?: string;
  updated_at?: string;
};

export type PayeTaxBandPayload = {
  id?: number;
  min_income: number;
  max_income?: number | null;
  rate: number;
  fixed_tax: number;
  excess_over: number;
  effective_from: string;
  effective_to?: string | null;
};

// Web: humanResourcesServices PAYE tax band calls → /api/humanResources/payeTaxBands/* BFF
// routes, which forward to /paye-tax-bands.
export const payeTaxBandsApi = {
  async list(params: { page: number; limit: number; keyword?: string }) {
    const { data } = await api.get<PageResult<PayeTaxBand>>('/paye-tax-bands', { params });
    return data;
  },
  async show(id: number) {
    const { data } = await api.get<PayeTaxBand | { data: PayeTaxBand }>(`/paye-tax-bands/${id}`);
    return (
      'data' in (data as object) ? (data as { data: PayeTaxBand }).data : data
    ) as PayeTaxBand;
  },
  async create(values: PayeTaxBandPayload) {
    const { data } = await api.post<{ message?: string }>('/paye-tax-bands', values);
    return data;
  },
  async update(values: PayeTaxBandPayload & { id: number }) {
    const { data } = await api.put<{ message?: string }>(`/paye-tax-bands/${values.id}`, values);
    return data;
  },
  async remove(id: number) {
    const { data } = await api.delete<{ message?: string }>(`/paye-tax-bands/${id}`);
    return data;
  },
};
