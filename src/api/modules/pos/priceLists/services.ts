import { api } from '../../../client';
import { appendFile, type PickedFile } from '../../../upload';
import type {
  PriceList,
  PriceListMutationResponse,
  PriceListPage,
  PriceListPayload,
} from './types';

export type PriceListsExcelPayload = {
  effective_date: string;
  sales_outlet_ids: (number | string)[];
  price_lists_excel: PickedFile;
};

export type CostInsightsParams = {
  cost_center_id: number;
  store_id: number;
  product_id: number;
  measurement_unit_id: number;
};

// Port of live-repo pos/priceLists/priceLists-services.js (BFF: src/app/api/pos/priceLists/**).
// These are the upstream backend URLs the route handlers call.
export const priceListsApi = {
  // Web: priceListServices.getList(params, fuelPriceLists) → /api/pos/priceLists →
  // GET /price_list (GET /fuel-stations/fuel-pricelists when fuelPriceLists is true). The
  // handler forwards every query parameter, fuelPriceLists included.
  async list(
    { keyword, page, limit }: { keyword?: string; page: number; limit: number },
    fuelPriceLists = false
  ) {
    const { data } = await api.get<PriceListPage>(
      fuelPriceLists ? '/fuel-stations/fuel-pricelists' : '/price_list',
      { params: { keyword: keyword ?? '', page, limit, fuelPriceLists } }
    );
    return data;
  },

  // Web: priceListServices.show → /api/pos/priceLists/{id}/show → GET /price_list/{id}.
  async show(id: number) {
    const { data } = await api.get<PriceList>(`/price_list/${id}`);
    return data;
  },

  // Web: priceListServices.add → /api/pos/priceLists/add → POST /price_list.
  async create(priceList: PriceListPayload) {
    const { data } = await api.post<PriceListMutationResponse>('/price_list', priceList);
    return data;
  },

  // Web: priceListServices.update → /api/pos/priceLists/{id}/update → PUT /price_list/{id}.
  async update(priceList: PriceListPayload & { id: number }) {
    const { data } = await api.put<PriceListMutationResponse>(
      `/price_list/${priceList.id}`,
      priceList
    );
    return data;
  },

  // Web: priceListServices.delete → /api/pos/priceLists/{id}/delete → DELETE /price_list/{id}.
  async remove(id: number) {
    const { data } = await api.delete<PriceListMutationResponse>(`/price_list/${id}`);
    return data;
  },

  // Web: priceListServices.getCostInsights → /api/pos/priceLists/{product_id}/getCostInsights →
  // GET /products/{product_id}/average-cost (every query parameter is forwarded).
  async costInsights(params: CostInsightsParams) {
    const { data } = await api.get<number>(`/products/${params.product_id}/average-cost`, {
      params,
    });
    return Number(data ?? 0);
  },

  // Web: priceListServices.importPriceListsExcel → /api/pos/priceLists/importPriceListsExcel
  // → POST /pricelist-excel-upload (multipart: price_lists_excel, sales_outlet_ids[],
  // effective_date).
  async importExcel({
    effective_date,
    sales_outlet_ids,
    price_lists_excel,
  }: PriceListsExcelPayload) {
    const form = new FormData();
    form.append('effective_date', effective_date);
    sales_outlet_ids.forEach((id) => form.append('sales_outlet_ids[]', String(id)));
    appendFile(form, 'price_lists_excel', price_lists_excel);
    const { data } = await api.post<PriceListMutationResponse>('/pricelist-excel-upload', form);
    return data;
  },

  // Web: priceListServices.downloadExcelTemplate({}) →
  // /api/pos/priceLists/downloadExcelTemplate → POST /pricelist-excel-template (JSON body {};
  // the response is the .xlsx file).
  async downloadExcelTemplate() {
    const { data } = await api.post<ArrayBuffer>(
      '/pricelist-excel-template',
      {},
      { responseType: 'arraybuffer' }
    );
    return data;
  },
};
