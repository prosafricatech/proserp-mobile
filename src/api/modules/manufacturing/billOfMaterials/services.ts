// Port of live-repo production/boms/billOfMaterialsServices.js (web BFF group
// /api/manufacturing/boms): the BOMs list, the options "Use BOM" picks from, a BOM's details,
// save and delete. Every BFF route below forwards to the backend unchanged unless its comment
// says otherwise. The BFF route [id]/show (GET /boms/{id}) has no caller on web; show() below is
// the billOfMaterialDetails route, which calls the same endpoint.

import { api } from '../../../client';
import type {
  BillOfMaterial,
  BillOfMaterialDetail,
  BillOfMaterialPayload,
  BomOption,
  MfgListParams,
  MfgMessage,
  MfgPage,
} from '../types';

const path = '/boms';

export const billOfMaterialsApi = {
  // The BFF keeps only keyword, page and limit ('', 1 and 10 when missing).
  // Web: getList → /api/manufacturing/boms → GET /boms.
  async list({ keyword = '', page = 1, limit = 10 }: MfgListParams = {}) {
    const { data } = await api.get<MfgPage<BillOfMaterial>>(path, {
      params: { keyword, page, limit },
    });
    return data;
  },

  // Every BOM as `{ id, bomNo, product_name }` (the "Use BOM" picker of the batch form).
  // Web: getBOMs → /api/manufacturing/boms/getBOMs → GET /bom-options.
  async options() {
    const { data } = await api.get<BomOption[] | { data: BomOption[] }>('/bom-options');
    return Array.isArray(data) ? data : (data?.data ?? []);
  },

  // A BOM with its items and their alternatives (View, Edit and "Use BOM").
  // Web: billOfMaterialDetails → /api/manufacturing/boms/{id}/billOfMaterialDetails → GET /boms/{id}.
  async show(id: number) {
    const { data } = await api.get<BillOfMaterialDetail>(`${path}/${id}`);
    return data;
  },

  // Web: addBillOfMaterials → /api/manufacturing/boms/add → POST /boms.
  async add(payload: BillOfMaterialPayload) {
    const { data } = await api.post<MfgMessage>(path, payload);
    return data;
  },

  // Web sends the whole form, id included.
  // Web: updateBillOfMaterial → /api/manufacturing/boms/{id}/update → PUT /boms/{id}.
  async update(payload: BillOfMaterialPayload & { id: number }) {
    const { data } = await api.put<MfgMessage>(`${path}/${payload.id}`, payload);
    return data;
  },

  // Web: delete → /api/manufacturing/boms/{id}/delete → DELETE /boms/{id}.
  async remove(id: number) {
    const { data } = await api.delete<MfgMessage>(`${path}/${id}`);
    return data;
  },
};
