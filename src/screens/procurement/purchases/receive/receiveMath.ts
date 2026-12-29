import type {
  GrnDetails,
  ReceivableOrder,
  ReceivableOrderItem,
} from '../../../../api/modules/procurement/grns/services';
import { dictionary } from '../../../../i18n';

// Pure parts of live-repo purchases/listItem/receive/PurchaseOrderReceiveForm.jsx: the order
// lines, the form's items and additional costs, the totals behind the cost factor and the
// Summary Preview, and the yup validation rules.

const v = dictionary.procurement.forms.purchases.receive.errors.validation;
const cv = dictionary.procurement.forms.purchases.receive.additionalCosts.errors.validation;

// A PO line as the form reads it: when editing, unreceived_quantity also counts what this
// GRN received, and grn_quantity is that amount.
export type ReceiveOrderItem = ReceivableOrderItem & { grn_quantity: number };

// One entry of the form's `items` value.
export type ReceiveItem = {
  unreceived_quantity: number;
  quantity: number | null;
  purchase_order_item_id: number;
  rate: number;
  // One identification / serial number per unit of an Asset line (sparse, like web).
  identifications?: (string | undefined)[];
};

// One entry of web's `additionalCosts` state (the source cost spread with these fields).
export type ReceiveCost = {
  id?: number;
  name?: string;
  credit_ledger_name?: string;
  credit_ledger_id?: number | null;
  ledger?: { id?: number; name?: string } | null;
  currency_id?: number;
  currency?: { id?: number; name?: string } | null;
  currency_name?: string;
  exchange_rate?: number | null;
  reference?: string | null;
  amount?: number | null;
  owed_to_supplier?: boolean;
  vat_exempted?: boolean;
  prepopulated?: boolean;
};

// The fields of the Additional Cost form (web AdditionalCostsTab useForm values).
export type CostFormValues = {
  credit_ledger_name?: string;
  credit_ledger_id?: number | null;
  currency_id: number;
  currency_name?: string;
  exchange_rate: number | null;
  reference?: string | null;
  amount?: number | null;
  owed_to_supplier: boolean;
  vat_exempted: boolean;
};

export type CostFormErrors = Partial<
  Record<'credit_ledger_id' | 'currency_id' | 'exchange_rate' | 'amount', string>
>;

const num = (value: unknown) => Number(value ?? 0);

// Web purchase_order_items: every PO line, with this GRN's quantity added back when editing.
export function receiveOrderItems(order: ReceivableOrder, grn?: GrnDetails | null) {
  return (order.purchase_order_items ?? []).map((item): ReceiveOrderItem => {
    const grnItem = grn?.items.find((line) => line.purchase_order_item_id === item.id);
    let unreceived = num(item.unreceived_quantity);
    if (grnItem) unreceived += num(grnItem.quantity);
    return {
      ...item,
      grn_quantity: grnItem ? num(grnItem.quantity) : 0,
      unreceived_quantity: unreceived,
    };
  });
}

// Web initialItems: goods (Inventory / Asset) that still have something to receive.
export const receivableItems = (orderItems: ReceiveOrderItem[]) =>
  orderItems.filter(
    (item) =>
      ['Inventory', 'Asset'].includes(item.product?.type ?? '') && item.unreceived_quantity > 0
  );

// Web useForm defaultValues.items.
export function defaultItems(rows: ReceiveOrderItem[], editing: boolean): ReceiveItem[] {
  return rows.map((item) => ({
    unreceived_quantity: item.unreceived_quantity,
    quantity: editing ? item.grn_quantity : item.unreceived_quantity,
    purchase_order_item_id: item.id,
    rate: item.rate,
    identifications: editing ? (item.identifications ?? []).map((id) => id ?? undefined) : [],
  }));
}

// Items rebuilt by Reset / Autofill All / Clear All / remove. WEB-QUIRK: like web, the rebuilt
// items carry no identifications, so serial numbers typed before are dropped.
export function rebuiltItems(
  rows: ReceiveOrderItem[],
  quantity: (row: ReceiveOrderItem) => number
): ReceiveItem[] {
  return rows.map((item) => ({
    unreceived_quantity: item.unreceived_quantity,
    quantity: quantity(item),
    purchase_order_item_id: item.id,
    rate: item.rate,
  }));
}

export type SummaryRow = {
  product: string;
  unit?: string;
  rate: number;
  costfactor: number;
  exchangeRate: number;
  receivedQuantity: number;
};

