// Port of speciesTemplateServices in live-repo bioProduction/bio-production-services.js
// (crud('/api/bioProduction/speciesTemplates')). The BFF (lib/utils/bioProductionProxy.ts)
// forwards /api/bioProduction/speciesTemplates[/{id}] to /bio-production/species-templates[/{id}].

import { api } from '../../../client';
import type {
  BioListParams,
  BioMessage,
  BioPage,
  BioSpeciesTemplate,
  BioSpeciesTemplatePayload,
  WithId,
} from '../types';

const path = '/bio-production/species-templates';

export const speciesTemplatesApi = {
  // Web crud getList: page (default 1) and limit (default 10) with every other param.
  // Web: speciesTemplateServices.getList → /api/bioProduction/speciesTemplates → GET /bio-production/species-templates.
  async list({ page = 1, limit = 10, ...params }: BioListParams = {}) {
    const { data } = await api.get<BioPage<BioSpeciesTemplate>>(path, {
      params: { page, limit, ...params },
    });
    return data;
  },

  // The template with its stages, feeding bands and products.
  // Web: speciesTemplateServices.get → /api/bioProduction/speciesTemplates/{id} → GET /bio-production/species-templates/{id}.
  async get(id: number) {
    const { data } = await api.get<BioSpeciesTemplate>(`${path}/${id}`);
    return data;
  },

  // Web: speciesTemplateServices.add → /api/bioProduction/speciesTemplates → POST /bio-production/species-templates.
  async create(payload: BioSpeciesTemplatePayload) {
    const { data } = await api.post<BioMessage>(path, payload);
    return data;
  },

  // Web crud update sends the id in the body too.
  // Web: speciesTemplateServices.update → /api/bioProduction/speciesTemplates/{id} → PUT /bio-production/species-templates/{id}.
  async update(payload: WithId<BioSpeciesTemplatePayload>) {
    const { data } = await api.put<BioMessage>(`${path}/${payload.id}`, payload);
    return data;
  },

  // Web: speciesTemplateServices.delete → /api/bioProduction/speciesTemplates/{id} → DELETE /bio-production/species-templates/{id}.
  async remove(id: number) {
    const { data } = await api.delete<BioMessage>(`${path}/${id}`);
    return data;
  },
};
