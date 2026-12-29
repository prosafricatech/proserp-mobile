// Port of the logic live-repo production/batches/form/ProductionBatchesForm.jsx (manual input,
// also the edit form) and ProductionBatchesForm2.jsx ("Use BOM") share: the form values, the two
// validation schemas, the defaults, the saved consumptions the edit form sends back, and the body
// both forms send. Also the helpers their line forms share: stores, units, balances, numbers.

import dayjs from 'dayjs';
import * as yup from 'yup';
import type {
  BatchByProduct,
  BatchInventoryInput,
  BatchLedgerExpense,
  BatchOutput,
  MfgProduct,
  MfgStore,
  ProductionBatchDetail,
  ProductionBatchPayload,
  ProductionBatchSubmitType,
  WorkCenter,
} from '../../../../api/modules/manufacturing/types';
import type { ProductStoreBalances } from '../../../../api/modules/procurement/products/types';
import type { SelectOption } from '../../../../components/form/SelectField';
import { indentedStoreName, storeTreeOptions } from '../../../../components/form/storeTree';
import { dictionary } from '../../../../i18n';
import { productUnits } from '../../../processApproval/requisitions/form/itemMath';
import { productOptionLabel } from '../../../procurement/shared/useProcurementOptions';

const v = dictionary.manufacturing.batches.validation;

// ---------- Form values ----------

export type ProductionDates = { start_date: string | null; end_date: string | null };

export type BatchFormValues = ProductionDates & {
  remarks: string;
  submit_type: ProductionBatchSubmitType;
  /**
   * The inputs typed in this form: new lines (manual) or the BOM's lines ("Use BOM"). The saved
   * consumptions of an edited batch are not here: they are read from the latest `batch` on every
   * render and sent ahead of these lines (web combinedInputsConsumptions).
   */
  inventory_inputs: BatchInventoryInput[];
  ledger_expenses: BatchLedgerExpense[];
  by_products: BatchByProduct[];
  outputs: BatchOutput[];
};

/** The four lists the tabs edit, by the tab that holds their line forms. */
export type LineListName = 'inputs' | 'expenses' | 'byProducts' | 'outputs';

/**
 * What the form needs from every open line form (web submitItemForm and setIsDirty): the
 * "Unsaved Changes" warning, and "Add and Submit".
 */
export type LineFormHandle = {
  /** Validates the line and puts it on its list; false when it has errors. */
  submit: () => Promise<boolean>;
  /** Something was typed that is not on the list yet. */
  isDirty: () => boolean;
};

/** Registers an open line form under `${list}:add` or `${list}:edit-${index}` (null: closed). */
export type TrackLineForm = (key: string, handle: LineFormHandle | null) => void;

/** Web defaultValues of both forms. */
export function batchDefaultValues(batch?: ProductionBatchDetail): BatchFormValues {
  return {
    start_date: batch
      ? dayjs(batch.start_date).toISOString()
      : dayjs().startOf('day').toISOString(),
    end_date: batch?.end_date ? dayjs(batch.end_date).toISOString() : null,
    remarks: batch?.remarks ?? '',
    submit_type: 'suspend',
    inventory_inputs: [],
    ledger_expenses: batch?.ledger_expenses ?? [],
    by_products: batch?.by_products ?? [],
    outputs: batch?.outputs ?? [],
  };
}

/**
 * Web inventoryConsumptions: the items of the batch's saved consumptions, as the manual form
 * sends them back with the batch.
 */
export function savedConsumptionInputs(batch?: ProductionBatchDetail): BatchInventoryInput[] {
  return (batch?.inventory_consumptions ?? []).flatMap((consumption) =>
    (consumption.items ?? []).map((item) => ({
      ...item,
      consumptionNo: consumption.consumptionNo,
      consumption_date: dayjs(consumption.consumption_date).toISOString(),
      product_id: item.product.id,
      store_id: consumption.store.id,
    }))
  );
}

/** The body both forms send (web sends the whole form). */
export function buildBatchPayload({
  values,
  batch,
  workCenter,
  savedInputs,
}: {
  values: BatchFormValues;
  batch?: ProductionBatchDetail;
  workCenter: WorkCenter;
  /** The saved consumptions' items (manual form); none for "Use BOM". */
  savedInputs: BatchInventoryInput[];
}): ProductionBatchPayload {
  return {
    id: batch?.id,
    work_center_id: workCenter.id,
    start_date: values.start_date ?? '',
    end_date: values.end_date,
    remarks: values.remarks,
    submit_type: values.submit_type,
    inventory_inputs: [...savedInputs, ...values.inventory_inputs],
    ledger_expenses: values.ledger_expenses,
    by_products: values.by_products,
    outputs: values.outputs,
  };
}

// ---------- Validation ----------

const startDateRule = yup.string().required(v.startDateRequired).typeError(v.startDateRequired);

