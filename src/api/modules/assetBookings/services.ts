// Port of live-repo src/components/assetBookings/asset-bookings-services.js: every asset bookings
// call. The web BFF handlers under src/app/api/asset-bookings/** pass each request through to
// API_BASE/asset-bookings/... unchanged (query string, method and body). The POS sale form keeps
// its own calls in src/api/modules/pos/assetBookings/services.ts.

import { api } from '../../client';
import type {
  AssetAvailability,
  AssetAvailabilityParams,
  AssetBooking,
  AssetBookingCalendarParams,
  AssetBookingListParams,
  AssetBookingMessage,
  AssetBookingOptionsParams,
  AssetBookingPage,
  AssetBookingPayload,
  AssetBookingSaved,
  LinkableSale,
  LinkableSalesParams,
} from './types';
import type { BookableAssetDetail } from '../assets/types';

// Web reads these lists as plain arrays; a `{ data: [...] }` envelope is read too.
const rows = <T>(data: T[] | { data?: T[] } | null | undefined): T[] =>
  Array.isArray(data) ? data : (data?.data ?? []);

export const assetBookingsApi = {
  // Web: getList → /api/asset-bookings → GET /asset-bookings.
  async list(params: AssetBookingListParams) {
    const { data } = await api.get<AssetBookingPage>('/asset-bookings', { params });
    return data;
  },

  // Web: getCalendar → /api/asset-bookings/calendar → GET /asset-bookings/calendar
  // (axios sends the assets as asset_detail_id[]=…, as web does).
  async calendar(params: AssetBookingCalendarParams) {
    const { data } = await api.get<AssetBooking[] | { data?: AssetBooking[] }>(
      '/asset-bookings/calendar',
      { params }
    );
    return rows(data);
  },

  // Web: getAssetOptions(keyword, cost_center_id) → /api/asset-bookings/asset-options →
  // GET /asset-bookings/asset-options.
  async assetOptions(params: AssetBookingOptionsParams) {
    const { data } = await api.get<BookableAssetDetail[] | { data?: BookableAssetDetail[] }>(
      '/asset-bookings/asset-options',
      { params }
    );
    return rows(data);
  },

  // Web: checkAvailability → /api/asset-bookings/check-availability →
  // GET /asset-bookings/check-availability.
  async checkAvailability({ exclude_booking_id = null, ...params }: AssetAvailabilityParams) {
    const { data } = await api.get<AssetAvailability>('/asset-bookings/check-availability', {
      params: { ...params, exclude_booking_id },
    });
    return data;
  },

  // Web: getLinkableSales(stakeholder_id, cost_center_id, billing_product_id) →
  // /api/asset-bookings/linkable-sales → GET /asset-bookings/linkable-sales.
  async linkableSales(params: LinkableSalesParams) {
    const { data } = await api.get<LinkableSale[] | { data?: LinkableSale[] }>(
      '/asset-bookings/linkable-sales',
      { params }
    );
    return rows(data);
  },

  // Web: getOne → /api/asset-bookings/{id} → GET /asset-bookings/{id}.
  async show(id: number) {
    const { data } = await api.get<AssetBooking>(`/asset-bookings/${id}`);
    return data;
  },

  // Web: add → /api/asset-bookings → POST /asset-bookings.
  async create(booking: AssetBookingPayload) {
    const { data } = await api.post<AssetBookingSaved>('/asset-bookings', booking);
    return data;
  },

  // Web: update → /api/asset-bookings/{id} → PUT /asset-bookings/{id} (the body carries the id
  // too, as web sends it).
  async update(booking: AssetBookingPayload & { id: number }) {
    const { data } = await api.put<AssetBookingSaved>(`/asset-bookings/${booking.id}`, booking);
    return data;
  },

  // Web: confirm → /api/asset-bookings/{id}/confirm → POST /asset-bookings/{id}/confirm.
  async confirm(booking: { id: number }) {
    const { data } = await api.post<AssetBookingMessage>(`/asset-bookings/${booking.id}/confirm`);
    return data;
  },

  // Web: cancel → /api/asset-bookings/{id}/cancel → POST /asset-bookings/{id}/cancel.
  async cancel({ id, ...payload }: { id: number; cancel_reason: string }) {
    const { data } = await api.post<AssetBookingMessage>(`/asset-bookings/${id}/cancel`, payload);
    return data;
  },

  // Web: linkSale → /api/asset-bookings/{id}/link-sale → POST /asset-bookings/{id}/link-sale.
  async linkSale({ id, ...payload }: { id: number; sale_id: number }) {
    const { data } = await api.post<AssetBookingMessage>(
      `/asset-bookings/${id}/link-sale`,
      payload
    );
    return data;
  },

  // Web: unlinkSale → /api/asset-bookings/{id}/unlink-sale →
  // POST /asset-bookings/{id}/unlink-sale.
  async unlinkSale(booking: { id: number }) {
    const { data } = await api.post<AssetBookingMessage>(
      `/asset-bookings/${booking.id}/unlink-sale`
    );
    return data;
  },

  // Web: delete → /api/asset-bookings/{id} → DELETE /asset-bookings/{id}.
  async remove(booking: { id: number }) {
    const { data } = await api.delete<AssetBookingMessage>(`/asset-bookings/${booking.id}`);
    return data;
  },
};
