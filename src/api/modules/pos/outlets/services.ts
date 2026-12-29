import { api } from '../../../client';
import type {
  OutletMutationResponse,
  OutletPayload,
  PaginatedOutletResponse,
  ProjectOption,
} from './types';

// Port of live-repo pos/outlet/outlet-services.tsx (BFF: src/app/api/pos/outlet/**). These are
// the upstream backend URLs the route handlers call.
export const outletsApi = {
  // Web: outletServices.getList → /api/pos/outlet → GET /sales_outlet (the handler forwards
  // keyword, page and limit only).
  async list({ keyword, page, limit }: { keyword?: string; page: number; limit: number }) {
    const { data } = await api.get<PaginatedOutletResponse>('/sales_outlet', {
      params: { keyword: keyword ?? '', page, limit },
    });
    return data;
  },

  // Web: outletServices.add → /api/pos/outlet/add → POST /sales_outlet.
  async create(outlet: OutletPayload) {
    const { data } = await api.post<OutletMutationResponse>('/sales_outlet', outlet);
    return data;
  },

  // Web: outletServices.update → /api/pos/outlet/{id}]/update → PUT /sales_outlet/{id}.
  // The web client URL has a stray "]" after the id; the backend receives the same id here.
  async update(outlet: OutletPayload & { id: number | string }) {
    const { data } = await api.put<OutletMutationResponse>(`/sales_outlet/${outlet.id}`, outlet);
    return data;
  },

  // Web: outletServices.delete → /api/pos/outlet/{id}/delete → DELETE /sales_outlet/{id}.
  // Not offered in the UI: web's "Delete" menu item is commented out.
  async remove(id: number | string) {
    const { data } = await api.delete<OutletMutationResponse>(`/sales_outlet/${id}`);
    return data;
  },

  // Web: projectsServices.getList({ keyword, limit: 20 }) (the outlet form's ProjectSelector) →
  // /api/projectManagement/project → GET /projects (keyword, page, limit).
  async projectOptions(keyword: string) {
    const { data } = await api.get<{ data?: ProjectOption[] }>('/projects', {
      params: { keyword, page: 1, limit: 20 },
    });
    return data?.data ?? [];
  },
};
