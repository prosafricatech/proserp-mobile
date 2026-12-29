// Port of live-repo production/batches/form/OutputsItemForm.jsx: the form of the Outputs tab
// (manual form) that adds an output, and the editor a row opens. An Inventory product (once per
// batch), a work center store, the quantity in one of the product's units, its share of the
// batch value (value percentage; the outputs may not total more than 100) and remarks.

import { yupResolver } from '@hookform/resolvers/yup';
import React, { useImperativeHandle } from 'react';
import { type Resolver, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import * as yup from 'yup';
import type { BatchOutput, WorkCenter } from '../../../../api/modules/manufacturing/types';
import { dictionary, format } from '../../../../i18n';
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

type OutputValues = {
  /** '' for none. */
  product_id: string;
  /** '' for none. */
  store_id: string;
  quantity: number | null;
  value_percentage: number | null;
  remarks: string;
  measurement_unit_id: number | null;
  conversion_factor: number | null;
  unit_symbol: string | null;
};

// The outputs already listed and the edited row (web context { outputs, item }).
type OutputContext = { lines: BatchOutput[]; index: number };

const lineProductId = (line?: BatchOutput) => line?.product_id ?? line?.product?.id;

const outputSchema = yup.object({
  product_id: yup
    .string()
    .required(v.productRequired)
    .test('unique-product', v.productExists, (value, context) => {
      const { lines, index } = context.options.context as OutputContext;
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
  value_percentage: yup
    .number()
    .nullable()
    .min(0, v.valuePercentageMin)
    .max(100, v.valuePercentageMax)
    .required(v.valuePercentageRequired)
    .typeError(v.valuePercentageRequired)
    .test('sum-check', v.valuePercentageRequired, function (value) {
      const { lines, index } = this.options.context as OutputContext;
      if (value === null || value === undefined) return true;
      // The other outputs' total (the edited row left out).
      const totalBefore = lines.reduce(
        (total, line, position) =>
          total + (position === index ? 0 : Number(line.value_percentage) || 0),
        0
      );
      return (
        totalBefore + value <= 100 ||
        this.createError({
          message: format(v.totalValuePercentageExceed, { total: totalBefore }),
        })
      );
    }),
});

const outputResolver = yupResolver(outputSchema) as unknown as Resolver<
  OutputValues,
  OutputContext
>;

const EMPTY_VALUES: OutputValues = {
  product_id: '',
  store_id: '',
  quantity: null,
  value_percentage: null,
  remarks: '',
  measurement_unit_id: null,
  conversion_factor: 1,
  unit_symbol: null,
};

function initialValues(item?: BatchOutput): OutputValues {
  if (!item) return EMPTY_VALUES;
  return {
    product_id: String(lineProductId(item) ?? ''),
    store_id: String(item.store_id ?? item.store?.id ?? ''),
    quantity: item.quantity ?? null,
    value_percentage: item.value_percentage ?? null,
    remarks: item.remarks ?? '',
    measurement_unit_id: lineUnitId(item),
    conversion_factor: item.conversion_factor ?? null,
    unit_symbol: item.measurement_unit?.symbol || item.unit_symbol || null,
  };
}

const sameValues = (a: OutputValues, b: OutputValues) =>
  a.product_id === b.product_id &&
  a.store_id === b.store_id &&
  (a.quantity ?? null) === (b.quantity ?? null) &&
  (a.value_percentage ?? null) === (b.value_percentage ?? null) &&
  (a.remarks ?? '') === (b.remarks ?? '') &&
  (a.measurement_unit_id ?? null) === (b.measurement_unit_id ?? null);

type Props = {
  item?: BatchOutput;
  /** The row's position; -1 for the "Add" form. */
  index: number;
  workCenter: WorkCenter;
  /** The outputs as they are now (unique product, value percentage total). */
  getLines: () => BatchOutput[];
  onSave: (line: BatchOutput, index: number) => void;
  onCloseEdit?: () => void;
  ref?: React.Ref<LineFormHandle>;
};

export default function OutputsItemForm({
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
    OutputValues,
    OutputContext
  >({
    defaultValues: defaults,
    resolver: (values, _context, options) =>
      outputResolver(values, { lines: getLines(), index }, options),
  });
  const errors = formState.errors;
  const [productValue, storeValue, quantity, valuePercentage, remarks, unitId] = useWatch({
    control,
    name: [
      'product_id',
      'store_id',
      'quantity',
      'value_percentage',
      'remarks',
      'measurement_unit_id',
    ],
  });

  const findProduct = (productId: string) =>
    products?.find((option) => String(option.id) === productId) ??
    (item && String(lineProductId(item)) === productId ? item.product : undefined);
  const product = findProduct(productValue);
  const units = productUnits(product);

  // ---------- Save (web updateItems) ----------
  // Returns whether the line was saved, for "Add and Submit".
  const save = (values: OutputValues): boolean => {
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
        value_percentage: values.value_percentage ?? 0,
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
        label={t.labels.valuePercentage}
        value={valuePercentage}
        suffix="%"
        error={errors.value_percentage?.message}
        onChange={(next) => setValue('value_percentage', next, change)}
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
