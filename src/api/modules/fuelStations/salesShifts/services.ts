// Port of the sales shift calls of live-repo fuelStation/fuelStationServices.js (web BFF group
// /api/fuelStations/salesShifts). The shifts list itself is a station call (getStationShifts);
// `list` below hands it to stationsApi.stationShifts so both names reach the same request.
// The shift Excel and PDF are built on the phone (web builds them in Next, not the backend).

import { api } from '../../../client';
import { stationsApi } from '../stations/services';
import type {
  FuelMessage,
  ProductSellingPrice,
  SalesShiftDetail,
  SalesShiftPayload,
  SalesShiftSaveResponse,
  StationShiftsParams,
} from '../types';

const path = '/fuel-stations/sales-shifts';

export const salesShiftsApi = {
  // Web: getStationShifts → /api/fuelStations/stations/{stationId}/getStationShifts →
  // GET /fuel-stations/{stationId}/sales-shifts.
  list(params: StationShiftsParams) {
    return stationsApi.stationShifts(params);
  },

  // The shift with everything its form and document read (cashiers, readings, vouchers,
  // adjustments, dippings, payments received, tanks, prices, team).
  // Web: showShiftDetails → /api/fuelStations/salesShifts/{id}/showShiftDetails →
  // GET /fuel-stations/sales-shifts/{id}.
  async show(id: number) {
    const { data } = await api.get<SalesShiftDetail>(`${path}/${id}`);
    return data;
  },

  // The first save of a shift (Hold, Close or autosave). Keep the answered id for the next saves.
  // Web: addSalesShifts → /api/fuelStations/salesShifts/add → POST /fuel-stations/sales-shifts.
  async add(payload: SalesShiftPayload) {
    const { data } = await api.post<SalesShiftSaveResponse>(path, payload);
    return data;
  },

  // Web sends the whole form, id included.
  // Web: updateSalesShifts → /api/fuelStations/salesShifts/{id}/update →
  // PUT /fuel-stations/sales-shifts/{id}.
  async update(payload: SalesShiftPayload & { id: number }) {
    const { data } = await api.put<SalesShiftSaveResponse>(`${path}/${payload.id}`, payload);
    return data;
  },

  // Web: deleteSalesShift → /api/fuelStations/salesShifts/{id}/delete →
  // DELETE /fuel-stations/sales-shifts/{id}.
  async remove(id: number) {
    const { data } = await api.delete<FuelMessage>(`${path}/${id}`);
    return data;
  },

  // The selling price of each product at the station when the shift starts (web: the unique
  // product ids of the station's pumps, the station id and `shift_start`). Axios sends the ids as
  // `product_ids[]`, like web. The backend answers a list or an object keyed by product; web
  // takes the object's values, so this does too.
  // Web: getProductsSellingPrices → /api/fuelStations/salesShifts/productsSellingPrices →
  // GET /products-selling-prices.
  async productsSellingPrices(params: {
    product_ids: number[];
    sales_outlet_id: number;
    as_at: string;
  }) {
    const { data } = await api.get<
      ProductSellingPrice[] | Record<string, ProductSellingPrice> | null
    >('/products-selling-prices', { params });
    const prices = Array.isArray(data) ? data : data ? Object.values(data) : [];
    return prices.map(({ product_id, price }) => ({ product_id, price }));
  },
};
