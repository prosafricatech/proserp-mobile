import { api } from '../../../client';
import type { Paginated } from '../../../../auth/types';
import type { ProductOption } from '../requisitions/services';

// Shapes read by live-repo retirements/* and approvedRequisitions/imprestRetirement/* (web
// types them as `any`; only the fields its screens read are listed here).
export type RetirementItem = {
  id?: number;
  imprest_retirement_item_id?: number;
  ledger_id?: number | null;
  product_id?: number | null;
  store_id?: number | null;
  measurement_unit_id?: number | null;
  measurement_unit?: { id?: number; name?: string; alias?: string; symbol?: string } | null;
  remarks?: string | null;
  amount?: number;
  quantity?: number;
  rate?: number;
  description?: string | null;
  ledger?: { id?: number; name?: string } | null;
  product?: (Partial<ProductOption> & { item_name?: string }) | null;
  store?: { id?: number; name?: string } | null;
};

export type RetirementApproval = {
  id: number;
  approval_date?: string;
  amount?: number;
  status?: string;
  status_label?: string;
  remarks?: string | null;
  is_final?: number | boolean;
  approval_id?: number;
  chain_level_id?: number;
  approval_chain_level_id?: number;
  approval_chain_level?: { id?: number; is_final?: number | boolean } | null;
  chain_level?: { id?: number; is_final?: number | boolean } | null;
  has_orders?: boolean | number;
  has_payments?: boolean | number;
  creator?: { id?: number | string; name?: string };
  items?: RetirementItem[] | { data: RetirementItem[] };
};

export type Retirement = {
  id: number;
  retirementNo?: string;
  retirement_date?: string;
  remarks?: string | null;
  amount?: number;
  status?: string;
  status_label?: string;
  currency?: { code?: string };
  currency_code?: string;
  ledger_id?: number | null;
  ledger?: { id?: number; name?: string } | null;
  requisition_approval_id?: number | null;
  creator?: { id?: number | string; name?: string };
  items?: RetirementItem[];
  latest_approval?: RetirementApproval | null;
  approval?: RetirementApproval | null;
  approvals?: RetirementApproval[] | { data: RetirementApproval[] };
  next_approval_level?: {
    id?: number;
    is_final?: number | boolean;
    can_finalize?: number | boolean;
    role?: { name?: string };
  } | null;
  attachments_count?: number;
  requisition?: {
    id?: number;
    requisitionNo?: string;
    currency?: { code?: string };
    cost_center?: { name?: string };
  };
  imprest_approval?: {
    id?: number;
    amount?: number;
    total_retired?: number;
    requisition?: {
      requisitionNo?: string;
      currency?: { code?: string };
      cost_center?: { name?: string };
    };
  };
};

// Same query params as web Retirements.tsx queryOptions.
export type RetirementsFilters = {
  cost_center_ids: number[];
  next_approval_role_id: number | null;
  from: string | null;
  to: string | null;
};

// Web imprestRetirementServices.js; its /api/imprest-retirement* routes forward unchanged.
export const retirementsApi = {
  async list(params: { page: number; limit: number; keyword: string } & RetirementsFilters) {
    const { data } = await api.get<Paginated<Retirement>>('/imprest-retirements', { params });
    return data;
  },
  // Web ImprestRetirementListItem: the retirements of one approved imprest.
  async forApproval(requisitionApprovalId: number) {
    const { data } = await api.get<Paginated<Retirement> | Retirement[]>('/imprest-retirements', {
      params: { requisition_approval_id: requisitionApprovalId, limit: 20 },
    });
    return Array.isArray(data) ? data : (data?.data ?? []);
  },
  async add(payload: Record<string, unknown>) {
    const { data } = await api.post<{
      message?: string;
      id?: number;
      data?: { id?: number; retirement?: { id?: number } };
      retirement?: { id?: number };
      imprest_retirement?: { id?: number };
    }>('/imprest-retirements', payload);
    return data;
  },
  async show(id: number) {
    const { data } = await api.get<Retirement>(`/imprest-retirements/${id}`);
    return data;
  },
  async update(payload: { id: number } & Record<string, unknown>) {
    const { data } = await api.put<{ message?: string }>(
      `/imprest-retirements/${payload.id}`,
      payload
    );
    return data;
  },
  async remove(id: number) {
    const { data } = await api.delete<{ message?: string }>(`/imprest-retirements/${id}`);
    return data;
  },
  async submit(id: number) {
    const { data } = await api.post<{ message?: string }>(`/imprest-retirements/${id}/submit`);
    return data;
  },
  async approve(payload: Record<string, unknown>) {
    const { data } = await api.post<{ message?: string }>('/imprest-retirement-approvals', payload);
    return data;
  },
  async showApproval(id: number) {
    const { data } = await api.get<RetirementApproval>(`/imprest-retirement-approvals/${id}`);
    return data;
  },
  async updateApproval(payload: { id: number } & Record<string, unknown>) {
    const { data } = await api.put<{ message?: string }>(
      `/imprest-retirement-approvals/${payload.id}`,
      payload
    );
    return data;
  },
  async revokeApproval({ approvalId, remarks = '' }: { approvalId: number; remarks?: string }) {
    const { data } = await api.delete<{ message?: string }>(
      `/imprest-retirement-approvals/${approvalId}`,
      { data: { remarks } }
    );
    return data;
  },
};

// web: approvals may come as an array or paginated { data }.
export const retirementApprovals = (retirement?: Retirement | null): RetirementApproval[] => {
  const approvals = retirement?.approvals;
  if (Array.isArray(approvals)) return approvals;
  return Array.isArray(approvals?.data) ? approvals.data : [];
};

// web: approval items may come as an array or { data }.
export const approvalItems = (approval?: RetirementApproval | null): RetirementItem[] => {
  const items = approval?.items;
  if (Array.isArray(items)) return items;
  return Array.isArray(items?.data) ? items.data : [];
};
