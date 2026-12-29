// Port of live-repo production/batches/form/ByProductsItemForm.jsx: the form of the By-products
// tab that adds a by-product, and the editor a row opens. An Inventory product (once per batch),
// a work center store, the quantity in one of the product's units, an optional market value and
// remarks. Web's by-product form never reports typed input to the "Unsaved Changes" warning;
// mobile does, as for the other line forms (the Add and Submit rule).

import { yupResolver } from '@hookform/resolvers/yup';
import React, { useImperativeHandle } from 'react';
import { type Resolver, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import * as yup from 'yup';
import type { BatchByProduct, WorkCenter } from '../../../../api/modules/manufacturing/types';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { productUnits } from '../../../processApproval/requisitions/form/itemMath';
import { useProductOptions } from '../../../procurement/shared/useProcurementOptions';
import {
  defaultUnitOf,
  findStore,
  lineStoreChoices,
  type LineFormHandle,
  lineUnitId,
  productSelectOptions,
  storeSelectOptions,
  workCenterStoreChoices,
} from './batchForm';
import LineFormActions from './fields/LineFormActions';
import NumberField from './fields/NumberField';
import PickerField from './fields/PickerField';
import QuantityUnitField from './fields/QuantityUnitField';
import TextValueField from './fields/TextValueField';

const t = dictionary.manufacturing.batches;
const v = t.validation;

type ByProductValues = {
  /** '' for none. */
  product_id: string;
  /** '' for none. */
  store_id: string;
  quantity: number | null;
  market_value: number | null;
  remarks: string;
  measurement_unit_id: number | null;
  conversion_factor: number | null;
  unit_symbol: string | null;
};

// The by-products already listed and the edited row (web's unique-product test).
type ByProductContext = { lines: BatchByProduct[]; index: number };

const lineProductId = (line?: BatchByProduct) => line?.product_id ?? line?.product?.id;

const byProductSchema = yup.object({
  product_id: yup
    .string()
    .required(v.productRequired)
    .test('unique-product', v.productExists, (value, context) => {
      const { lines, index } = context.options.context as ByProductContext;
      const productId = Number(value);
      const isEditing = index > -1 && lineProductId(lines[index]) === productId;
      const isDuplicate = lines.some((line) => lineProductId(line) === productId);
      return isEditing || !isDuplicate;
    }),
  store_id: yup.string().required(v.storeRequired),
  quantity: yup
    .number()
    .nullable()
    .required(v.quantityRequired)
    .positive(v.quantityRequired)
    .typeError(v.quantityRequired),
  measurement_unit_id: yup
    .number()
    .nullable()
    .required(v.measurementUnitRequired)
    .typeError(v.measurementUnitRequired),
});

const byProductResolver = yupResolver(byProductSchema) as unknown as Resolver<
  ByProductValues,
  ByProductContext
>;

const EMPTY_VALUES: ByProductValues = {
  product_id: '',
  store_id: '',
  quantity: null,
  market_value: null,
  remarks: '',
  measurement_unit_id: null,
  conversion_factor: 1,
  unit_symbol: null,
};

function initialValues(item?: BatchByProduct): ByProductValues {
  if (!item) return EMPTY_VALUES;
  return {
    product_id: String(lineProductId(item) ?? ''),
    store_id: String(item.store_id ?? item.store?.id ?? ''),
    quantity: item.quantity ?? null,
    market_value: item.market_value ?? null,
    remarks: item.remarks ?? '',
    measurement_unit_id: lineUnitId(item),
    conversion_factor: item.conversion_factor ?? null,
    unit_symbol: item.measurement_unit?.symbol || item.unit_symbol || null,
  };
}

const sameValues = (a: ByProductValues, b: ByProductValues) =>
  a.product_id === b.product_id &&
  a.store_id === b.store_id &&
  (a.quantity ?? null) === (b.quantity ?? null) &&
  (a.market_value ?? null) === (b.market_value ?? null) &&
  (a.remarks ?? '') === (b.remarks ?? '') &&
  (a.measurement_unit_id ?? null) === (b.measurement_unit_id ?? null);

type Props = {
  item?: BatchByProduct;
  /** The row's position; -1 for the "Add" form. */
  index: number;
  workCenter: WorkCenter;
  /** The by-products as they are now (the unique-product check). */
  getLines: () => BatchByProduct[];
  onSave: (line: BatchByProduct, index: number) => void;
  onCloseEdit?: () => void;
  ref?: React.Ref<LineFormHandle>;
};

export default function ByProductsItemForm({
  item,
  index,
  workCenter,
  getLines,
  onSave,
  onCloseEdit,
  ref,
}: Props) {
  const { palette } = useAppTheme();
  const productsQuery = useProductOptions();
  const products = productsQuery.data;
  const storeChoices = lineStoreChoices(workCenterStoreChoices(workCenter), item?.store);

  // ---------- Form ----------
  const defaults = initialValues(item);
  const { control, handleSubmit, setValue, getValues, reset, setError, formState } = useForm<
    ByProductValues,
    ByProductContext
  >({
    defaultValues: defaults,
    resolver: (values, _context, options) =>
      byProductResolver(values, { lines: getLines(), index }, options),
  });
  const errors = formState.errors;
  const [productValue, storeValue, quantity, marketValue, remarks, unitId] = useWatch({
    control,
    name: ['product_id', 'store_id', 'quantity', 'market_value', 'remarks', 'measurement_unit_id'],
  });

  const findProduct = (productId: string) =>
    products?.find((option) => String(option.id) === productId) ??
    (item && String(lineProductId(item)) === productId ? item.product : undefined);
  const product = findProduct(productValue);
  const units = productUnits(product);

  // ---------- Save (web updateItems) ----------
  // Returns whether the line was saved, for "Add and Submit".
  const save = (values: ByProductValues): boolean => {
    const picked = findProduct(values.product_id);
    const store = findStore(storeChoices, values.store_id);
    // Shown, not dropped: a press that cannot save says why.
    if (!picked) setError('product_id', { message: v.productRequired });
    if (!store) setError('store_id', { message: v.storeRequired });
    if (!picked || !store) return false;
    // WEB-QUIRK: the line is rebuilt from the form values, so an edited row keeps no other field
    // it had (web sends only what its form holds).
    onSave(
      {
        product: picked,
        product_id: picked.id,
        store,
        store_id: store.id,
        quantity: values.quantity ?? 0,
        market_value: values.market_value,
        rate: item?.rate ?? null,
        remarks: values.remarks,
        measurement_unit_id: values.measurement_unit_id ?? undefined,
        conversion_factor: values.conversion_factor ?? undefined,
        unit_symbol: values.unit_symbol,
      },
      index
    );
    if (item) {
      onCloseEdit?.();
      return true;
    }
    reset(EMPTY_VALUES);
    return true;
  };

  useImperativeHandle(ref, () => ({
    submit: async () => {
      let saved = false;
      await handleSubmit((values) => {
        saved = save(values);
      })();
      return saved;
    },
    isDirty: () => !sameValues(getValues(), defaults),
  }));

  // Web setValue(…, { shouldValidate: true, shouldDirty: true }).
  const change = { shouldDirty: true, shouldValidate: true } as const;

  return (
    <View style={[styles.form, { borderColor: palette.divider }]}>
      <PickerField
        label={t.labels.product}
        options={productSelectOptions(products ?? [], true)}
        value={product ? productValue : ''}
        error={errors.product_id?.message}
        clearable
        loading={productsQuery.isLoading}
        onChange={(option) => {
          const picked = option ? findProduct(option.value) : undefined;
          if (picked) {
            const unit = defaultUnitOf(picked);
            setValue('measurement_unit_id', unit.id);
            setValue('unit_symbol', unit.symbol);
            setValue('product_id', String(picked.id), change);
          } else {
            setValue('measurement_unit_id', null);
            setValue('unit_symbol', null);
            setValue('product_id', '', change);
          }
        }}
      />

      <PickerField
        label={t.labels.store}
        options={storeSelectOptions(storeChoices)}
        value={storeValue}
        error={errors.store_id?.message}
        clearable
        onChange={(option) => setValue('store_id', option?.value ?? '', change)}
      />

      <QuantityUnitField
        label={t.labels.quantity}
        value={quantity}
        error={errors.quantity?.message ?? errors.measurement_unit_id?.message}
        units={product ? units : []}
        unitId={unitId}
        onChange={(next) => setValue('quantity', next, change)}
        onUnitChange={(unit) => {
          setValue('measurement_unit_id', unit.id);
          setValue('unit_symbol', unit.unit_symbol ?? null);
          setValue('conversion_factor', unit.conversion_factor ?? null, { shouldDirty: true });
        }}
      />

      <NumberField
        label={t.labels.marketValue}
        value={marketValue}
        onChange={(next) => setValue('market_value', next, change)}
      />

      <TextValueField
        label={t.labels.remarks}
        value={remarks}
        onChange={(text) => setValue('remarks', text, { shouldDirty: true })}
      />

      <LineFormActions
        editing={!!item}
        onSubmit={() => void handleSubmit(save)()}
        onCloseEdit={onCloseEdit}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 8, borderWidth: 1, borderRadius: 10, padding: 10 },
});
