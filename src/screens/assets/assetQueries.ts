// Port of the query keys the live-repo asset screens write inline: one factory for the Asset
// Register, Depreciation Runs, GL Mappings and the Fixed Asset Schedule, under
// ['assets', organizationId, ...], and for Asset Bookings, under ['assetBookings', organizationId,
// ...] (its own module and subscription on web). Lists rendered by ProsRqList pass a `list` key as
// `queryKey`; ProsRqList appends { keyword, filters } itself. A call without its trailing
// arguments is the prefix of the longer keys, so it invalidates them all:
// assetKeys.depreciationRuns.detail(org) is every run's details, detail(org, id) one run's.
// Assets and bookings are online only: nothing here is saved on the device (no persistedQuery).
// Owner: scaffold (S0); ask the coordinator to change this file.
//
// Web key → mobile key:
// - 'assets' (the register list; params keyword, product_category_id, store_id, status) →
//   register.list(org).
// - ['productCategoryOptions'] (the register's category filter, the GL mapping form) and
//   ['storeOptions'] (the register's store filter and form): not asset keys. Reuse
//   useProductCategoryOptions (procurement/productCategories/productCategoriesShared) and
//   useStoreOptions (procurement/shared/useProcurementOptions).
// - 'depreciationRuns' (the runs list; param year) → depreciationRuns.list(org) ·
//   ['depreciationRun', runId] (View) → depreciationRuns.detail(org, id) · the preview of a new
//   run (imperative on web): a plain request with no key, as web · ['depreciationTemplate']
//   (the Auto-run button and its dialog) → depreciationRuns.template(org).
// - 'assetGlMappings' (the GL mappings list; param keyword) → glMappings.list(org).
// - The Fixed Asset Schedule (imperative on web: "Run Report") → reports.schedule(org, params).
//   Run must fetch again even when the dates did not change, as web does.
// - ['assetBookingsCalendar', from, to, assetFilter] → bookings.calendar(org, { from, to,
//   asset_detail_id }) · ['assetBookingOptions'] (the calendar's asset filter) and
//   ['assetBookingOptions', costCenterId] (AssetDetailSelector; null without a cost center) →
//   bookings.assetOptions(org, costCenterId ?? null): both are the same request, so one key ·
//   ['assetBookingLinkableSales', stakeholderId, costCenterId, billingProductId] →
//   bookings.linkableSales(org, params) · ['stakeholders', 'all'] (StakeholderSelectProvider, the
//   booking form's customers) → the shared stakeholderKeys.options(org). Web's ['assetBookings'] list is
//   never rendered, so mobile has no list key.
//
// Invalidations (web lists; "mobile" marks additions on purpose):
// - Asset create, update, activate, import, delete, dispose and undo disposal (web ['assets']):
//   register.list(org). Mobile: also bookings.assetOptions(org) (the drawer keeps the bookings
//   calendar mounted, and these change which assets are bookable and their billing product).
// - Depreciation run post and rollback (web ['depreciationRuns'] and ['assets']):
//   depreciationRuns.list(org) and register.list(org) (the net book values change).
// - Auto-run settings save (web ['depreciationTemplate']): depreciationRuns.template(org).
// - GL mapping create, update and delete (web ['assetGlMappings']): glMappings.list(org).
// - Booking create, update, confirm, cancel, delete, link and unlink sale (web ['assetBookings'] and
//   ['assetBookingsCalendar']): bookings.calendar(org).
// - Procurement's "convert to asset" (ConvertToAssetForm) invalidates only its store stock, on
//   web and on mobile, so an open register shows the new asset after its next refetch.

import type { QueryKey } from '@tanstack/react-query';

type OrganizationId = number | string | undefined;
type Id = number | string | null | undefined;

/** The changing request params a key ends with (the slice's own params type fits here). */
type KeyParams = object | undefined;

// The key up to the first part not given (undefined), so shorter calls are prefixes.
const key = (base: QueryKey, ...parts: unknown[]): QueryKey => {
  const end = parts.indexOf(undefined);
  return [...base, ...(end === -1 ? parts : parts.slice(0, end))];
};

const root = (organizationId: OrganizationId) => ['assets', organizationId];
const registerRoot = (organizationId: OrganizationId) => [...root(organizationId), 'register'];
const runsRoot = (organizationId: OrganizationId) => [...root(organizationId), 'depreciationRuns'];
const glMappingsRoot = (organizationId: OrganizationId) => [...root(organizationId), 'glMappings'];
const reportsRoot = (organizationId: OrganizationId) => [...root(organizationId), 'reports'];
const bookingsRoot = (organizationId: OrganizationId) => ['assetBookings', organizationId];

export const assetKeys = {
  /** Every Asset Register, Depreciation Runs, GL Mappings and report key (not the bookings). */
  all: root,

  register: {
    all: registerRoot,
    /** The register list (ProsRqList adds the keyword and the category, store, status filters). */
    list: (organizationId: OrganizationId) => [...registerRoot(organizationId), 'list'],
  },

  depreciationRuns: {
    all: runsRoot,
    /** The runs list (ProsRqList adds the year filter). */
    list: (organizationId: OrganizationId) => [...runsRoot(organizationId), 'list'],
    /** A run with its entries and journals (View, the PDF). */
    detail: (organizationId: OrganizationId, id?: Id) =>
      key(runsRoot(organizationId), 'detail', id),
    /** The automatic depreciation settings (the Auto-run button and dialog). */
    template: (organizationId: OrganizationId) => [...runsRoot(organizationId), 'template'],
  },

  glMappings: {
    all: glMappingsRoot,
    /** The GL mappings list (ProsRqList adds the keyword). */
    list: (organizationId: OrganizationId) => [...glMappingsRoot(organizationId), 'list'],
  },

  reports: {
    all: reportsRoot,
    /** The Fixed Asset Schedule for { from, to, detailed }. */
    schedule: (organizationId: OrganizationId, params?: KeyParams) =>
      key(reportsRoot(organizationId), 'schedule', params),
  },

  bookings: {
    /** Every Asset Bookings key. */
    all: bookingsRoot,
    /** The bookings between `from` and `to` (YYYY-MM-DD), optionally for some assets only. */
    calendar: (organizationId: OrganizationId, params?: KeyParams) =>
      key(bookingsRoot(organizationId), 'calendar', params),
    /** The bookable assets; `null` is every one, a cost center id only that cost center's. */
    assetOptions: (organizationId: OrganizationId, costCenterId?: number | null) =>
      key(bookingsRoot(organizationId), 'assetOptions', costCenterId),
    /** The sales a booking may be linked to (stakeholder, cost center, billing product). */
    linkableSales: (organizationId: OrganizationId, params?: KeyParams) =>
      key(bookingsRoot(organizationId), 'linkableSales', params),
  },
};
