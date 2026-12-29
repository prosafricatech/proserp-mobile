// Port of measurementParameterServices in live-repo bioProduction/bio-production-services.js
// (crud('/api/bioProduction/measurementParameters')). The BFF (lib/utils/bioProductionProxy.ts)
// forwards /api/bioProduction/measurementParameters[/{id}] to
// /bio-production/measurement-parameters[/{id}].

import { api } from '../../../client';
import type {
  BioListParams,
  BioMeasurementParameter,
  BioMeasurementParameterPayload,
  BioMessage,
  BioPage,
  WithId,
} from '../types';

const path = '/bio-production/measurement-parameters';

export const measurementParametersApi = {
  // Web crud getList: page (default 1) and limit (default 10) with every other param.
  // Web: measurementParameterServices.getList → /api/bioProduction/measurementParameters → GET /bio-production/measurement-parameters.
  async list({ page = 1, limit = 10, ...params }: BioListParams = {}) {
    const { data } = await api.get<BioPage<BioMeasurementParameter>>(path, {
      params: { page, limit, ...params },
    });
    return data;
  },

  // Web: measurementParameterServices.get → /api/bioProduction/measurementParameters/{id} → GET /bio-production/measurement-parameters/{id}.
  async get(id: number) {
    const { data } = await api.get<BioMeasurementParameter>(`${path}/${id}`);
    return data;
  },

  // Web: measurementParameterServices.add → /api/bioProduction/measurementParameters → POST /bio-production/measurement-parameters.
  async create(payload: BioMeasurementParameterPayload) {
    const { data } = await api.post<BioMessage>(path, payload);
    return data;
  },

  // Web crud update sends the id in the body too.
  // Web: measurementParameterServices.update → /api/bioProduction/measurementParameters/{id} → PUT /bio-production/measurement-parameters/{id}.
  async update(payload: WithId<BioMeasurementParameterPayload>) {
    const { data } = await api.put<BioMessage>(`${path}/${payload.id}`, payload);
    return data;
  },

  // Web: measurementParameterServices.delete → /api/bioProduction/measurementParameters/{id} → DELETE /bio-production/measurement-parameters/{id}.
  async remove(id: number) {
    const { data } = await api.delete<BioMessage>(`${path}/${id}`);
    return data;
  },
};
