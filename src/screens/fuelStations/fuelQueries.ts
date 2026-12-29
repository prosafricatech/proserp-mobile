// Port of the query keys live-repo fuelStation screens write inline: one factory for every
// Fuel Stations key, all under ['fuelStations', organizationId, ...]. Lists rendered by
// ProsRqList pass a `list` key as `queryKey`; ProsRqList appends { keyword, filters } itself.
// A call without its trailing arguments is the prefix of the longer keys, so it invalidates
// them all: fuelKeys.salesShifts.detail(org) is every shift's detail, detail(org, id) one shift's.
// Saved on the device (persistedQuery, see shared/fuelReferenceQueries.ts): userStations,
// salesShifts.predecessor, salesShifts.sellingPrices and ledgerOptions, what a new shift needs to
// be drafted on the device. Nothing else is persisted.
//
// Web key → mobile key:
// - ['userStations', { userId }] (the shifts and dippings pickers, the reports) and
//   ['userStations', userId] (StationSelector) → userStations(org, userId). The Fuel Voucher
//   invoice dialog already uses this key.
// - 'stations' (the Stations list) → stations.list.
// - 'salesShifts' (the shifts list) → salesShifts.list(org, stationId) ·
//   ['showshiftDetails', { id }] (edit, View, the shifts summary preview) →
//   salesShifts.detail(id) · the shift form's imperative calls: retrieveLastReadings →
//   salesShifts.predecessor(stationId, shiftStart), getProductsSellingPrices →
//   salesShifts.sellingPrices(stationId, productIds, asAt), the duplicate heads-up
//   getStationShifts(limit 1) → salesShifts.duplicates(params).
// - 'stationDippings' (the dippings list) → dippings.list(org, stationId) ·
//   ['showDippingDetails', { id }] → dippings.detail(id).
// - The reports: dippingReport, tankStockReport, tankAdjustmentsReport (imperative on web) →
//   reports.dipping / tankStock / tankAdjustments(params) · ['fuelVouchersReport', params] →
//   reports.fuelVouchers(params) · ['shiftsSummaryReport', params] →
//   reports.shiftsSummary(params).
// - LedgerSelectProvider ['ledgerOptions', 'stakeholders'] (the shift form, its summary and the
//   shift document) → ledgerOptions(org). The accounts key (ledgerOptionsKey) is not saved on the
//   device, so Fuel keeps its own; invalidateLedgerQueries refreshes it (its key ends in
//   'ledgerOptions').
//
// Invalidations (web lists; "mobile" marks additions on purpose):
// - SaleShiftForm save (Hold, Close; web ['salesShifts']): salesShifts.list(org), plus
//   salesShifts.detail(org, id) and salesShifts.duplicates(org) (mobile: the drawer keeps screens
//   mounted, and web reads the detail fresh on every open).
// - Shift delete (web ['salesShifts']): salesShifts.list(org), plus salesShifts.detail(org, id)
//   (mobile).
// - StationForm save, station delete (web ['stations']): stations.list(org), plus
//   userStations(org) (mobile: the station pickers hold the whole station, with its teams,
//   cashiers and pumps).
// - Dipping delete (web ['stationDippings']): dippings.list(org).

import type { QueryKey } from '@tanstack/react-query';
import type { StationShiftsParams } from '../../api/modules/fuelStations/types';

type OrganizationId = number | string | undefined;
type Id = number | string | null | undefined;

// The key up to the first part not given (undefined), so shorter calls are prefixes.
const key = (base: QueryKey, ...parts: unknown[]): QueryKey => {
  const end = parts.indexOf(undefined);
  return [...base, ...(end === -1 ? parts : parts.slice(0, end))];
};

const root = (organizationId: OrganizationId) => ['fuelStations', organizationId];
const stationsRoot = (organizationId: OrganizationId) => [...root(organizationId), 'stations'];
const shiftsRoot = (organizationId: OrganizationId) => [...root(organizationId), 'salesShifts'];
const dippingsRoot = (organizationId: OrganizationId) => [...root(organizationId), 'dippings'];
const reportsRoot = (organizationId: OrganizationId) => [...root(organizationId), 'reports'];

export const fuelKeys = {
  all: root,

  /**
   * The user's stations, in full (useUserStations). Persisted. Without a user, every user's
   * (the prefix to invalidate after a station changes).
   */
  userStations: (organizationId: OrganizationId, userId?: Id) =>
    key(root(organizationId), 'userStations', userId),

  stations: {
    all: stationsRoot,
    list: (organizationId: OrganizationId) => [...stationsRoot(organizationId), 'list'],
  },

  salesShifts: {
    all: shiftsRoot,
    /** A station's shifts list; without a station, every station's. */
    list: (organizationId: OrganizationId, stationId?: Id) =>
      key(shiftsRoot(organizationId), 'list', stationId),
    detail: (organizationId: OrganizationId, id?: Id) =>
      key(shiftsRoot(organizationId), 'detail', id),
    /** The shift before `shiftStart` at the station (useShiftPredecessor). Persisted. */
    predecessor: (organizationId: OrganizationId, stationId?: Id, shiftStart?: string | null) =>
      key(shiftsRoot(organizationId), 'predecessor', stationId, shiftStart),
    /** The station's prices at `asAt` (useProductsSellingPrices). Persisted. */
    sellingPrices: (
      organizationId: OrganizationId,
      stationId?: Id,
      productIds?: number[],
      asAt?: string | null
    ) => key(shiftsRoot(organizationId), 'sellingPrices', stationId, productIds, asAt),
    /** The new-shift form's duplicate heads-up (getStationShifts with `limit: 1`). */
    duplicates: (organizationId: OrganizationId, params?: StationShiftsParams) =>
      key(shiftsRoot(organizationId), 'duplicates', params),
  },

  dippings: {
    all: dippingsRoot,
    /** A station's dippings list; without a station, every station's. */
    list: (organizationId: OrganizationId, stationId?: Id) =>
      key(dippingsRoot(organizationId), 'list', stationId),
    detail: (organizationId: OrganizationId, id?: Id) =>
      key(dippingsRoot(organizationId), 'detail', id),
  },

  reports: {
    all: reportsRoot,
    dipping: (organizationId: OrganizationId, params?: object) =>
      key(reportsRoot(organizationId), 'dipping', params),
    tankStock: (organizationId: OrganizationId, params?: object) =>
      key(reportsRoot(organizationId), 'tankStock', params),
    tankAdjustments: (organizationId: OrganizationId, params?: object) =>
      key(reportsRoot(organizationId), 'tankAdjustments', params),
    fuelVouchers: (organizationId: OrganizationId, params?: object) =>
      key(reportsRoot(organizationId), 'fuelVouchers', params),
    shiftsSummary: (organizationId: OrganizationId, params?: object) =>
      key(reportsRoot(organizationId), 'shiftsSummary', params),
  },

  /** The chart of accounts for the shift form, its summary and the document. Persisted. */
  ledgerOptions: (organizationId: OrganizationId) => [...root(organizationId), 'ledgerOptions'],
};
