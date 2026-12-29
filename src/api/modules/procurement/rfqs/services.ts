import { api } from '../../../client';
import type { PageResult } from '../../masters/types';
import type {
  RFQ,
  RFQComparison,
  RFQListRow,
  RFQPayload,
  RFQResponse,
  RFQResponsePayload,
} from './types';

type Message = { message?: string };

// Web RFQListItem reads `rfqDetails?.data || rfqDetails`: a single record may come wrapped.
const record = <T>(payload: T | { data: T }): T => {
  const wrapped = payload as { data?: T };
  return wrapped && typeof wrapped === 'object' && wrapped.data && !Array.isArray(wrapped.data)
    ? wrapped.data
    : (payload as T);
};

// Port of live-repo procurement/rfqs/rfq-services.js. The BFF handlers live under
// src/app/api/rfqs/** and src/app/api/rfq-responses/**; mobile calls their backend paths.
export const rfqsApi = {
  // Web: rfqServices.getList → /api/rfqs → GET /rfqs?{page, limit, keyword, status}.
  async list(params: { page: number; limit: number; keyword: string; status: string }) {
    const { data } = await api.get<PageResult<RFQListRow>>('/rfqs', { params });
    return data;
  },

  // Web: rfqServices.getOne → /api/rfqs/{id} → GET /rfqs/{id}.
  async show(id: number) {
    const { data } = await api.get<RFQ | { data: RFQ }>(`/rfqs/${id}`);
    return record(data);
  },

  // Web: rfqServices.add → /api/rfqs → POST /rfqs.
  async create(payload: RFQPayload) {
    const { data } = await api.post<Message>('/rfqs', payload);
    return data;
  },

  // Web: rfqServices.update → /api/rfqs/{id} → PUT /rfqs/{id}.
  async update(payload: RFQPayload & { id: number }) {
    const { data } = await api.put<Message>(`/rfqs/${payload.id}`, payload);
    return data;
  },

  // Web: rfqServices.delete → /api/rfqs/{id} → DELETE /rfqs/{id}.
  async remove(id: number) {
    const { data } = await api.delete<Message>(`/rfqs/${id}`);
    return data;
  },

  // Web: rfqServices.getComparison → /api/rfqs/{id}/comparison → GET /rfqs/{id}/comparison.
  async comparison(id: number) {
    const { data } = await api.get<RFQComparison | { data: RFQComparison }>(
      `/rfqs/${id}/comparison`
    );
    return record(data);
  },

  // Web: rfqServices.addResponse → /api/rfqs/{rfqId}/responses → POST /rfqs/{rfqId}/responses.
  async addResponse(rfqId: number, payload: RFQResponsePayload) {
    const { data } = await api.post<Message>(`/rfqs/${rfqId}/responses`, payload);
    return data;
  },

  // Web: rfqServices.getResponse → /api/rfqs/{id}/responses → GET /rfq-responses/{id}.
  async showResponse(id: number) {
    const { data } = await api.get<RFQResponse | { data: RFQResponse }>(`/rfq-responses/${id}`);
    return record(data);
  },

  // Web: rfqServices.updateResponse → /api/rfqs/{id}/responses → PUT /rfq-responses/{id}.
  async updateResponse(payload: RFQResponsePayload & { id: number }) {
    const { data } = await api.put<Message>(`/rfq-responses/${payload.id}`, payload);
    return data;
  },

  // Web: rfqServices.deleteResponse → /api/rfq-responses/{id} → DELETE /rfq-responses/{id}.
  async removeResponse(id: number) {
    const { data } = await api.delete<Message>(`/rfq-responses/${id}`);
    return data;
  },
};