/** Web ProductionBatchesForm: an output as the batch checks it. */
const outputRule = yup.object({
  product: yup.object().required(v.productRequired).typeError(v.productRequired),
  store_id: yup.number().required(v.storeRequired).typeError(v.storeRequired),
  quantity: yup
    .number()
    .required(v.quantityRequired)
    .positive(v.quantityPositive)
    .typeError(v.quantityRequired),
  measurement_unit_id: yup
    .number()
    .required(v.measurementUnitRequired)
    .typeError(v.measurementUnitRequired),
  value_percentage: yup
    .number()
    .min(0, v.valuePercentageMin)
    .max(100, v.valuePercentageMax)
    .required(v.valuePercentageRequired)
    .typeError(v.valuePercentageRequired),
});

/**
 * Web ProductionBatchesForm: the end date and the outputs are checked when closing, and the
 * outputs' value percentages must then total 100.
 */
export const manualBatchSchema = yup.object({
  start_date: startDateRule,
  end_date: yup
    .string()
    .nullable()
    .when('submit_type', {
      is: 'close',
      then: (schema) => schema.required(v.endingDateRequired).typeError(v.endingDateRequired),
      otherwise: (schema) => schema.notRequired().nullable(),
    }),
  outputs: yup
    .array()
    .of(outputRule)
    .when('submit_type', {
      is: 'close',
      then: (schema) =>
        schema
          .min(1, v.atLeastOneOutputClosing)
          .test('sum-check', v.totalValuePercentage100, function (value) {
            if (!value || value.length === 0) {
              return this.createError({ message: v.atLeastOneOutputRequired });
            }
            const total = value.reduce(
              (sum, output) => sum + (Number(output.value_percentage) || 0),
              0
            );
            return total === 100 || this.createError({ message: v.totalValuePercentage100 });
          }),
      otherwise: (schema) => schema.notRequired(),
    }),
});

/**
 * Web ProductionBatchesForm2: the end date always, and every BOM line's store and used quantity.
 * Deviation: closing without the output shows web's own "You must add at least one Output when
 * closing"; web's Close does nothing then.
 */
export const bomBatchSchema = yup.object({
  start_date: startDateRule,
  end_date: yup.string().required(v.endDateRequired).typeError(v.endDateRequired),
  inventory_inputs: yup.array().of(
    yup.object({
      store_id: yup.number().required(v.storeRequired).typeError(v.storeRequired),
      quantity: yup
        .number()
        .required(v.quantityRequired)
        .min(0, v.quantityMinZero)
        .typeError(v.quantityRequired),
    })
  ),
  outputs: yup.array().when('submit_type', {
    is: 'close',
    then: (schema) => schema.min(1, v.atLeastOneOutputClosing),
    otherwise: (schema) => schema.notRequired(),
  }),
});

/** The message of a list's own rule (RHF keeps it on the list, or on `root` beside line errors). */
export function listErrorMessage(errors: unknown): string | undefined {
  if (!errors || typeof errors !== 'object') return undefined;
  const list = errors as { message?: unknown; root?: { message?: unknown } };
  const message = list.message ?? list.root?.message;
  return typeof message === 'string' && message ? message : undefined;
}

/** The first message of a list's lines (RHF keeps line errors under their index). */
export function firstLineErrorMessage(errors: unknown): string | undefined {
  if (!errors || typeof errors !== 'object') return undefined;
  for (const [key, line] of Object.entries(errors)) {
    if (!/^\d+$/.test(key) || !line || typeof line !== 'object') continue;
    for (const field of Object.values(line as Record<string, unknown>)) {
      const message = (field as { message?: unknown } | undefined)?.message;
      if (typeof message === 'string' && message) return message;
    }
  }
  return undefined;
}

// ---------- Stores ----------

export type StoreChoice = { store: MfgStore; label: string };

/**
 * Web StoreSelector with allowSubStores and proposedOptions = the work center's stores: each
 * store, then its sub-stores (indented), once each.
 */
export function workCenterStoreChoices(workCenter: WorkCenter): StoreChoice[] {
  return storeTreeOptions(workCenter.stores).map((store) => ({
    store: { id: store.id, name: store.name },
    label: indentedStoreName(store, '  '),
  }));
}

/**
 * The work center's stores, plus a saved line's own store when it is no longer one of them. Web's
 * StoreSelector still shows that store (the line's defaultValue) and the line keeps it when it is
 * saved again; without it the field would look empty and the edited line could not be saved.
 */
export function lineStoreChoices(
  choices: StoreChoice[],
  own: MfgStore | null | undefined
): StoreChoice[] {
  if (!own || choices.some((choice) => choice.store.id === own.id)) return choices;
  return [...choices, { store: { id: own.id, name: own.name }, label: own.name }];
}

export const storeSelectOptions = (choices: StoreChoice[]): SelectOption[] =>
  choices.map((choice) => ({ value: String(choice.store.id), label: choice.label }));

export const findStore = (choices: StoreChoice[], value: string | number | null | undefined) =>
  choices.find((choice) => String(choice.store.id) === String(value ?? ''))?.store ?? null;

// ---------- Products and units ----------

/** Web ProductSelect: "Name (Type)"; by-products and outputs offer Inventory products only. */
export function productSelectOptions(
  products: MfgProduct[],
  inventoryOnly = false
): SelectOption[] {
  return products
    .filter((product) => !inventoryOnly || product.type === 'Inventory')
    .map((product) => ({ value: String(product.id), label: productOptionLabel(product) }));
}

