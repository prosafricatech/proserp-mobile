// The asset bookings queries live-repo writes inline in AssetBookingCalendar, AssetDetailSelector,
// AssetBookingFormDialogContent and AssetBookingDetailDialog, keyed through assetKeys.bookings
// (src/screens/assets/assetQueries.ts, which maps each web key). Online only: nothing is saved on
// the device.

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { assetBookingsApi } from '../../api/modules/assetBookings/services';
import type {
  AssetBookingCalendarParams,
  LinkableSalesParams,
} from '../../api/modules/assetBookings/types';
import { useAuth } from '../../auth/AuthProvider';
import { assetKeys } from '../assets/assetQueries';

const useOrganizationId = () => useAuth().authOrganization?.organization.id;

/**
 * Web ['assetBookingOptions'] (the calendar's asset filter) and ['assetBookingOptions',
 * costCenterId] (AssetDetailSelector): getAssetOptions('', costCenterId). Without a cost center
 * both send the same request, so they share one key.
 */
export function useBookingAssetOptions(costCenterId: number | null = null) {
  const organizationId = useOrganizationId();

  return useQuery({
    queryKey: assetKeys.bookings.assetOptions(organizationId, costCenterId),
    queryFn: () => assetBookingsApi.assetOptions({ keyword: '', cost_center_id: costCenterId }),
  });
}

/** Web ['assetBookingsCalendar', from, to, assetFilter]: the bookings in the visible range. */
export function useBookingsCalendar(params: AssetBookingCalendarParams) {
  const organizationId = useOrganizationId();

  return useQuery({
    queryKey: assetKeys.bookings.calendar(organizationId, params),
    queryFn: () => assetBookingsApi.calendar(params),
  });
}

/**
 * Web ['assetBookingLinkableSales', stakeholderId, costCenterId, billingProductId]: the customer's
 * sales from outlets of the asset's cost center, asked for only while a sale is being picked.
 */
export function useLinkableSales(params: LinkableSalesParams, enabled: boolean) {
  const organizationId = useOrganizationId();

  return useQuery({
    queryKey: assetKeys.bookings.linkableSales(organizationId, params),
    queryFn: () => assetBookingsApi.linkableSales(params),
    enabled,
  });
}

/**
 * After a booking is created, updated, confirmed, cancelled, deleted or linked to / unlinked from
 * a sale, web invalidates ['assetBookings'] and ['assetBookingsCalendar']. The first is a list no
 * web screen renders, so mobile refreshes the calendar only.
 */
export function useInvalidateBookingsCalendar() {
  const organizationId = useOrganizationId();
  const queryClient = useQueryClient();

  return useCallback(
    () =>
      void queryClient.invalidateQueries({
        queryKey: assetKeys.bookings.calendar(organizationId),
      }),
    [organizationId, queryClient]
  );
}
