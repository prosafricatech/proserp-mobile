// Port of productionUnitServices in live-repo bioProduction/bio-production-services.js
// (crud('/api/bioProduction/productionUnits') plus addMany, moveToGroup and getEnvironment).
// The BFF (lib/utils/bioProductionProxy.ts and productionUnits/[id]/environment) forwards
// /api/bioProduction/productionUnits/... to /bio-production/production-units/....

import { api } from '../../../client';
import type {
  BioBulkUnitsPayload,
  BioListParams,
  BioMessage,
  BioMoveToGroupPayload,
  BioPage,
  BioProductionUnit,
  BioProductionUnitPayload,
  BioUnitEnvironment,
  WithId,
} from '../types';

const path = '/bio-production/production-units';

export const productionUnitsApi = {
  // Web crud getList: page (default 1) and limit (default 10) with every other param
  // (keyword; the list's farm_id, group_id and type filters; the pickers' farm_id and status).
  // Web: productionUnitServices.getList → /api/bioProduction/productionUnits → GET /bio-production/production-units.
  async list({ page = 1, limit = 10, ...params }: BioListParams = {}) {
    const { data } = await api.get<BioPage<BioProductionUnit>>(path, {
      params: { page, limit, ...params },
    });
    return data;
  },

  // Web: productionUnitServices.get → /api/bioProduction/productionUnits/{id} → GET /bio-production/production-units/{id}.
  async get(id: number) {
    const { data } = await api.get<BioProductionUnit>(`${path}/${id}`);
    return data;
  },

  // Web: productionUnitServices.add → /api/bioProduction/productionUnits → POST /bio-production/production-units.
  async create(payload: BioProductionUnitPayload) {
    const { data } = await api.post<BioMessage>(path, payload);
    return data;
  },

  // Web crud update sends the id in the body too.
  // Web: productionUnitServices.update → /api/bioProduction/productionUnits/{id} → PUT /bio-production/production-units/{id}.
  async update(payload: WithId<BioProductionUnitPayload>) {
    const { data } = await api.put<BioMessage>(`${path}/${payload.id}`, payload);
    return data;
  },

  // Web: productionUnitServices.delete → /api/bioProduction/productionUnits/{id} → DELETE /bio-production/production-units/{id}.
  async remove(id: number) {
    const { data } = await api.delete<BioMessage>(`${path}/${id}`);
    return data;
  },

  // Web: productionUnitServices.addMany → /api/bioProduction/productionUnits/bulk → POST /bio-production/production-units/bulk.
  async createMany(payload: BioBulkUnitsPayload) {
    const { data } = await api.post<BioMessage>(`${path}/bulk`, payload);
    return data;
  },

  // Web: productionUnitServices.moveToGroup → /api/bioProduction/productionUnits/move-to-group → POST /bio-production/production-units/move-to-group.
  async moveToGroup(payload: BioMoveToGroupPayload) {
    const { data } = await api.post<BioMessage>(`${path}/move-to-group`, payload);
    return data;
  },

  // UnitEnvironment sends { days }.
  // Web: productionUnitServices.getEnvironment → /api/bioProduction/productionUnits/{id}/environment → GET /bio-production/production-units/{id}/environment.
  async environment(id: number, params: { days?: number } = {}) {
    const { data } = await api.get<BioUnitEnvironment>(`${path}/${id}/environment`, { params });
    return data;
  },
};
