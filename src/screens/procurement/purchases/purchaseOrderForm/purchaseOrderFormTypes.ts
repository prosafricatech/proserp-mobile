import type { LedgerOption } from '../../../../api/modules/accounts/ledgers/services';
import type {
  PurchaseOrderAdditionalCost,
  PurchaseOrderItem,
} from '../../../../api/modules/procurement/purchaseOrders/services';
import type { CostCenterOption } from '../../../../components/form/CostCenterMultiSelect';

// Shared types and helpers of the purchase order form (port of live-repo
// procurement/purchases/purchaseOrderForm/*).

// A line of the order: loaded from GET /purchase_orders/{id}/edit or built by the item form.
export type OrderItem = PurchaseOrderItem;
// An additional cost: loaded with the order or built by the additional cost form.
export type OrderCost = PurchaseOrderAdditionalCost;

// What the order form needs from an open line or cost form (the add forms and row editors):
// "Add and Submit" saves the ones that hold input.
export type OrderLineFormHandle = {
  // Validates and hands the line or cost over; false when it has errors.
  submit: () => boolean;
  // The form holds input that is not on the order yet.
  isDirty: () => boolean;
};

// The react-hook-form values of web PurchaseOrderDialogForm that are not lines or costs.
export type OrderHeader = {
  order_date: string | null;
  stakeholder_id: number | null;
  reference: string | null;
  date_required: string | null;
  currency_id: number;
  exchange_rate: number | null;
  cost_centers: CostCenterOption[];
  terms_of_payment: string | null;
  remarks: string | null;
  // The checkbox choices; the dialog derives what is submitted (permissions, cash purchase).
  instant_pay: boolean;
  instant_receive: boolean;
  credit_ledger_id: number | null;
  store_id: number | null;
  // Only present once a supplier was picked (web setValue('tin') / setValue('vrn')).
  tin?: string | null;
  vrn?: string | null;
  // Set when "Cash Purchase" is picked, and kept afterwards like the web form value.
  instant_invoice?: false;
};

export type OrderErrorKey =
  | 'order_date'
  | 'currency_id'
  | 'cost_centers'
  | 'exchange_rate'
  | 'credit_ledger_id'
  | 'store_id'
  | 'stakeholder_ledger_id'
  | 'items';

export type OrderErrors = Partial<Record<OrderErrorKey, string>>;

// Web compares product.vat_exempted with 1 and 0 (the backend sends integers); booleans map
// to the same numbers and a missing flag stays null.
export const vatExemptFlag = (product?: { vat_exempted?: unknown } | null) =>
  product?.vat_exempted === undefined || product?.vat_exempted === null
    ? null
    : Number(product.vat_exempted);

// Web PurchaseOrderItemRow: unit_symbol, else measurement_unit.symbol, else product.unit_symbol.
export const lineUnitSymbol = (item: OrderItem) =>
  item.unit_symbol || item.measurement_unit?.symbol || item.product?.unit_symbol || '';

// Web LedgerSelect (showCurrency): "Name (CODE)" when the ledger carries a currency.
export const ledgerLabel = (ledger: LedgerOption & { currency?: { code?: string } | null }) =>
  ledger.currency?.code ? `${ledger.name} (${ledger.currency.code})` : ledger.name;

// toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 }).
export const twoDecimals = (value: number) =>
  value.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
