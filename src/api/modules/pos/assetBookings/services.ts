import { api } from '../../../client';

// Port of the live-repo assetBookings/asset-bookings-services.js calls the POS sale form makes
// when a cashier attaches an asset booking (AssetBookingQuickAddForm). Their BFF routes live in
// src/app/api/asset-bookings/** and forward to the /asset-bookings backend endpoints.

// One row of GET /asset-bookings/asset-options (web AssetDetailSelector option).
export type BookableAsset = {
  id: number;
  code: string;
  billing_product_id?: number | null;
  billing_product?: { item_name?: string | null } | null;
  product_item?: {
    identification?: string | null;
    product?: { item_name?: string | null } | null;
  } | null;
};

export type AssetAvailabilityParams = {
  asset_detail_id: number;
  start_at: string;
  end_at: string;
  exclude_booking_id?: number | null;
};

export type AssetAvailability = {
  available: boolean;
  conflicting_booking?: { code?: string | null } | null;
};

// The booking AssetBookingQuickAddForm hands to the sale form; it is only created once the
// sale saves.
export type AssetBookingPayload = {
  asset_detail_id: number;
  booking_type: 'external';
  stakeholder_id: number;
  start_at: string;
  end_at: string;
  rate: number | null;
  currency_id: number | null;
};

export type AssetBookingResponse = { message?: string; booking: { id: number } };

export const posAssetBookingsApi = {
  // Web: getAssetOptions(keyword, cost_center_id) → /api/asset-bookings/asset-options →
  // GET /asset-bookings/asset-options.
  async assetOptions(params: { keyword?: string; cost_center_id?: number | null }) {
    const { data } = await api.get<BookableAsset[] | { data: BookableAsset[] }>(
      '/asset-bookings/asset-options',
      { params }
    );
    return Array.isArray(data) ? data : (data?.data ?? []);
  },

  // Web: checkAvailability → /api/asset-bookings/check-availability →
  // GET /asset-bookings/check-availability.
  async checkAvailability(params: AssetAvailabilityParams) {
    const { data } = await api.get<AssetAvailability>('/asset-bookings/check-availability', {
      params,
    });
    return data;
  },

  // Web: add → /api/asset-bookings → POST /asset-bookings.
  async create(booking: AssetBookingPayload) {
    const { data } = await api.post<AssetBookingResponse>('/asset-bookings', booking);
    return data;
  },

  // Web: confirm → /api/asset-bookings/{id}/confirm → POST /asset-bookings/{id}/confirm.
  async confirm(booking: { id: number }) {
    const { data } = await api.post<{ message?: string }>(`/asset-bookings/${booking.id}/confirm`);
    return data;
  },

  // Web: linkSale → /api/asset-bookings/{id}/link-sale → POST /asset-bookings/{id}/link-sale.
  async linkSale({ id, ...payload }: { id: number; sale_id: number }) {
    const { data } = await api.post<{ message?: string }>(
      `/asset-bookings/${id}/link-sale`,
      payload
    );
    return data;
  },
};
