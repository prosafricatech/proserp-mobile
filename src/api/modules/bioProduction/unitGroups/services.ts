// Port of unitGroupServices in live-repo bioProduction/bio-production-services.js
// (crud('/api/bioProduction/unitGroups')). The BFF (lib/utils/bioProductionProxy.ts) forwards
// /api/bioProduction/unitGroups[/{id}] to /bio-production/unit-groups[/{id}].

import { api } from '../../../client';
import type {
  BioListParams,
  BioMessage,
  BioPage,
  BioUnitGroup,
  BioUnitGroupPayload,
  WithId,
} from '../types';

const path = '/bio-production/unit-groups';

export const unitGroupsApi = {
  // Web crud getList: page (default 1) and limit (default 10) with every other param
  // (farm_id, status, keyword).
  // Web: unitGroupServices.getList → /api/bioProduction/unitGroups → GET /bio-production/unit-groups.
  async list({ page = 1, limit = 10, ...params }: BioListParams = {}) {
    const { data } = await api.get<BioPage<BioUnitGroup>>(path, {
      params: { page, limit, ...params },
    });
    return data;
  },

  // Web: unitGroupServices.get → /api/bioProduction/unitGroups/{id} → GET /bio-production/unit-groups/{id}.
  async get(id: number) {
    const { data } = await api.get<BioUnitGroup>(`${path}/${id}`);
    return data;
  },

  // Web: unitGroupServices.add → /api/bioProduction/unitGroups → POST /bio-production/unit-groups.
  async create(payload: BioUnitGroupPayload) {
    const { data } = await api.post<BioMessage>(path, payload);
    return data;
  },

  // Web crud update sends the id in the body too.
  // Web: unitGroupServices.update → /api/bioProduction/unitGroups/{id} → PUT /bio-production/unit-groups/{id}.
  async update(payload: WithId<BioUnitGroupPayload>) {
    const { data } = await api.put<BioMessage>(`${path}/${payload.id}`, payload);
    return data;
  },

  // Web: unitGroupServices.delete → /api/bioProduction/unitGroups/{id} → DELETE /bio-production/unit-groups/{id}.
  async remove(id: number) {
    const { data } = await api.delete<BioMessage>(`${path}/${id}`);
    return data;
  },
};
