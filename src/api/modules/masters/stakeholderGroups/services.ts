import { api } from '../../../client';
import type { PageResult, Stakeholder, StakeholderGroup } from '../types';

export const stakeholderGroupsApi = {
  // Web: stakeholderGroupServices.getList → /api/masters/stakeholderGroups →
  // GET /stakeholder-groups.
  async list(params: { page: number; limit: number; keyword?: string }) {
    const { data } = await api.get<PageResult<StakeholderGroup>>('/stakeholder-groups', {
      params,
    });
    return data;
  },

  // Web: stakeholderGroupServices.getSelectOptions → /api/masters/stakeholderGroups →
  // GET /stakeholder-groups.
  async listAll() {
    const { data } = await api.get<StakeholderGroup[]>('/stakeholder-groups');
    return data;
  },

  // Web: stakeholderGroupServices.add → /api/masters/stakeholderGroups/add →
  // POST /stakeholder-groups.
  async create(values: { name: string; description?: string }) {
    const { data } = await api.post('/stakeholder-groups', values);
    return data;
  },

  // Web: stakeholderGroupServices.update → /api/masters/stakeholderGroups/{id}/update →
  // PUT /stakeholder-groups/{id}.
  async update(values: { id: string | number; name: string; description?: string }) {
    const { data } = await api.put(`/stakeholder-groups/${values.id}`, values);
    return data;
  },

  // Web: stakeholderGroupServices.delete → /api/masters/stakeholderGroups/{id}/delete →
  // DELETE /stakeholder-groups/{id}.
  async remove(id: string | number) {
    const { data } = await api.delete(`/stakeholder-groups/${id}`);
    return data;
  },

  // Web: stakeholderGroupServices.getMembers → /api/masters/stakeholderGroups/{id}/stakeholders →
  // GET /stakeholder-groups/{id}/stakeholders.
  async listMembers(params: {
    id: string | number;
    page: number;
    limit: number;
    keyword?: string;
  }) {
    const { id, ...query } = params;
    const { data } = await api.get<PageResult<Stakeholder>>(
      `/stakeholder-groups/${id}/stakeholders`,
      { params: query }
    );
    return data;
  },

  // Web: stakeholderGroupServices.addStakeholders →
  // /api/masters/stakeholderGroups/{id}/stakeholders → POST /stakeholder-groups/{id}/stakeholders.
  async addMembers(id: string | number, stakeholder_ids: (number | string)[]) {
    const { data } = await api.post(`/stakeholder-groups/${id}/stakeholders`, {
      stakeholder_ids,
    });
    return data;
  },

  // Web: stakeholderGroupServices.removeStakeholder →
  // /api/masters/stakeholderGroups/{id}/stakeholders/{stakeholderId}/remove →
  // DELETE /stakeholder-groups/{id}/stakeholders/{stakeholderId}.
  async removeMember(id: string | number, stakeholderId: string | number) {
    const { data } = await api.delete(`/stakeholder-groups/${id}/stakeholders/${stakeholderId}`);
    return data;
  },
};
