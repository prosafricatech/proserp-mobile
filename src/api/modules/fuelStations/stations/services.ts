// Port of live-repo fuelStation/Stations/station-services.js (the stations master) and the
// station calls of fuelStation/fuelStationServices.js (web BFF group /api/fuelStations/stations).
// Every BFF route below forwards to the backend unchanged unless its comment says otherwise.

import { api } from '../../../client';
import type {
  FuelListParams,
  FuelMessage,
  FuelPage,
  FuelStation,
  FuelStationPayload,
  FuelVouchersReportParams,
  FuelVouchersReportRow,
  SalesShift,
  ShiftPredecessor,
  ShiftsSummaryReport,
  ShiftsSummaryReportParams,
  StationShiftsParams,
} from '../types';

const path = '/fuel-stations';

// Web's shifts summary serializer: lists go as `key[]`, and null, undefined and '' are left out.
// Axios already sends lists as `key[]` and drops null and undefined; this drops ''.
function withoutEmptyValues<T extends object>(params: T) {
  return Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== null && value !== undefined && value !== ''
    )
  );
}

export const stationsApi = {
  // The stations of a user, in full (shift teams, cashiers with their ledgers, pumps, tanks,
  // products, collection ledgers, users): every fuel page's station picker and the Fuel Voucher
  // invoice dialog's station filter. The BFF always sends keyword, page and limit (with these
  // defaults) and the trailing slash. The backend answers a list.
  // Web: getUserStations → /api/fuelStations/stations/{userId}/userStations → GET /fuel-stations/user-stations/{userId}/.
  async userStations(userId: number | string) {
    const { data } = await api.get<FuelStation[] | { data: FuelStation[] }>(
      `${path}/user-stations/${userId}/`,
      { params: { keyword: '', page: '1', limit: '10' } }
    );
    return Array.isArray(data) ? data : (data?.data ?? []);
  },

  // The BFF keeps only keyword, page and limit ('', 1 and 10 when missing).
  // Web: stationServices.getList → /api/fuelStations/stations → GET /fuel-stations/stations.
  async list({ keyword = '', page = 1, limit = 10 }: FuelListParams = {}) {
    const { data } = await api.get<FuelPage<FuelStation>>(`${path}/stations`, {
      params: { keyword, page, limit },
    });
    return data;
  },

  // Web: stationServices.add → /api/fuelStations/stations/add → POST /fuel-stations/stations.
  async add(payload: FuelStationPayload) {
    const { data } = await api.post<FuelMessage>(`${path}/stations`, payload);
    return data;
  },

  // Web sends the whole form, id included.
  // Web: stationServices.update → /api/fuelStations/stations/{id}/update → PUT /fuel-stations/stations/{id}.
  async update(payload: FuelStationPayload & { id: number }) {
    const { data } = await api.put<FuelMessage>(`${path}/stations/${payload.id}`, payload);
    return data;
  },

  // Web: stationServices.delete → /api/fuelStations/stations/{id}/delete → DELETE /fuel-stations/stations/{id}.
  async remove(id: number) {
    const { data } = await api.delete<FuelMessage>(`${path}/stations/${id}`);
    return data;
  },

  // A station's sales shifts: the shifts list (filters) and the shift form's duplicate heads-up
  // (`limit: 1`). Web sends page (default 1), limit (default 10) and every other param, the
  // station id included, and the BFF forwards the whole query string.
  // Web: getStationShifts → /api/fuelStations/stations/{stationId}/getStationShifts → GET /fuel-stations/{stationId}/sales-shifts.
  async stationShifts({ page = 1, limit = 10, ...params }: StationShiftsParams) {
    const { data } = await api.get<FuelPage<SalesShift>>(
      `${path}/${params.stationId}/sales-shifts`,
      {
        params: { page, limit, ...params },
      }
    );
    return data;
  },

  // The shift before `shift_start` at the station (its closing pump readings and dipping open the
  // new shift). Web sends `{ stationId, shift_start }`; the BFF forwards every param. Answers
  // null when there is none.
  // Web: retrieveLastReadings → /api/fuelStations/stations/{stationId}/retrieveLastReadings → GET /fuel-stations/{stationId}/shift-predecessor.
  async shiftPredecessor(stationId: number, shiftStart: string) {
    const { data } = await api.get<ShiftPredecessor | null | ''>(
      `${path}/${stationId}/shift-predecessor`,
      { params: { stationId, shift_start: shiftStart } }
    );
    return data || null;
  },

  // Web leaves out the null filters before calling; axios does the same.
  // Web: FuelVouchersReport → /api/fuelStations/stations/fuelVouchersReport → GET /fuel-stations/fuel-vouchers-report.
  async fuelVouchersReport(params: FuelVouchersReportParams) {
    const { data } = await api.get<FuelVouchersReportRow[]>(`${path}/fuel-vouchers-report`, {
      params,
    });
    return data;
  },

  // No station chosen = an empty list = every station of the user.
  // Web: shiftsSummaryReport → /api/fuelStations/stations/shiftsSummaryReport → GET /fuel-stations/shifts-summary-report.
  async shiftsSummaryReport(params: ShiftsSummaryReportParams) {
    const { data } = await api.get<ShiftsSummaryReport>(`${path}/shifts-summary-report`, {
      params: withoutEmptyValues(params),
    });
    return data;
  },

  // The backend builds this workbook (unlike the other fuel exports, which web builds in Next).
  // Share the bytes with shareExcel.
  // Web: shiftsSummaryReportExcel → /api/fuelStations/stations/shiftsSummaryReportExcel → POST /fuel-stations/shifts-summary-report-excel.
  async shiftsSummaryReportExcel(params: ShiftsSummaryReportParams) {
    const { data } = await api.post<ArrayBuffer>(`${path}/shifts-summary-report-excel`, params, {
      responseType: 'arraybuffer',
    });
    return data;
  },
};
