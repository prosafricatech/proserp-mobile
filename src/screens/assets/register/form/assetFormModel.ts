// The asset form's values, defaults, validation and request body: a port of the useForm setup in
// live-repo assets/register/AssetFormDialogContent.tsx. Web keeps numbers as typed in comma
// fields; mobile keeps the amount fields as the typed text (AmountField) and converts them the way
// web's yup schema casts them.

import dayjs from 'dayjs';
import * as yup from 'yup';
import type { AssetPayload } from '../../../../api/modules/assets/register/services';
import type {
  AssetAmount,
  AssetDetail,
  AssetStatus,
  DepreciationMethod,
} from '../../../../api/modules/assets/types';
import { dictionary } from '../../../../i18n';

const v = dictionary.assets.register.form.errors.validation;
const m = dictionary.assets.register.mobile.validation;

/** Web's three uses of the dialog: register, edit, and activate a draft (converted from stock). */
export type AssetFormMode = 'create' | 'edit' | 'activate';

export type AssetFormValues = {
  product_id: number | null;
  identification: string;
  remarks: string;
  acquisition_date: string | null;
  acquisition_cost: string;
  salvage_value: string;
  depreciation_method: DepreciationMethod;
  useful_life_months: string;
  depreciation_rate: string;
  depreciation_start_date: string | null;
  accumulated_depreciation_bf: string;
  current_store_id: number | null;
  current_custodian_id: number | null;
  cost_center_id: number | null;
  is_bookable: boolean;
  billing_product_id: number | null;
  status: AssetStatus;
  credit_ledger_id: number | null;
};

/** The yup context: web validates the credit ledger against its postJournal state. */
export type AssetFormContext = { postJournal: boolean };

/** Web's product types for the two product fields (ProductSelect allowedTypes). */
export const ASSET_PRODUCT_TYPES = ['Asset'] as const;
export const BILLING_PRODUCT_TYPES = ['Service', 'Non-Inventory'] as const;

const day = (value?: string | null) => (value ? dayjs(value) : dayjs()).format('YYYY-MM-DD');

const amountText = (value: AssetAmount | null | undefined) =>
  value === null || value === undefined ? '' : String(value);

/**
 * Web's defaultValues. Its salvage value and accumulated depreciation default to 0 and its comma
 * fields show 0 as blank; a blank field here is that 0 (web's '' → 0 transforms).
 */
export function assetFormDefaults(asset: AssetDetail | null | undefined): AssetFormValues {
  return {
    product_id: asset?.product_item?.product?.id ?? null,
    identification: asset?.product_item?.identification ?? '',
    remarks: asset?.product_item?.remarks ?? '',
    acquisition_date: day(asset?.acquisition_date),
    acquisition_cost: amountText(asset?.acquisition_cost),
    salvage_value: amountText(asset?.salvage_value),
    depreciation_method: asset?.depreciation_method ?? 'straight_line',
    useful_life_months: amountText(asset?.useful_life_months),
    depreciation_rate: amountText(asset?.depreciation_rate),
    depreciation_start_date: day(asset?.depreciation_start_date || asset?.acquisition_date),
    accumulated_depreciation_bf: amountText(asset?.accumulated_depreciation_bf),
    current_store_id: asset?.current_store_id ?? null,
    current_custodian_id: asset?.current_custodian_id ?? null,
    cost_center_id: asset?.cost_center_id ?? null,
    is_bookable: Boolean(asset?.is_bookable),
    billing_product_id: asset?.billing_product_id ?? null,
    status: asset?.status && asset.status !== 'draft' ? asset.status : 'active',
    credit_ledger_id: null,
  };
}

const isBlank = (value: unknown) => value === '' || value === null || value === undefined;

// A blank amount field becomes `blank` before the rules run (web's transforms). Web's cost field
// has no transform and fails with yup's English type error; here it is "required".
const blankTo = (blank: number | null | undefined) => (value: unknown, original: unknown) =>
  isBlank(original) ? blank : value;

/**
 * Web's validationSchema for the mode. Every rule there runs (its `.when`s use the object form),
 * so all are kept; web's bare `.positive()` messages get localized text.
 */
