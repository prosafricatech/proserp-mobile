import { api } from '../../../client';
import type { CostCenter, OrganizationUser, PageResult } from '../types';

export const costCentersApi = {
  // Web: costCenterservices.getList → /api/accountsAndFinance/cost-centers → GET /cost-centers.
  async list(params: { page: number; limit: number; keyword?: string }) {
    const { data } = await api.get<PageResult<CostCenter>>('/cost-centers', {
      params,
    });
    return data;
  },

  // Web: costCenterservices.getCostCenters →
  // /api/accountsAndFinance/cost-centers/all-cost-centers → GET /all-cost-centers?type=all.
  async listAll() {
    const { data } = await api.get<CostCenter[]>('/all-cost-centers', { params: { type: 'all' } });
    return data;
  },

  // Web: costCenterservices.costCenterDetails →
  // /api/accountsAndFinance/cost-centers/{id}/costCenterDetails → GET /cost-centers/{id}.
  async details(id: string | number) {
    const { data } = await api.get(`/cost-centers/${id}`);
    return data;
  },

  // Web: organizationServices.getOrganizationUsers → /api/organizations/{id}/getOrganizationUsers →
  // GET /organizations/{id}/users. The handler reads `keyword` but never forwards it, so the
  // backend always returns every user; search on the device (CostCenterForm does).
  async organizationUsers(organizationId: string | number) {
    const { data } = await api.get<OrganizationUser[]>(`/organizations/${organizationId}/users`);
    return data;
  },

  // Web: costCenterservices.add → /api/accountsAndFinance/cost-centers/add → POST /cost-centers.
  async create(values: {
    name: string;
    description?: string | null;
    user_ids: (number | string)[];
  }) {
    const { data } = await api.post('/cost-centers', values);
    return data;
  },

  // Web: costCenterservices.update → /api/accountsAndFinance/cost-centers/{id}/update →
  // PUT /cost-centers/{id}.
  async update(values: CostCenter & { user_ids: (number | string)[] }) {
    const { data } = await api.put(`/cost-centers/${values.id}`, values);
    return data;
  },

  // A project's team is its cost center's users (web ProjectUsersForm / ProjectUserAction).
  // Web: ProjectUsersForm → /api/accountsAndFinance/cost-centers/{id}/costCenterUsers → GET /cost-centers/{id}/users.
  async users(id: string | number) {
    const { data } = await api.get<OrganizationUser[]>(`/cost-centers/${id}/users`);
    return data;
  },

  // Web: ProjectUsersForm → /api/accountsAndFinance/cost-centers/{id}/attach-users → PUT /cost-centers/{id}/attach-users.
  async attachUsers(id: string | number, user_ids: (number | string)[]) {
    const { data } = await api.put<{ message?: string }>(`/cost-centers/${id}/attach-users`, {
      user_ids,
    });
    return data;
  },

  // Web: detachUsers → /api/accountsAndFinance/cost-centers/{id}/detach-users → PUT /cost-centers/{id}/detach-users.
  async detachUsers(id: string | number, user_ids: (number | string)[]) {
    const { data } = await api.put<{ message?: string }>(`/cost-centers/${id}/detach-users`, {
      user_ids,
    });
    return data;
  },
};
