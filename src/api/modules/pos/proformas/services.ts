import { api } from '../../../client';
import type { PageResult } from '../../masters/types';
import type { Proforma, ProformaListParams, ProformaPayload } from './types';

type Message = { message?: string };

// Port of live-repo pos/proformaInvoices/proforma-services.js. Web calls the Next BFF routes in
// src/app/api/pos/proforma/**; these are the backend URLs those handlers forward to.
export const proformasApi = {
  // Web: getList → /api/pos/proforma → GET /proforma-invoice (every query param forwarded).
  async list(params: ProformaListParams) {
    const { data } = await api.get<PageResult<Proforma>>('/proforma-invoice', { params });
    return data;
  },

  // Web: getProformaRemarks → /api/pos/proforma/getProformaRemarks →
  // GET /proforma-invoice-remarks.
  async remarks() {
    const { data } = await api.get<string[]>('/proforma-invoice-remarks');
    return Array.isArray(data) ? data : [];
  },

  // Web: getProformaDetails → /api/pos/proforma/{id}/show → GET /proforma-invoice/{id}.
  async show(id: number) {
    const { data } = await api.get<Proforma>(`/proforma-invoice/${id}`);
    return data;
  },

  // Web: add → /api/pos/proforma/add → POST /proforma-invoice.
  async create(proforma: ProformaPayload) {
    const { data } = await api.post<Message>('/proforma-invoice', proforma);
    return data;
  },

  // Web: update → /api/pos/proforma/{id}/update → PUT /proforma-invoice/{id}.
  async update(proforma: ProformaPayload & { id: number }) {
    const { data } = await api.put<Message>(`/proforma-invoice/${proforma.id}`, proforma);
    return data;
  },

  // Web: deleteProforma → /api/pos/proforma/{id}/delete → DELETE /proforma-invoice/{id}.
  async remove(id: number) {
    const { data } = await api.delete<Message>(`/proforma-invoice/${id}`);
    return data;
  },
};
