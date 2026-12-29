import { yupResolver } from '@hookform/resolvers/yup';
import React, { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton } from 'react-native-paper';
import * as yup from 'yup';
import type { Currency } from '../../../../../../../api/modules/masters/types';
import type { ProductOption } from '../../../../../../../api/modules/processApproval/requisitions/services';
import { useAuth } from '../../../../../../../auth/AuthProvider';
import AmountField from '../../../../../../../components/form/AmountField';
import { SelectInput } from '../../../../../../../components/form/SelectField';
import TextField from '../../../../../../../components/form/TextField';
import { PERMISSIONS } from '../../../../../../../constants/permissions';
import { dictionary } from '../../../../../../../i18n';
import { useAppTheme } from '../../../../../../../theme/ThemeProvider';
import { ProductQuickAdd } from '../../../../../../procurement/products/ProductQuickAdd';
import ProductMultiSelect from '../../../../../../procurement/products/ProductMultiSelect';
import { useCurrencies } from '../../../../../../masters/currencies/currencyQueries';
import {
  productOptionLabel,
  useProductOptions,
} from '../../../../../../procurement/shared/useProcurementOptions';
import BoundTaskFields from '../BoundTaskFields';
import {
  amountText,
  baseCurrencyOf,
  currencySelectOptions,
  productUnitChoices,
  unitAllowsFractional,
  type BoundTo,
  type BudgetCostCenter,
  type ProductLine,
  type ProductRef,
  type TaskOption,
} from '../budgetItemTypes';

const i = dictionary.accountsExtra.budgetForm.items;
const m = dictionary.accountsExtra.budgetForm.mobile;
const tips = dictionary.tooltips;
const e = i.errors;

const NO_PRODUCTS: ProductOption[] = [];

const schema = yup.object({
  product_id: yup.number().required(e.productRequired).typeError(e.productRequired),
  currency_id: yup
    .number()
    .positive(e.currencyRequired)
    .required(e.currencyRequired)
    .typeError(e.currencyRequired),
  exchange_rate: yup
    .number()
    .positive(e.exchangeRateRequired)
    .required(e.exchangeRateRequired)
    .typeError(e.exchangeRateRequired),
  rate: yup.number().positive(e.rateRequired).required(e.rateRequired).typeError(e.rateRequired),
  // Web wholeUnitQuantityTest: the picked unit of the product decides.
  quantity: yup
    .number()
    .positive(e.quantityRequired)
    .required(e.quantityRequired)
    .typeError(e.quantityRequired)
    .test('whole-unit', m.wholeUnitProduct, function (value) {
      return (
        unitAllowsFractional(this.parent.product, this.parent.measurement_unit_id) ||
        !value ||
        Number.isInteger(value)
      );
    }),
  alternative_product_ids: yup
    .array()
    .of(yup.number())
    .nullable()
    .test('unique-alternative-product', e.alternativeSameAsMain, function (ids) {
      if (!ids || ids.length === 0) return true;
      return !ids.includes(this.parent.product_id);
    }),
});

type FormValues = {
  type: 'product';
  product: ProductRef | null | undefined;
  product_id: number | null | undefined;
  currency_id: number;
  currency: ProductLine['currency'];
  exchange_rate: string;
  rate: string;
  quantity: string;
  alternative_product_ids: number[];
  description: string;
  unit_symbol: string;
  measurement_unit_id: number | null;
  measurement_unit?: ProductLine['measurement_unit'];
};

// Web defaultValues: the edited line, or a blank line in currency 1.
const lineDefaults = (line: ProductLine | null | undefined, base?: Currency): FormValues => ({
  type: 'product',
  product: line?.product,
  product_id: line?.product_id || line?.product?.id,
  currency_id: line?.currency_id || Number(line?.currency?.id) || 1,
  currency: line?.currency || base,
  exchange_rate: amountText(line?.exchange_rate || 1),
  rate: amountText(line?.rate || ''),
  quantity: amountText(line?.quantity || ''),
  alternative_product_ids: line?.alternative_product_ids || [],
  description: line?.description || '',
  unit_symbol: line?.unit_symbol || '',
  measurement_unit_id: line?.measurement_unit_id || Number(line?.measurement_unit?.id) || null,
  measurement_unit: line?.measurement_unit || null,
});

