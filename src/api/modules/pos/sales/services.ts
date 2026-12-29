import { api } from '../../../client';
import type { SalesOrder } from './types';

// Port of the sale functions in live-repo pos/pos-services.js. Their BFF routes live in
// src/app/api/pos/counter/ and forward to the /pos/sale backend endpoints.
// Shared by the counter, the sale form and proformas. The Sale-form agent may add functions;
// keep these signatures stable.

// POST /pos/sale and PUT /pos/sale/{id} answer with the message web shows and, for a new
// sale, its id (SaleDialogForm links a pending asset booking to `data.id`).
export type SaleSaveResponse = { message?: string; id?: number; sale?: SalesOrder };

// Query of GET /stakeholders/product-last-price/selling (SaleItemForm retrieveLastPrice).
export type SaleLastPriceParams = {
  stakeholder_id: number;
  product_id: number;
  as_at: string | null;
  currency_id: number | null;
  measurement_unit_id?: number | null;
};

export const posSalesApi = {
  // Web: saleDetails → /api/pos/counter/{id}/saleDetails → GET /pos/sale/{id}.
  async show(id: number) {
    const { data } = await api.get<SalesOrder>(`/pos/sale/${id}`);
    return data;
  },

  // Web: addSale → /api/pos/counter/addSale → POST /pos/sale.
  async create(sale: Record<string, unknown>) {
    const { data } = await api.post<SaleSaveResponse>('/pos/sale', sale);
    return data;
  },

  // Web: updateSale → /api/pos/counter/{id}/updateSale → PUT /pos/sale/{id}.
  async update(sale: { id: number } & Record<string, unknown>) {
    const { data } = await api.put<SaleSaveResponse>(`/pos/sale/${sale.id}`, sale);
    return data;
  },

  // Web: getSaleComplements → /api/pos/counter/{id}/getSaleComplements →
  // GET /pos/sale/{id}/edit_complements.
  async editComplements(id: number) {
    const { data } = await api.get<Record<string, unknown>>(`/pos/sale/${id}/edit_complements`);
    return data;
  },

  // Web: deleteSale → /api/pos/counter/{id}/deleteSale → DELETE /pos/sale/{id}.
  async remove(id: number) {
    const { data } = await api.delete<{ message?: string }>(`/pos/sale/${id}`);
    return data;
  },

  // Web: postSaleToVFD → /api/pos/counter/postSaleToVFD → POST /pos/sale/post_to_vfd.
  async postToVfd(saleData: Record<string, unknown>) {
    const { data } = await api.post<{ message?: string }>('/pos/sale/post_to_vfd', saleData);
    return data;
  },

  // Web: getLastPrice → /api/pos/counter/getLastPrice →
  // GET /stakeholders/product-last-price/selling.
  // The sale form uses the response body itself as the price (procurement's purchase
  // endpoint wraps it in `message` instead).
  async lastPrice(params: Record<string, unknown>) {
    const { data } = await api.get<unknown>('/stakeholders/product-last-price/selling', {
      params,
    });
    return data;
  },

  // Web: getAddresses → /api/pos/counter/getAddresses → GET /pos/delivery-addresses.
  async addresses() {
    const { data } = await api.get<unknown>('/pos/delivery-addresses');
    return data;
  },

  // Web: getTermsandInstructions → /api/pos/counter/getTermsandInstructions →
  // GET /terms-and-instructions.
  async termsAndInstructions() {
    const { data } = await api.get<unknown>('/terms-and-instructions');
    return data;
  },

  // Web: getSalesPerson → /api/pos/counter/getSalesPerson → GET /pos/sales-people.
  async salesPeople() {
    const { data } = await api.get<unknown>('/pos/sales-people');
    return data;
  },
};
