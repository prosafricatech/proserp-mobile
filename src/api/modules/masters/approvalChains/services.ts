import { api } from '../../../client';

type Named = { id: number; name: string };

// live-repo masters/approvalChains/ApprovalChainType.tsx.
export type ApprovalChain = {
  id: number;
  process_type: string;
  cost_center_id: number | null;
  cost_center?: Named | null;
  department_id: number | null;
  department?: Named | null;
  remarks?: string | null;
  status: 'active' | string;
};

export type ApprovalChainLevel = {
  id?: number;
  approval_chain_id?: number;
  position_index?: number | null;
  can_finalize?: number;
  can_override?: number;
  label?: string;
  remarks?: string | null;
  role_id?: number;
  role?: Named | null;
  status: 'active' | 'inactive' | string;
};

// A level added in the new-chain form before the chain exists.
export type ApprovalChainItem = {
  can_finalize: number;
  can_override: number;
  label: string;
  remarks?: string;
  role_id: number | null;
  role: Named | null;
};

export type ApprovalChainStatus = 'all' | 'Active' | 'Inactive';

export type ApprovalChainsFilters = { status: ApprovalChainStatus };

const list = <T>(data: T[] | { data: T[] }) => (Array.isArray(data) ? data : (data?.data ?? []));

// approvalChainsServices.js; the BFF routes rewrite to these backend paths.
export const approvalChainsApi = {
  // Web: approvalChainsServices.getList → /api/masters/approvalChains → GET /approval-chains.
  async list(params: { page: number; limit: number; keyword: string } & ApprovalChainsFilters) {
    const { data } = await api.get('/approval-chains', { params });
    return data;
  },

  // Web: approvalChainsServices.getApprovalChainLevels →
  // /api/masters/approvalChains/{id}/getApprovalChainLevels → GET /approval-chains/{id}/levels.
  async levels(chainId: number, status: ApprovalChainStatus) {
    const { data } = await api.get<ApprovalChainLevel[] | { data: ApprovalChainLevel[] }>(
      `/approval-chains/${chainId}/levels`,
      { params: { status } }
    );
    return list(data);
  },

  // Web: approvalChainsServices.addApprovalChains →
  // /api/masters/approvalChains/addApprovalChains → POST /approval-chains.
  async add(chain: Record<string, unknown>) {
    const { data } = await api.post<{ message?: string }>('/approval-chains', chain);
    return data;
  },

  // Web: approvalChainsServices.editApprovalChain → /api/masters/approvalChains/{id}/update →
  // PUT /approval-chains/{id}.
  async update(chain: { id: number } & Record<string, unknown>) {
    const { data } = await api.put<{ message?: string }>(`/approval-chains/${chain.id}`, chain);
    return data;
  },

  // Web: approvalChainsServices.activateChain → /api/masters/approvalChains/{id}/activateChain →
  // PUT /approval-chains/{id}/restore.
  async activate(chain: ApprovalChain) {
    const { data } = await api.put<{ message?: string }>(
      `/approval-chains/${chain.id}/restore`,
      chain
    );
    return data;
  },

  // Web: approvalChainsServices.deactivateChain → /api/masters/approvalChains/{id}/delete →
  // DELETE /approval-chains/{id}.
  async deactivate(id: number) {
    const { data } = await api.delete<{ message?: string }>(`/approval-chains/${id}`);
    return data;
  },

  // Web: approvalChainsServices.addNewChainLevel → /api/masters/approvalChains/addNewChainLevel →
  // POST /approval-chain-levels.
  async addLevel(level: Record<string, unknown>) {
    const { data } = await api.post<{ message?: string }>('/approval-chain-levels', level);
    return data;
  },

  // Web: approvalChainsServices.editApprovalChainLevel →
  // /api/masters/approvalChains/{id}/editApprovalChainLevel → PUT /approval-chain-levels/{id}.
  async updateLevel(level: { id: number } & Record<string, unknown>) {
    const { data } = await api.put<{ message?: string }>(
      `/approval-chain-levels/${level.id}`,
      level
    );
    return data;
  },

  // Web: approvalChainsServices.activateLevel → /api/masters/approvalChains/{id}/activateLevel →
  // PUT /approval-chain-levels/{id}/restore.
  async activateLevel(level: ApprovalChainLevel) {
    const { data } = await api.put<{ message?: string }>(
      `/approval-chain-levels/${level.id}/restore`,
      level
    );
    return data;
  },

  // Web: approvalChainsServices.deactivateLevel →
  // /api/masters/approvalChains/{id}/deactivateLevel → DELETE /approval-chain-levels/{id}.
  async deactivateLevel(id: number) {
    const { data } = await api.delete<{ message?: string }>(`/approval-chain-levels/${id}`);
    return data;
  },

  // Web: organizationServices.getRoles → /api/organizations/{id}/roles →
  // GET /organizations/{id}/roles.
  async roles(organizationId: string | number) {
    const { data } = await api.get<Named[] | { data: Named[] }>(
      `/organizations/${organizationId}/roles`
    );
    return list(data);
  },

  // Web: humanResourcesServices.getAllDepartments →
  // /api/humanResources/departments/all_departments → GET /departments.
  async departments() {
    const { data } = await api.get<Named[] | { data: Named[] }>('/departments');
    return list(data);
  },
};
