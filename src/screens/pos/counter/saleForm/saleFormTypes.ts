import type { UserOutlet } from '../../../../api/modules/pos/counter/types';
import type { SaleItem, SalesOrder } from '../../../../api/modules/pos/sales/types';
import type { Currency } from '../../../../api/modules/masters/types';
import type { ProductOption } from '../../../../api/modules/processApproval/requisitions/services';
import type {
  AssetBookingPayload,
  BookableAsset,
} from '../../../../api/modules/pos/assetBookings/services';
import {
  indentedStoreOptions,
  storeTreeIds,
  storeTreeOptions,
} from '../../../../components/form/storeTree';

// Shared shapes and helpers of the POS sale form (port of live-repo
// pos/counter/saleForm/**). Web keeps all of this in react-hook-form values and component state.

type OrgId = number | string | undefined;

// ---------- query keys ----------
// ['pos', organizationId, '<resource>', ...params]
export const saleFormKeys = {
  counterSales: (organizationId: OrgId) => ['pos', organizationId, 'counterSales'],
  sale: (organizationId: OrgId, id: number) => ['pos', organizationId, 'sale', id],
  salesPeople: (organizationId: OrgId) => ['pos', organizationId, 'salesPeople'],
  receivableLedgers: (organizationId: OrgId, stakeholderId: number | null) => [
    'pos',
    organizationId,
    'stakeholderReceivableLedgers',
    stakeholderId,
  ],
  storeBalances: (organizationId: OrgId, params: unknown) => [
    'pos',
    organizationId,
    'productStoreBalances',
    params,
  ],
  lastPrice: (organizationId: OrgId, params: unknown) => [
    'pos',
    organizationId,
    'lastPrice',
    params,
  ],
  assetBookings: (organizationId: OrgId) => ['pos', organizationId, 'assetBookings'],
  assetOptions: (organizationId: OrgId, costCenterId: number | null) => [
    'pos',
    organizationId,
    'assetBookings',
    'assetOptions',
    costCenterId,
  ],
  assetAvailability: (organizationId: OrgId, params: unknown) => [
    'pos',
    organizationId,
    'assetBookings',
    'availability',
    params,
  ],
};

// ---------- products and lines ----------
// GET /product_options rows, plus the SKU QuickAdd searches by. vat_exempted arrives as 0/1.
export type SaleProduct = ProductOption & { sku?: string | null };

// A product on a saved sale line (GET /pos/sale/{id} sale_items[].product).
export type SaleLineProduct =
  SaleProduct | (SaleItem['product'] & { id?: number; unit_symbol?: string });

// One cart line as web keeps it in SaleDialogForm's `items` state: the item form's values, a
// QuickAdd / booking line, or a saved sale_items row (edit) with its store copied from
// inventory_movement. The whole object is sent to the backend, like web.
export type SaleLine = {
  id?: number;
  product: SaleLineProduct;
  product_id?: number;
  store_id?: number | null | false;
  description?: string | null;
  quantity: number;
  rate: number;
  conversion_factor?: number;
  measurement_unit_id?: number | null;
  unit_symbol?: string | null;
  measurement_unit?: { id?: number; symbol?: string } | null;
  available_balance?: number | 'N/A';
  current_balance?: number;
  inventory_movement?: { store_id?: number | null } | null;
  [key: string]: unknown;
};

// WEB-QUIRK: web charges VAT on every product whose vat_exempted is not exactly 1, so a
// boolean `true` (as typed on saved sale items) still counts as VAT-able.
export const chargesVat = (product?: { vat_exempted?: unknown } | null) =>
  product?.vat_exempted !== 1;

// Web SaleItemRow unit column: unit_symbol, else the saved unit, else the product's unit.
export const lineUnitSymbol = (line: SaleLine) =>
  line.unit_symbol
    ? line.unit_symbol
    : line.measurement_unit?.symbol
      ? line.measurement_unit.symbol
      : ((line.product as { unit_symbol?: string }).unit_symbol ?? '');

export const productLabel = (product: SaleProduct) =>
  product.type ? `${product.name} (${product.type})` : product.name;

// ---------- outlet stores ----------
type StoreNode = { id: number; name: string; children?: StoreNode[] };

// Web: `Array.isArray(stores) ? stores : Object.values(stores)` (the outlet's stores may
// arrive keyed by id).
export const outletStoresOf = (outlet: UserOutlet | null): StoreNode[] => {
  const stores = outlet?.stores as unknown;
  if (!stores) return [];
  return (Array.isArray(stores) ? stores : Object.values(stores as object)) as StoreNode[];
};

// Web StoreSelector with allowSubStores, proposedOptions = the outlet's stores and
// includeStores = authOrganization.stores: every outlet store and sub-store the user may use.
export function saleStoreOptions(outletStores: StoreNode[], authStores?: StoreNode[] | null) {
  let options = storeTreeOptions(outletStores, { dropMissingIds: true });
  if (authStores) {
    const includeIds = storeTreeIds(authStores);
    options = options.filter((store) => includeIds.has(store.id));
  }
  return indentedStoreOptions(options, '— ');
}

// ---------- header ----------
export type SubmitType = 'complete' | 'pending';
export type PaymentMethod = 'instant' | 'on_account';

// SaleDialogForm's react-hook-form values (everything except `items`).
export type SaleHeader = {
  transaction_date: string | null;
  currency_id: number | null;
  // Set once the currency changes; a new sale otherwise sends the base currency (web default).
  currency?: Currency | null;
  exchange_rate: number | null;
  stakeholder_id: number | null;
  tin?: string | null;
  vrn?: string | null;
  reference: string | null;
  payment_method: PaymentMethod;
  debit_ledger_id: number | null;
  sales_person?: string | null;
  remarks: string | null;
  // WEB-QUIRK: `false` (not 0) when POS defaults to VAT inclusive but the organization is not
  // VAT registered; web sends it as is.
  vat_percentage: number | false;
  submitType: SubmitType;
  instant_sale: boolean;
};

export type SaleErrorKey =
  | 'transaction_date'
  | 'currency_id'
  | 'exchange_rate'
  | 'stakeholder_id'
  | 'reference'
  | 'payment_method'
  | 'debit_ledger_id'
  | 'sales_person'
  | 'remarks'
  | 'sales_outlet_counter_id'
  | 'submitType'
  | 'items';

export type SaleErrors = Partial<Record<SaleErrorKey, string>>;

export type LedgerOption = { id: number; name: string };

// The values SaleItemForm's recent-price lookup reads (web getLastPriceItems).
export type LastPriceContext = {
  stakeholder_id: number | null;
  currency_id: number | null;
  date: string | null;
};

// Web pendingBooking: the booking AssetBookingQuickAddForm returned, created once the sale saves.
export type PendingBooking = { payload: AssetBookingPayload; asset: BookableAsset };

// The sale web's EditSales passes in: GET /pos/sale/{id}.
export type EditableSale = SalesOrder & {
  has_delivery_notes?: boolean;
  sale_items?: (SaleItem & Record<string, unknown>)[];
};

// Response of GET /products/{id}/balances (productsApi.storeBalances).
export type SaleStoreBalances = {
  stock_balances?: {
    store_id?: number;
    cost_center_id?: number | string | null;
    balance?: number | string | null;
    current_balance?: number | string | null;
  }[];
  selling_price?: { price?: number | string | null } | null;
};

export const twoDecimals = (value: number) =>
  value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