// Web getReceivedItemsSummary. WEB-QUIRK: it walks every PO line with unreceived_quantity !== 0
// (services and removed rows included) and pairs the n-th line with the n-th form item, so
// on mixed orders the quantities can land on the wrong product, exactly as on web.
export function receivedItemsSummary(
  orderItems: ReceiveOrderItem[],
  items: ReceiveItem[],
  costFactor: number,
  exchangeRate: number | null
): SummaryRow[] {
  return orderItems
    .filter((item) => item.unreceived_quantity !== 0)
    .map((item, index) => ({
      product: item.product?.name ?? '',
      unit: item.measurement_unit?.symbol,
      rate: num(item.rate),
      costfactor: costFactor || 1,
      exchangeRate: exchangeRate ?? 0,
      receivedQuantity: items[index]?.quantity || 0,
    }));
}

// Web gettotalAmount: received value in the order currency.
export const summaryTotal = (rows: SummaryRow[]) =>
  rows.reduce((total, item) => total + item.receivedQuantity * item.rate, 0);

// Web getTotalCostAmount: received value in the base currency, cost factor included.
export const summaryCostTotal = (rows: SummaryRow[]) =>
  rows.reduce(
    (total, item) =>
      total + item.exchangeRate * item.rate * item.costfactor * item.receivedQuantity,
    0
  );

// Web percentageReceived: share of the whole order value being received.
export function percentageReceived(orderItems: ReceiveOrderItem[], items: ReceiveItem[]) {
  const originalOrderAmt = orderItems.reduce(
    (sum, item) => sum + num(item.quantity) * num(item.rate),
    0
  );
  return (summaryTotal(receivedItemsSummary(orderItems, items, 1, 1)) / originalOrderAmt) * 100;
}

// Web totalReceivedAmount: rate × quantity × exchange rate of the lines still in the form.
export function receivedAmount(
  orderItems: ReceiveOrderItem[],
  items: ReceiveItem[],
  exchangeRate: number | null
) {
  let total = 0;
  for (const purchaseItem of orderItems) {
    const item = items.find((line) => line.purchase_order_item_id === purchaseItem.id);
    if (purchaseItem.unreceived_quantity > 0 && item) {
      total += num(item.rate) * num(item.quantity) * num(exchangeRate);
    }
  }
  return total;
}

// Web totalAmount: additional costs in the base currency.
export const costsAmount = (costs: ReceiveCost[]) =>
  costs.reduce(
    (total, cost) =>
      total +
      (num(cost.currency_id) > 1 ? num(cost.amount) * num(cost.exchange_rate) : num(cost.amount)),
    0
  );

// Web cost_factor = 1 + totalAmount / totalReceivedAmount (NaN / Infinity when nothing is
// received, as on web).
export const costFactor = (costsTotal: number, receivedTotal: number) =>
  1 + costsTotal / receivedTotal;

// The order's additional costs, scaled to the share being received (web prepopulated rows).
export function prepopulatedCosts(order: ReceivableOrder, percentage: number): ReceiveCost[] {
  return (order.additional_costs ?? []).map((cost) => ({
    ...cost,
    credit_ledger_name: cost.credit_ledger_name || cost.name || cost.ledger?.name,
    credit_ledger_id: cost.ledger?.id,
    currency_id: cost.currency_id || cost.currency?.id,
    // WEB-QUIRK: the order's currency name is shown, not the cost's own currency.
    currency_name: order.currency?.name || cost.currency?.name,
    amount: (parseFloat(String(cost.amount ?? 0)) * percentage) / 100,
    prepopulated: true,
  }));
}

// Web additionalCosts initial state when editing a GRN.
export function grnCosts(grn: GrnDetails): ReceiveCost[] {
  return (grn.additional_costs ?? []).map((cost) => ({
    ...cost,
    credit_ledger_name: cost.credit_ledger_name || cost.name,
    currency_id: cost.currency_id || cost.currency?.id,
    currency_name: cost.currency_name || cost.currency?.name,
  }));
}

// Web updatePercentageAmt: the order's costs are recalculated for the new share and put
// first; a cost is kept only if it is not prepopulated and not mirrored by an order cost.
// WEB-QUIRK: edits made to a mirrored cost are therefore lost when a quantity changes.
export function recalculatedCosts(
  previous: ReceiveCost[],
  order: ReceivableOrder,
  percentage: number
) {
  const mirroredLedgerIds = new Set(
    (order.additional_costs ?? []).map((cost) => cost.ledger?.id).filter(Boolean)
  );
  const kept = previous.filter(
    (cost) =>
      cost.prepopulated !== true && !mirroredLedgerIds.has(cost.credit_ledger_id ?? undefined)
  );
  return [...prepopulatedCosts(order, percentage), ...kept];
}

