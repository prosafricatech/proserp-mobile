// Port of farmServices in live-repo bioProduction/bio-production-services.js
// (crud('/api/bioProduction/farms')). The BFF (lib/utils/bioProductionProxy.ts) forwards
// /api/bioProduction/farms[/{id}] unchanged to /bio-production/farms[/{id}].

import { api } from '../../../client';
import type { BioFarm, BioFarmPayload, BioListParams, BioMessage, BioPage, WithId } from '../types';

const path = '/bio-production/farms';

export const farmsApi = {
  // Web crud getList: page (default 1) and limit (default 10) with every other param.
  // Web: farmServices.getList → /api/bioProduction/farms → GET /bio-production/farms.
  async list({ page = 1, limit = 10, ...params }: BioListParams = {}) {
    const { data } = await api.get<BioPage<BioFarm>>(path, {
      params: { page, limit, ...params },
    });
    return data;
  },

  // Web: farmServices.get → /api/bioProduction/farms/{id} → GET /bio-production/farms/{id}.
  async get(id: number) {
    const { data } = await api.get<BioFarm>(`${path}/${id}`);
    return data;
  },

  // Web: farmServices.add → /api/bioProduction/farms → POST /bio-production/farms.
  async create(payload: BioFarmPayload) {
    const { data } = await api.post<BioMessage>(path, payload);
    return data;
  },

  // Web crud update sends the id in the body too.
  // Web: farmServices.update → /api/bioProduction/farms/{id} → PUT /bio-production/farms/{id}.
  async update(payload: WithId<BioFarmPayload>) {
    const { data } = await api.put<BioMessage>(`${path}/${payload.id}`, payload);
    return data;
  },

  // Web: farmServices.delete → /api/bioProduction/farms/{id} → DELETE /bio-production/farms/{id}.
  async remove(id: number) {
    const { data } = await api.delete<BioMessage>(`${path}/${id}`);
    return data;
  },
};
