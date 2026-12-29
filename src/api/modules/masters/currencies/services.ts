import { api } from '../../../client';
import type { Currency, PageResult } from '../types';

export type ExchangeRate = {
  id: string | number;
  rate_datetime: string;
  rate: number;
  updated_by?: { name: string };
};

export const currenciesApi = {
  // Web: currencyServices.getList → /api/masters/currencies → GET /masters/currencies.
  async list(params: { page: number; limit: number; keyword?: string }) {
    const { data } = await api.get<PageResult<Currency>>('/masters/currencies', { params });
    return data;
  },

  // Web: currencyServices.add → /api/masters/currencies/add → POST /masters/currencies.
  async add(values: { currency_code: string; exchange_rate: number }) {
    const { data } = await api.post('/masters/currencies', values);
    return data;
  },

  // Web: currencyServices.update → /api/masters/currencies/{id}/update →
  // PUT /masters/currencies/{id}.
  async updateCurrency(values: Currency) {
    const { data } = await api.put(`/masters/currencies/${values.id}`, values);
    return data;
  },

  // Web: currencyServices.updateCurrencyExchangeRate →
  // /api/masters/currencies/{id}/updateCurrencyExchangeRate →
  // POST /masters/currencies/{id}/update_exchange_rates.
  async updateExchangeRate(values: { id: string | number; as_at: string; rate: number }) {
    const { data } = await api.post(
      `/masters/currencies/${values.id}/update_exchange_rates`,
      values
    );
    return data;
  },

  // Web: currencyServices.delete → /api/masters/currencies/{id}/delete →
  // DELETE /masters/currencies/{id}.
  async remove(id: string | number) {
    const { data } = await api.delete(`/masters/currencies/${id}`);
    return data;
  },

  // Web: currencyServices.getExchangeRate → /api/masters/currencies/{id}/getExchangeRate →
  // GET /masters/currencies/{id}/exchange_rates (the handler forwards every query param: web
  // sends currencyId, from and to, so mobile sends the same).
  async exchangeRates(params: { currencyId: string | number; from: string; to: string }) {
    const { data } = await api.get<ExchangeRate[]>(
      `/masters/currencies/${params.currencyId}/exchange_rates`,
      { params }
    );
    return data;
  },

  // Web: currencyServices.deleteExchangeRate → /api/masters/currencies/{id}/deleteExchangeRate →
  // DELETE /masters/exchange-rates-updates/{id}.
  async removeExchangeRate(id: string | number) {
    const { data } = await api.delete(`/masters/exchange-rates-updates/${id}`);
    return data;
  },
};
