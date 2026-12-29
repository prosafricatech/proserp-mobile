// Port of the dipping calls of live-repo fuelStation/fuelStationServices.js: the dippings list,
// document and delete, and the three dipping-based reports (web BFF groups
// /api/fuelStations/dippings and /api/fuelStations/stations/{id}/dippings). Web has no create or
// edit here: the shift form's Dipping tab records dippings.

import { api } from '../../../client';
import type {
  Dipping,
  DippingDetail,
  DippingReport,
  FuelListParams,
  FuelMessage,
  FuelPage,
  TankAdjustmentRow,
  TankStockReport,
} from '../types';

const path = '/fuel-stations';

export const dippingsApi = {
  // A station's dippings. The BFF reads the station id from the query string and keeps only
  // keyword, page and limit ('', 1 and 10 when missing); mobile puts the id in the path itself.
  // Web: getStationDippings → /api/fuelStations/stations/{stationId}/dippings → GET /fuel-stations/{stationId}/dippings.
  async list(stationId: number, { keyword = '', page = 1, limit = 10 }: FuelListParams = {}) {
    const { data } = await api.get<FuelPage<Dipping>>(`${path}/${stationId}/dippings`, {
      params: { keyword, page, limit },
    });
    return data;
  },

  // Web: showDippingDetails → /api/fuelStations/dippings/{id}/showDippingDetails → GET /fuel-stations/dippings/{id}.
  async show(id: number) {
    const { data } = await api.get<DippingDetail>(`${path}/dippings/${id}`);
    return data;
  },

  // Web: deleteDipping → /api/fuelStations/dippings/{id}/deleteDipping → DELETE /fuel-stations/dippings/{id}.
  async remove(id: number) {
    const { data } = await api.delete<FuelMessage>(`${path}/dippings/${id}`);
    return data;
  },

  // The fuel reports' dipping report: one station (`fuel_station_id`), with the calculated stock
  // (web always sends `with_calculated_stock: 1`). The dashboard cards call the same endpoint with
  // `fuel_station_ids[]` through dashboardApi.dippingReport and get a list of stations.
  // Web: dippingReport → /api/fuelStations/dippings/dippingReport → GET /fuel-stations/dipping-report.
  async dippingReport(params: {
    fuel_station_id: number;
    from: string;
    to: string;
    with_calculated_stock: 0 | 1;
  }) {
    const { data } = await api.get<DippingReport>(`${path}/dipping-report`, { params });
    return data;
  },

  // Web: tankStockReport → /api/fuelStations/dippings/tankStockReport → GET /fuel-stations/tank-stock-report.
  async tankStockReport(params: { fuel_station_id: number; from: string; to: string }) {
    const { data } = await api.get<TankStockReport>(`${path}/tank-stock-report`, { params });
    return data;
  },

  // No station chosen = every station. Axios sends the list as `fuel_station_ids[]`, like web.
  // Web: tankAdjustmentsReport → /api/fuelStations/dippings/tankAdjustmentsReport → GET /fuel-stations/tank-adjustments-report.
  async tankAdjustmentsReport(params: { fuel_station_ids: number[]; from: string; to: string }) {
    const { data } = await api.get<TankAdjustmentRow[]>(`${path}/tank-adjustments-report`, {
      params,
    });
    return data;
  },
};