// Web reset() after a line is added (it leaves the measurement unit object out).
const blankValues = (base?: Currency): FormValues => ({
  type: 'product',
  product: null,
  product_id: null,
  currency_id: base ? Number(base.id) : 1,
  currency: base ?? null,
  exchange_rate: '1',
  rate: '',
  quantity: '',
  alternative_product_ids: [],
  description: '',
  unit_symbol: '',
  measurement_unit_id: null,
});

type Props = {
  // The line a row edits (web productItem); none for the add form.
  line?: ProductLine | null;
  tasks: TaskOption[];
  costCenter?: BudgetCostCenter;
  onSubmitLine: (line: ProductLine) => void;
  onCloseEdit?: () => void;
  // The quick product registration's success message.
  onNotice: (message: string) => void;
};

// Port of live-repo projectManagement/projects/profile/budgets/budgetItems/tabs/ProductItemsTab.jsx:
// the product line form (add, and edit inside a row), with quick product registration.
export default function ProductItemsTab({
  line,
  tasks,
  costCenter,
  onSubmitLine,
  onCloseEdit,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const currencies = useCurrencies();
  const baseCurrency = baseCurrencyOf(currencies);
  const productsQuery = useProductOptions();
  const productOptions = productsQuery.data ?? NO_PRODUCTS;

  const [quickAddOpen, setQuickAddOpen] = useState(false);
  // WEB-QUIRK: the unit picker starts hidden, so editing a line shows it only after the product
  // is picked again.
  const [selectedUnit, setSelectedUnit] = useState<number | null>(null);
  const [boundTo, setBoundTo] = useState<BoundTo>(
    line?.selectedItemable ? 'Task' : line?.bound_to === 'ProjectTask' ? 'Task' : ''
  );
  const [selectedItemable, setSelectedItemable] = useState<TaskOption | null>(
    line?.selectedItemable ?? tasks.find((task) => task.id === line?.budget_itemable_id) ?? null
  );

  // ---------- Form ----------
  const {
    control,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    mode: 'onChange',
    defaultValues: lineDefaults(line, baseCurrency),
  });
  const [product, currencyId, alternativeIds] = useWatch({
    control,
    name: ['product', 'currency_id', 'alternative_product_ids'],
  });

  // Web's Autocomplete shows the picked product even before the options list it.
  const productChoices: ProductRef[] =
    product && !productOptions.some((option) => option.id === product.id)
      ? [...productOptions, product]
      : productOptions;

  // ---------- Handlers ----------
  // Web updateItems. WEB-QUIRK: an edited line is rebuilt from the form values, so it loses its
  // id and the alternative products the backend listed for it.
  const applyLine = (values: FormValues) => {
    onSubmitLine({
      type: 'product',
      product: values.product || product,
      product_id: values.product_id,
      product_name: values.product?.name || product?.name,
      currency_id: Number(values.currency_id),
      currency: values.currency,
      exchange_rate: Number(values.exchange_rate),
      rate: Number(values.rate),
      quantity: Number(values.quantity),
      alternative_product_ids: values.alternative_product_ids,
      description: values.description,
      unit_symbol: values.unit_symbol,
      measurement_unit_id: values.measurement_unit_id,
      measurement_unit: values.measurement_unit,
      selectedItemable,
      budget_itemable_id: selectedItemable?.id || null,
      bound_to: boundTo === 'Task' ? 'ProjectTask' : null,
    });
    reset(blankValues(baseCurrency));
    setSelectedUnit(null);
    setSelectedItemable(null);
    // WEB-QUIRK: unlike the expense and subcontract forms, "Bound To" keeps its value for the
    // next line (only the task is cleared).
    onCloseEdit?.();
  };

  const submit = () => void handleSubmit(applyLine)();

  // Web ProductSelect onChange (also run for a quick-added product): the product's primary unit
  // (or its legacy unit) becomes the line's unit.
  // WEB-QUIRK: the unit symbol is only set when a unit is picked, so it keeps the previous
  // product's symbol (or stays blank) after a product change.
  const selectProduct = (next: ProductRef | null) => {
    const unitId = next
      ? next.primary_unit
        ? next.primary_unit.id
        : next.measurement_unit_id
      : null;
    setSelectedUnit(unitId ?? null);
    setValue('product', next);
    setValue('measurement_unit_id', unitId ?? null);
    setValue('product_id', next ? next.id : null, { shouldValidate: true, shouldDirty: true });
  };

  const selectUnit = (unitId: number) => {
    setSelectedUnit(unitId);
    // Web only applies a unit of a product with a primary unit (combinedUnits).
    const unit = product?.primary_unit
      ? productUnitChoices(product).find((candidate) => candidate.id === unitId)
      : undefined;
    if (unit) {
      setValue('measurement_unit_id', unit.id);
      setValue('unit_symbol', unit.unit_symbol ?? '');
    }
  };

  const selectCurrency = (currency: Currency | undefined) => {
    setValue('currency_id', currency ? Number(currency.id) : 1, {
      shouldDirty: true,
      shouldValidate: true,
    });
    setValue('currency', currency);
    setValue('exchange_rate', currency ? amountText(currency.exchangeRate) : '1');
  };

  // ---------- Render ----------
  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <View style={styles.row}>
        <View style={styles.flex}>
          <SelectInput
            label={i.labels.productName}
            options={productChoices.map((option) => ({
              value: String(option.id),
              label: productOptionLabel(option),
            }))}
            value={product ? String(product.id) : ''}
            error={errors.product_id?.message}
            onChange={(option) =>
              selectProduct(
                productChoices.find((choice) => String(choice.id) === option.value) ?? null
              )
            }
          />
        </View>
        {checkOrganizationPermission([PERMISSIONS.PRODUCTS_CREATE]) ? (
          <IconButton
            icon="plus"
            mode="outlined"
            style={styles.sideButton}
            accessibilityLabel={tips.addNewProduct}
            onPress={() => setQuickAddOpen(true)}
          />
        ) : null}
      </View>

      {costCenter?.cost_centerable_id ? (
        <BoundTaskFields
          boundTo={boundTo}
          task={selectedItemable}
          tasks={tasks}
          taskLabel={boundTo === 'Task' ? i.labels.selectTask : i.labels.select}
          onBoundToChange={(value) => {
            setSelectedItemable(null);
            setBoundTo(value);
          }}
          onTaskChange={setSelectedItemable}
        />
      ) : null}

      <TextField control={control} name="description" label={i.labels.description} />

      <SelectInput
        label={m.currency}
        options={currencySelectOptions(currencies)}
        value={String(currencyId)}
        error={errors.currency_id?.message}
        onChange={(option) =>
          selectCurrency(currencies.find((currency) => String(currency.id) === option.value))
        }
      />
      {/* WEB-QUIRK: web shows the rate for any currency id above 1, not "non-base". */}
      {Number(currencyId) > 1 ? (
        <AmountField control={control} name="exchange_rate" label={i.labels.exchangeRate} />
      ) : null}

      {/* Web: the unit picker sits at the end of the quantity field. */}
      {product && selectedUnit ? (
        <SelectInput
          label={i.labels.unit}
          options={productUnitChoices(product).map((unit) => ({
            value: String(unit.id),
            label: unit.unit_symbol ?? '',
          }))}
          value={String(selectedUnit)}
          onChange={(option) => selectUnit(Number(option.value))}
        />
      ) : null}
      <AmountField control={control} name="quantity" label={i.labels.quantity} />
      <AmountField control={control} name="rate" label={i.labels.rate} />

      {/* WEB-QUIRK: web passes product objects as excludeIds, so no product is left out of the
          alternatives (whatever its unit). */}
      <ProductMultiSelect
        label={i.labels.alternativeProducts}
        options={productOptions}
        value={productOptions.filter((option) => alternativeIds.includes(option.id))}
        error={errors.alternative_product_ids?.message}
        onChange={(picked) =>
          setValue(
            'alternative_product_ids',
            picked.map((option) => option.id),
            { shouldValidate: true, shouldDirty: true }
          )
        }
      />

      <View style={styles.actions}>
        {line ? (
          <IconButton
            icon="close-box"
            iconColor={palette.success}
            accessibilityLabel={tips.closeEdit}
            onPress={onCloseEdit}
          />
        ) : null}
        <Button mode="contained" icon={line ? 'check' : 'plus'} onPress={submit}>
          {line ? i.buttons.done : i.buttons.add}
        </Button>
      </View>

      {quickAddOpen ? (
        <ProductQuickAdd
          onClose={() => setQuickAddOpen(false)}
          onAdded={selectProduct}
          onNotice={onNotice}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  flex: { flex: 1 },
  sideButton: { marginTop: 25 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8 },
});
