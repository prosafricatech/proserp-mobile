// Port of live-repo production/batches/productionBatchesServices.js (web BFF group
// /api/manufacturing/batches): the user's work centers, the batches list, a batch's details,
// save, delete, and the expenses manifest the batch form picks other expenses from.
// Every BFF route below forwards to the backend unchanged unless its comment says otherwise.
//
// Not here, on purpose:
// - deleteProduction (BFF [id]/deleteProduction, the same DELETE as remove) has no caller on web.
// - The batch form deletes a saved inventory consumption with inventoryConsumptionsApi.remove(id)
//   (src/api/modules/procurement/inventoryConsumptions/services.ts; web
//   inventoryConsumptionsServices.delete → DELETE /inventory-consumptions/{id}).
// - The inventory inputs read stock with productsApi.storeBalances
//   (src/api/modules/procurement/products/services.ts; web productServices.getStoreBalances →
//   GET /products/{id}/balances).

import { api } from '../../../client';
import type {
  ExpensesManifestParams,
  ExpensesManifestRow,
  MfgMessage,
  MfgPage,
  ProductionBatch,
  ProductionBatchDetail,
  ProductionBatchesListParams,
  ProductionBatchPayload,
  WorkCenter,
} from '../types';

const path = '/production-batches';

export const productionBatchesApi = {
  // The work centers the user works at (the batches page picker and the reports' work center
  // filter). Web asks with `type: 'work center'` and the BFF passes it on. POS's
  // posCounterApi.userOutlets calls the same endpoint without a type, so this is separate.
  // Web: getUserWorkCenters → /api/manufacturing/batches/{userId}/getUserWorkCenters → GET /pos/user_outlets/{userId}.
  async userWorkCenters(userId: number | string) {
    const { data } = await api.get<WorkCenter[] | { data: WorkCenter[] }>(
      `/pos/user_outlets/${userId}`,
      { params: { type: 'work center' } }
    );
    return Array.isArray(data) ? data : (data?.data ?? []);
  },

  // A work center's batches. Web sends keyword, work_center_id, page and limit (default 10); the
  // BFF forwards the whole query string.
  // Web: getProductionBatches → /api/manufacturing/batches/getProductionBatches → GET /production-batches.
  async list({ page = 1, limit = 10, keyword = '', ...filters }: ProductionBatchesListParams) {
    const { data } = await api.get<MfgPage<ProductionBatch>>(path, {
      params: { keyword, ...filters, page, limit },
    });
    return data;
  },

  // Web: showBatchDetails → /api/manufacturing/batches/{id}/showBatchDetails → GET /production-batches/{id}.
  async show(id: number) {
    const { data } = await api.get<ProductionBatchDetail>(`${path}/${id}`);
    return data;
  },

  // Web: addProduction → /api/manufacturing/batches/addProduction → POST /production-batches.
  async add(payload: ProductionBatchPayload) {
    const { data } = await api.post<MfgMessage>(path, payload);
    return data;
  },

  // Web sends the whole form, id included.
  // Web: updateProduction → /api/manufacturing/batches/{id}/updateProduction → PUT /production-batches/{id}.
  async update(payload: ProductionBatchPayload & { id: number }) {
    const { data } = await api.put<MfgMessage>(`${path}/${payload.id}`, payload);
    return data;
  },

  // Web: deleteProductionBatch → /api/manufacturing/batches/{id}/deleteProductionBatch → DELETE /production-batches/{id}.
  async remove(id: number) {
    const { data } = await api.delete<MfgMessage>(`${path}/${id}`);
    return data;
  },

  // The journals the batch form's Other expenses tab offers. Axios sends the lists as
  // `cost_center_ids[]` and `journalable_types[]`, as web does; the BFF forwards them unchanged.
  // Web: expensesManifest → /api/manufacturing/batches/expensesManifest → GET /accounts/expenses-manifest.
  async expensesManifest(params: ExpensesManifestParams) {
    const { data } = await api.get<ExpensesManifestRow[]>('/accounts/expenses-manifest', {
      params,
    });
    return Array.isArray(data) ? data : [];
  },
};
