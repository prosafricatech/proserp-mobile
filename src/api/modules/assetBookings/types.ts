// Request and response shapes of the asset bookings endpoints (live-repo
// src/components/assetBookings/asset-bookings-services.js and the components that read them:
// AssetBookingCalendar, AssetBookingDetailDialog, AssetBookingFormDialogContent). Web declares no
// types (its components read `any`); these follow what web reads and sends. Field names are the
// backend's. The bookable asset itself is BookableAssetDetail (src/api/modules/assets/types.ts).

import type { AssetAmount, AssetPage, BookableAssetDetail } from '../assets/types';

/** A booking's status. Labels: dictionary.assetBookings.bookings.detail.status. */
export type AssetBookingStatus = 'draft' | 'confirmed' | 'ongoing' | 'completed' | 'cancelled';

/** Internal: deployed to a cost center. External: hired out to a customer (billed on a sale). */
export type AssetBookingType = 'internal' | 'external';

/** A record a booking points at by id and name (cost center, customer). */
export type AssetBookingNamedRef = {
  id: number;
  name: string;
};

/** A booking: a row of GET /asset-bookings/calendar (the calendar, the detail, the edit form). */
export type AssetBooking = {
  id: number;
  code: string;
  status: AssetBookingStatus;
  booking_type: AssetBookingType;
  asset_detail_id: number;
  asset_detail?: BookableAssetDetail | null;
  cost_center_id?: number | null;
  cost_center?: AssetBookingNamedRef | null;
  stakeholder_id?: number | null;
  stakeholder?: AssetBookingNamedRef | null;
  /** As the backend sends it; web reads it with dayjs. */
  start_at: string;
  end_at: string;
  rate?: AssetAmount | null;
  currency?: { id?: number; code?: string | null } | null;
  purpose?: string | null;
  cancel_reason?: string | null;
  /** The sale that billed the booking. */
  sale_id?: number | null;
};

/** A sale a booking may be linked to: a row of GET /asset-bookings/linkable-sales. */
export type LinkableSale = {
  id: number;
  saleNo: string;
  transaction_date: string;
  amount: AssetAmount;
  /** False when the sale has no line for the asset's billing product (web warns). */
  has_billing_product?: boolean | null;
};

/**
 * What the booking form posts (web sends its form values as they are). Dates are local
 * `YYYY-MM-DDTHH:mm:ss` without a time zone.
 */
export type AssetBookingPayload = {
  asset_detail_id: number | null;
  booking_type: AssetBookingType;
  cost_center_id: number | null;
  stakeholder_id: number | null;
  sale_id: number | null;
  start_at: string;
  end_at: string;
  purpose: string | null;
};

/** What a create or an update answers (web reads `booking` after a create). */
export type AssetBookingSaved = {
  message?: string;
  booking: AssetBooking;
};

/** What confirm, cancel, link sale, unlink sale and delete answer. */
export type AssetBookingMessage = {
  message?: string;
  booking?: AssetBooking;
};

/** GET /asset-bookings (web getList; no web screen renders it). */
export type AssetBookingListParams = {
  keyword?: string;
  asset_detail_id?: number;
  booking_type?: AssetBookingType;
  status?: AssetBookingStatus;
  page?: number;
  limit?: number;
};

export type AssetBookingPage = AssetPage<AssetBooking>;

/** GET /asset-bookings/calendar: the visible range (YYYY-MM-DD), optionally for some assets. */
export type AssetBookingCalendarParams = {
  from: string;
  to: string;
  asset_detail_id?: number[];
};

/** GET /asset-bookings/asset-options: every bookable asset, or a cost center's. */
export type AssetBookingOptionsParams = {
  keyword?: string;
  cost_center_id?: number | null;
};

/** GET /asset-bookings/linkable-sales: the customer's sales from the asset's cost center. */
export type LinkableSalesParams = {
  stakeholder_id: number | null;
  cost_center_id: number | null;
  billing_product_id: number | null;
};

/** GET /asset-bookings/check-availability (web: the POS quick add only). */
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