export function assetSchema(mode: AssetFormMode) {
  return yup.object({
    product_id:
      mode === 'create'
        ? yup.number().nullable().required(v.product.required).positive(v.product.required)
        : yup.number().nullable(),
    identification:
      mode !== 'activate'
        ? yup.string().required(v.identification.required)
        : yup.string().nullable(),
    acquisition_date:
      mode !== 'activate'
        ? yup.string().nullable().required(v.acquisitionDate.required)
        : yup.string().nullable(),
    acquisition_cost:
      mode !== 'activate'
        ? yup
            .number()
            .transform(blankTo(undefined))
            .required(v.acquisitionCost.required)
            .positive(v.acquisitionCost.positive)
        : // Hidden while activating: the draft's own cost, sent back as it is.
          // Deviation: web casts a blank hidden cost to NaN and blocks the save with an error
          // nobody can see; a blank one is sent as null here.
          yup.number().transform(blankTo(null)).nullable(),
    salvage_value: yup
      .number()
      .transform(blankTo(0))
      .nullable()
      .lessThan(yup.ref('acquisition_cost'), v.salvageValue.lessThan),
    depreciation_method: yup.string().required(v.depreciationMethod.required),
    useful_life_months: yup
      .number()
      .transform(blankTo(null))
      .nullable()
      .when('depreciation_method', {
        is: 'straight_line',
        then: (schema) => schema.required(v.usefulLifeMonths.required).positive(m.positive),
      }),
    depreciation_rate: yup
      .number()
      .transform(blankTo(null))
      .nullable()
      .when('depreciation_method', {
        is: (method: string) => method === 'reducing_balance' || method === 'fixed_percentage',
        then: (schema) => schema.required(v.depreciationRate.required).positive(m.positive),
      }),
    depreciation_start_date: yup
      .string()
      .nullable()
      .when('depreciation_method', {
        is: (method: string) => method !== 'none',
        then: (schema) => schema.required(v.depreciationStartDate.required),
      }),
    accumulated_depreciation_bf: yup
      .number()
      .transform(blankTo(0))
      .nullable()
      .max(yup.ref('acquisition_cost'), v.accumulatedDepreciationBf.max),
    current_store_id: yup.number().nullable(),
    current_custodian_id: yup.number().nullable(),
    cost_center_id: yup.number().nullable(),
    is_bookable: yup.boolean().nullable(),
    billing_product_id: yup.number().nullable(),
    remarks: yup.string().nullable(),
    credit_ledger_id: yup
      .number()
      .nullable()
      .when('$postJournal', {
        is: true,
        then: (schema) =>
          schema.required(v.creditLedger.required).positive(v.creditLedger.required),
      }),
  });
}

const amountOr = (value: string, blank: number | null) => {
  if (isBlank(value)) return blank;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : blank;
};

/**
 * The body web sends: every form value as its schema casts it (blank salvage value and
 * accumulated depreciation → 0, blank useful life and rate → null). Fields the mode hides are
 * still sent, as on web. The caller adds the id (edit, activate) or post_journal (create).
 */
export function assetPayload(values: AssetFormValues): AssetPayload {
  return {
    product_id: values.product_id,
    identification: values.identification,
    remarks: values.remarks,
    acquisition_date: values.acquisition_date,
    acquisition_cost: amountOr(values.acquisition_cost, null),
    salvage_value: amountOr(values.salvage_value, 0),
    depreciation_method: values.depreciation_method,
    useful_life_months: amountOr(values.useful_life_months, null),
    depreciation_rate: amountOr(values.depreciation_rate, null),
    depreciation_start_date: values.depreciation_start_date,
    accumulated_depreciation_bf: amountOr(values.accumulated_depreciation_bf, 0),
    current_store_id: values.current_store_id,
    current_custodian_id: values.current_custodian_id,
    cost_center_id: values.cost_center_id,
    is_bookable: values.is_bookable,
    billing_product_id: values.billing_product_id,
    status: values.status,
    credit_ledger_id: values.credit_ledger_id,
  };
}

/** The form fields a server validation error can be shown on. */
export const ASSET_FORM_FIELDS = new Set<keyof AssetFormValues>([
  'product_id',
  'identification',
  'remarks',
  'acquisition_date',
  'acquisition_cost',
  'salvage_value',
  'depreciation_method',
  'useful_life_months',
  'depreciation_rate',
  'depreciation_start_date',
  'accumulated_depreciation_bf',
  'current_store_id',
  'current_custodian_id',
  'cost_center_id',
  'billing_product_id',
  'status',
  'credit_ledger_id',
]);
