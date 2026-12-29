import { api } from '../../../client';
import type { PageResult, Stakeholder, StakeholderType } from '../types';

export type StakeholderInput = Partial<Stakeholder> & {
  name: string;
  type: StakeholderType;
  ledger_type?: 'receivable' | 'payable';
  group_ids?: (number | string)[];
};

export const stakeholdersApi = {
  // Web: stakeholderServices.getList → /api/masters/stakeholders → GET /stakeholders
  // (the handler forwards keyword, page and limit only). Web callers also pass `type`, which the
  // handler drops; mobile never sends it, because `GET /stakeholders?type=…` is the options
  // request (see listOptions) and its answer is not a page.
  async list(params: { page: number; limit: number; keyword?: string }) {
    const { page, limit, keyword } = params;
    const { data } = await api.get<PageResult<Stakeholder>>('/stakeholders', {
      params: { page, limit, keyword },
    });
    return data;
  },

  // Web: stakeholderServices.getSelectOptions → /api/masters/stakeholders/options →
  // GET /stakeholders?type={type}.
  async listOptions(type = 'all') {
    const { data } = await api.get<Stakeholder[] | PageResult<Stakeholder>>('/stakeholders', {
      params: { type },
    });
    return Array.isArray(data) ? data : data.data;
  },

  // Web: stakeholderServices.getLedgers → GET /stakeholders/{id}/ledgers.
  async ledgers(params: { stakeholder_id: number | string; type: string }) {
    const { data } = await api.get<
      { id: number; name: string }[] | { data: { id: number; name: string }[] }
    >(`/stakeholders/${params.stakeholder_id}/ledgers`, { params });
    return Array.isArray(data) ? data : (data?.data ?? []);
  },

  // Web: stakeholderServices.add → /api/masters/stakeholders/add → POST /stakeholders.
  async create(values: StakeholderInput) {
    const { data } = await api.post('/stakeholders', values);
    return data;
  },

  // Web: stakeholderServices.update → /api/masters/stakeholders/{id}/update →
  // PUT /stakeholders/{id}.
  async update(values: StakeholderInput & { id: string | number }) {
    const { data } = await api.put(`/stakeholders/${values.id}`, values);
    return data;
  },

  // Web: stakeholderServices.delete → /api/masters/stakeholders/{id}/delete →
  // DELETE /stakeholders/{id}.
  async remove(id: string | number) {
    const { data } = await api.delete(`/stakeholders/${id}`);
    return data;
  },
};