// Web form value additional_costs (set from the state) and handleSubmitForm: nothing is sent
// when every cost has a null ledger.
export function costsPayload(costs: ReceiveCost[]) {
  const mapped = costs.map((cost) => ({
    credit_ledger_name: cost.credit_ledger_name,
    credit_ledger_id: cost.credit_ledger_id,
    currency_id: cost.currency_id || cost.currency?.id,
    exchange_rate: cost.exchange_rate,
    reference: cost.reference,
    amount: cost.amount,
    owed_to_supplier: cost.owed_to_supplier ?? true,
    vat_exempted: !!cost.vat_exempted,
  }));
  return mapped.every((cost) => cost.credit_ledger_id === null) ? [] : mapped;
}

const isPositive = (value: unknown) =>
  value !== null && value !== undefined && value !== '' && Number(value) > 0;

// Web schema for one item's quantity: required, at most the unreceived quantity, and whole
// for units that do not allow fractions.
export function itemQuantityError(item: ReceiveItem, orderItems: ReceiveOrderItem[]) {
  const value = item.quantity;
  if (value === null || value === undefined || Number.isNaN(value)) return v.quantity.required;
  if (!(value <= item.unreceived_quantity)) return v.quantity.max;
  const poItem = orderItems.find((line) => line.id === item.purchase_order_item_id);
  if (poItem?.measurement_unit?.allows_fractional === false && value && !Number.isInteger(value)) {
    return v.quantity.wholeUnit;
  }
  return undefined;
}

// Web schema for the additional_costs sent with the form: amount, currency and exchange
// rate are required once a cost has a ledger.
export function payloadCostError(cost: ReturnType<typeof costsPayload>[number]) {
  if (!cost.credit_ledger_id) return undefined;
  if (cost.amount === null || cost.amount === undefined || Number.isNaN(Number(cost.amount))) {
    return v.amount.required;
  }
  if (!(Number(cost.amount) > 0)) return v.amount.positive;
  if (!isPositive(cost.currency_id)) return v.currency.required;
  if (!isPositive(cost.exchange_rate)) return v.exchangeRate.required;
  return undefined;
}

// Web AdditionalCostsTab schema.
export function costFormErrors(values: CostFormValues): CostFormErrors {
  const errors: CostFormErrors = {};
  if (values.credit_ledger_id === null || values.credit_ledger_id === undefined) {
    errors.credit_ledger_id = cv.costName.required;
  }
  if (!isPositive(values.currency_id)) errors.currency_id = cv.currency.required;
  if (!isPositive(values.exchange_rate)) errors.exchange_rate = cv.exchangeRate.required;
  if (!isPositive(values.amount)) errors.amount = cv.amount.required;
  return errors;
}

// The fields whose change marks an Additional Cost form dirty (web dirtyFields).
const DIRTY_KEYS = [
  'credit_ledger_id',
  'reference',
  'currency_id',
  'exchange_rate',
  'amount',
  'owed_to_supplier',
  'vat_exempted',
] as const;

export const isCostFormDirty = (values: CostFormValues, initial: CostFormValues) =>
  DIRTY_KEYS.some((key) => (values[key] ?? null) !== (initial[key] ?? null));

// Web AdditionalCostsTab defaultValues for an existing row.
export function costFormValues(cost: ReceiveCost): CostFormValues {
  return {
    credit_ledger_name: cost.credit_ledger_name || cost.name,
    credit_ledger_id: cost.credit_ledger_id,
    currency_id: cost.currency_id || cost.currency?.id || 0,
    currency_name: cost.currency_name || cost.currency?.name,
    exchange_rate: cost.exchange_rate ?? null,
    reference: cost.reference,
    amount: cost.amount,
    owed_to_supplier: cost.owed_to_supplier ?? true,
    vat_exempted: !!cost.vat_exempted,
  };
}

// Web AdditionalCostsTab defaultValues for a new cost: currency 1 at rate 1, owed to supplier.
export function newCostFormValues(currencyOneName?: string): CostFormValues {
  return {
    credit_ledger_name: undefined,
    credit_ledger_id: undefined,
    currency_id: 1,
    currency_name: currencyOneName,
    exchange_rate: 1,
    reference: undefined,
    amount: undefined,
    owed_to_supplier: true,
    vat_exempted: false,
  };
}

// The comma separated display of web's CommaSeparatedField (blank when not a finite number).
export function commaSeparated(value: number | null | undefined) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '';
  const [whole, decimals] = String(value).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return decimals ? `${grouped}.${decimals}` : grouped;
}