/** Web: a picked product's unit is its primary unit, else its legacy unit. */
export function defaultUnitOf(product: MfgProduct) {
  return product.primary_unit
    ? { id: product.primary_unit.id, symbol: product.primary_unit.unit_symbol ?? null }
    : { id: product.measurement_unit_id ?? null, symbol: product.measurement_unit?.symbol ?? null };
}

/** The unit symbol a line shows (web unit_symbol, else measurement_unit, else the product's). */
export const lineUnitSymbol = (line: {
  unit_symbol?: string | null;
  measurement_unit?: { symbol?: string } | null;
  product?: { unit_symbol?: string } | null;
}) => line.unit_symbol || line.measurement_unit?.symbol || line.product?.unit_symbol || '';

/** Web `item.measurement_unit_id ? item.measurement_unit_id : item.measurement_unit.id`. */
export const lineUnitId = (line: {
  measurement_unit_id?: number | null;
  measurement_unit?: { id: number } | null;
}) => line.measurement_unit_id || line.measurement_unit?.id || null;

// ---------- Balances (web InventoryInputsItemForm retrieveBalances) ----------

/** Web's value of `available_balance` while the product is not Inventory or has no store. */
export const NOT_APPLICABLE = 'N/A';

export type BalanceFigures = {
  available: number | typeof NOT_APPLICABLE;
  current?: number;
  unitCost?: number;
};

/**
 * Web retrieveBalances: the store's balance for the work center's cost center, less what the
 * other unsaved lines of this product and store already take (in the picked unit). The current
 * balance adds the edited line's own quantity, or (on the add form) the other lines' quantity,
 * as web's formula does.
 */
export function balanceFigures({
  balances,
  costCenterId,
  lines,
  index,
  item,
  product,
  storeId,
  unitId,
}: {
  balances: ProductStoreBalances | undefined;
  costCenterId: number;
  /** The unsaved lines (not the saved consumptions). */
  lines: BatchInventoryInput[];
  /** The edited line's position; -1 for the add form. */
  index: number;
  item?: BatchInventoryInput;
  product: MfgProduct | undefined;
  storeId: number | null;
  unitId: number | null;
}): BalanceFigures {
  if (!product || product.type !== 'Inventory' || !storeId) return { available: NOT_APPLICABLE };

  const units = productUnits(product);
  const pickedUnit = units.find((unit) => unit.id === unitId);
  const primaryUnitId = product.primary_unit?.id;
  const existingQuantity = lines
    .filter(
      (line, position) =>
        line.store?.id === storeId && line.product.id === product.id && position !== index
    )
    .reduce((total, line) => {
      const lineUnitFactor =
        units.find((unit) => unit.id === line.measurement_unit_id)?.conversion_factor || 1;
      const pickedUnitFactor = pickedUnit?.conversion_factor || 1;
      const factor =
        pickedUnit?.id === primaryUnitId
          ? line.measurement_unit_id !== primaryUnitId
            ? 1 / lineUnitFactor
            : 1
          : line.measurement_unit_id === primaryUnitId
            ? pickedUnitFactor
            : pickedUnitFactor / lineUnitFactor;
      return total + (line.quantity ?? 0) * factor;
    }, 0);

  const entry = balances?.stock_balances?.find(
    (row) => Number(row.cost_center_id) === Number(costCenterId)
  );
  const balance = entry?.balance;
  if (!balance) return { available: 0, current: 0, unitCost: entry?.unit_cost };

  const own = item ? item.quantity : existingQuantity;
  return {
    available: parseFloat((Number(balance) - existingQuantity).toFixed(6)),
    current: parseFloat(String(entry?.current_balance)) + parseFloat(String(own)) || 0,
    unitCost: entry?.unit_cost,
  };
}

// ---------- "Use BOM" ----------

/** Web InventoryInputsItemForm2: a BOM input's quantity for the produced quantity. */
export function scaledQuantity(itemQuantity: number, output: BatchOutput | undefined) {
  if (!output) return itemQuantity;
  const scaled = (output.quantity * itemQuantity) / (output.expectedQunatity || 1);
  return Number.isFinite(scaled) ? scaled : itemQuantity;
}

// ---------- Numbers ----------

/** Web `toLocaleString()`. */
export const plainNumber = (value: number | string | null | undefined) =>
  value === null || value === undefined || value === '' || Number.isNaN(Number(value))
    ? ''
    : Number(value).toLocaleString('en-US');

/** Web `toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })`. */
export const amount2 = (value: number | null | undefined) =>
  Number(value || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

/**
 * Web `toLocaleString('en-US', { style: 'currency', currency: code })`. Without a valid code
 * web throws; here the amount shows with two decimals.
 */
export function currencyAmount(value: number | null | undefined, code?: string | null) {
  const amount = Number(value || 0);
  if (!code) return amount2(amount);
  try {
    return amount.toLocaleString('en-US', { style: 'currency', currency: code });
  } catch {
    return `${code} ${amount2(amount)}`;
  }
}
