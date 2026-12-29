import { api } from '../../../client';
import type { ProsRqPageRequest } from '../../../../components/list/ProsRqList/types';
import type { SalesOrder } from '../sales/types';
import type { SaleReceiptRow, UserOutlet } from './types';

// Port of the counter functions in live-repo pos/pos-services.js (BFF: src/app/api/pos/counter/).
// The Counter agent may add functions; keep these signatures stable.
export type CounterSalesFilters = { from?: string | null; to?: string | null; status?: string };

export type CounterSalesPage = {
  data: SalesOrder[];
  total?: number;
  current_page?: number;
  last_page?: number;
  per_page?: number;
};

export const posCounterApi = {
  // Web: getUserOutlets → /api/pos/counter/{userId}/getUserOutlets → GET /pos/user_outlets/{userId}.
  async userOutlets(userId: number | string) {
    const { data } = await api.get<UserOutlet[]>(`/pos/user_outlets/${userId}`);
    return data ?? [];
  },

  // Web: getCounterSales({ counterId, keyword, page, limit, from, to, status }) →
  // /api/pos/counter/{id}/getCounterSales → GET /pos/sales_counter/{id}/sales.
  async counterSales(counterId: number | string, params: ProsRqPageRequest<CounterSalesFilters>) {
    const { data } = await api.get<CounterSalesPage>(`/pos/sales_counter/${counterId}/sales`, {
      params: { counterId, ...params },
    });
    return data;
  },

  // Web: saleReceipts → /api/pos/counter/{id}/saleReceipts → GET /pos/sale/{id}/receipts.
  // The sale document's order statement lists these receipts with a running balance.
  async saleReceipts(saleId: number | string) {
    const { data } = await api.get<SaleReceiptRow[]>(`/pos/sale/${saleId}/receipts`);
    return data ?? [];
  },
};
