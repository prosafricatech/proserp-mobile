// Shared pieces of the bill of materials form (live-repo production/boms/form/): the lines the
// form keeps, the handles of its line forms (the user's "Add and Submit" rule), and web's product
// and unit rules for its three product pickers (output product, input product, alternative).

import type {
  BillOfMaterialDetail,
  BomAlternativePayload,
  BomItemPayload,
  MfgProduct,
  MfgUnitOption,
} from '../../../../api/modules/manufacturing/types';
import {
  productUnits,
  unitAllowsFractional,
} from '../../../processApproval/requisitions/form/itemMath';

// ---------- Lines ----------

/** An alternative as the form keeps it. `key` names its row on screen; it is never sent. */
export type AlternativeLine = BomAlternativePayload & { key: string };

/** An input product as the form keeps it, with its alternatives. `key` is never sent. */
export type ItemLine = Omit<BomItemPayload, 'alternatives'> & {
  key: string;
  alternatives: AlternativeLine[];
};

/**
 * What a line form hands its owner (web formItem): the product and its quantity in a unit. The
 * alternative form also carries over a saved alternative's remarks, as web does.
 */
export type BomLineValues = {
  product: MfgProduct;
  product_id?: number;
  quantity?: number | null;
  measurement_unit_id?: number | null;
  conversion_factor?: number;
  unit_symbol?: string | null;
  remarks?: string | null;
};

let lastLineKey = 0;

/**
 * A key for a new row. Rows keep their own state (an open edit form, a typed alternative) by it,
 * so removing a row never moves that state to the next one.
 */
export const newLineKey = () => {
  lastLineKey += 1;
  return `line-${lastLineKey}`;
};

/** Every product, for finding a saved line's product, and the ones the pickers offer. */
export type BomProducts = {
  all: MfgProduct[];
  /** Web's pickers leave out every product that is not Inventory (excludeIds). */
  inventory: MfgProduct[];
};

export const isInventory = (product?: MfgProduct | null) => product?.type === 'Inventory';

/**
 * Web BillOfMaterialForm `items` and BillOfMaterialItemRow `alternatives`: a saved BOM's items,
 * each with its product option (units and type). The saved product stands in when the option is
 * missing (web would show and send no product then).
 */
export function itemLinesOf(bom: BillOfMaterialDetail, products: MfgProduct[]): ItemLine[] {
  return (bom.items ?? []).map((item) => ({
    ...item,
    key: newLineKey(),
    product: products.find((product) => product.id === item.product_id) ?? item.product,
    alternatives: (item.alternatives ?? []).map((alternative) => ({
      ...alternative,
      key: newLineKey(),
      // WEB-QUIRK: an alternative that comes without a product_id is sent with its own id there.
      product_id: alternative.product_id ? alternative.product_id : alternative.id,
    })),
  }));
}

/** The lines as web sends them: the whole line objects, without the row keys. */
export function itemsPayload(items: ItemLine[]): BomItemPayload[] {
  return items.map(({ key, alternatives, ...item }) => ({
    ...item,
    alternatives: alternatives.map(({ key: alternativeKey, ...alternative }) => alternative),
  }));
}

// ---------- Line form handles ("Add and Submit") ----------

/** One open line form (an add form, or a row being edited), for "Add and Submit". */
export type LineFormHandle = {
  /** Validates and applies the line (adds it, or replaces the edited one); false if invalid. */
  submit: () => Promise<boolean>;
  /** The form holds input that is not on the list. */
  isDirty: () => boolean;
};

/** An item row's open line forms: its edit form, its alternative form, alternatives being edited. */
export type ItemRowHandle = {
  hasUnaddedLine: () => boolean;
  /** Applies them in screen order; false at the first invalid one, which shows its errors. */
  applyUnaddedLines: () => Promise<boolean>;
};

// ---------- Products and units ----------

/** The units a quantity may be entered in (web combinedUnits, or the product's one unit). */
export const unitsOf = (product?: MfgProduct | null): MfgUnitOption[] => productUnits(product);

/** Web: a picked product starts in its primary unit, else in its measurement unit. */
export const defaultUnitOf = (product: MfgProduct) =>
  product.primary_unit ? product.primary_unit.id : (product.measurement_unit_id ?? null);

export const defaultUnitSymbolOf = (product: MfgProduct) =>
  product.primary_unit
    ? (product.primary_unit.unit_symbol ?? null)
    : (product.measurement_unit?.symbol ?? null);

/** Web wholeUnitQuantityTest: a quantity in a unit sold whole cannot be a fraction. */
export const allowsQuantity = (
  product: MfgProduct | null | undefined,
  unitId: number | null | undefined,
  value: number | null | undefined
) => unitAllowsFractional(product, unitId) || !value || Number.isInteger(value);

/** The unit a row shows: the line's own symbol, its saved unit's, else the product's. */
export const lineUnitSymbol = (line: {
  unit_symbol?: string | null;
  measurement_unit?: { symbol?: string } | null;
  product?: MfgProduct | null;
}) => line.unit_symbol || line.measurement_unit?.symbol || line.product?.unit_symbol || '';

/** The first message of a form error (RHF nests line errors by field), leaving out `skip`. */
export function firstMessage(error: unknown, skip?: string): string | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const { message } = error as { message?: unknown };
  if (typeof message === 'string' && message) return message;
  for (const [key, value] of Object.entries(error)) {
    // `ref` is the field's element, not an error.
    if (key === skip || key === 'ref') continue;
    const found = firstMessage(value);
    if (found) return found;
  }
  return undefined;
}
