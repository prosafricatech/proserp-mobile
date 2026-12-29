import { yupResolver } from '@hookform/resolvers/yup';
import { skipToken, useQuery } from '@tanstack/react-query';
import React, { useImperativeHandle, useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, HelperText, IconButton, ProgressBar, Text, TextInput } from 'react-native-paper';
import * as yup from 'yup';
import { priceListsApi } from '../../../../api/modules/pos/priceLists/services';
import type {
  PriceListItem,
  PriceListProduct,
  PriceListUnit,
} from '../../../../api/modules/pos/priceLists/types';
import { useAuth } from '../../../../auth/AuthProvider';
import { formatCommaSeparatedValue } from '../../../../components/form/AmountField';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import {
  productOptionLabel,
  useProductOptions,
} from '../../../procurement/shared/useProcurementOptions';
import OptionPicker, { type PickerOption } from '../../../../components/form/OptionPicker';
import { priceListKeys } from '../priceListQueries';
import {
  productUnitsOf,
  type CommittedItem,
  type FormItem,
  type PriceListItemFormHandle,
} from './priceListFormItem';

const t = dictionary.pos.forms.priceLists;
const v = t.validation;
const tips = dictionary.tooltips;

type ItemValues = {
  product: PriceListProduct | null | undefined;
  price: number;
  bottom_cap: number;
  measurement_unit_id?: number;
  unit_symbol?: string;
  product_id?: number;
};

const schema = yup.object({
  product: yup.object().required(v.productRequired).typeError(v.productRequired),
  price: yup
    .number()
    .required(v.priceRequired)
    .positive(v.priceRequired)
    .typeError(v.priceRequired),
  // WEB-QUIRK: the bottom cap must be positive, so 0 is rejected even though web pre-fills 0.
  bottom_cap: yup
    .number()
    .positive(v.invalidBottomCap)
    .typeError(v.invalidBottomCap)
    .test('bottom-cap-max', v.bottomCapExceeds, (value, context) => {
      if (value === undefined || value === null) return true;
      return value <= (context.parent as ItemValues).price;
    }),
});

// Web sanitizedNumber(): the typed amount without its thousands separators.
const parseAmount = (text: string) => parseFloat(text.replace(/,/g, ''));

// Web CommaSeparatedField: digits and one decimal point, shown with thousands separators.
const acceptsAmount = (text: string) => {
  const raw = text.replace(/,/g, '');
  return raw === '' || /^\d*\.?\d*$/.test(raw);
};

function AmountInput({
  label,
  value,
  error,
  onChange,
}: {
  label: string;
  value: string;
  error?: string;
  onChange: (text: string) => void;
}) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.flex}>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      <TextInput
        mode="outlined"
        dense
        keyboardType="decimal-pad"
        accessibilityLabel={label}
        value={value}
        error={!!error}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        activeOutlineColor={palette.primary}
        textColor={palette.textPrimary}
        style={{ backgroundColor: palette.paper }}
        onChangeText={(text) => {
          if (acceptsAmount(text)) onChange(text);
        }}
      />
      {error ? (
        <HelperText type="error" visible>
          {error}
        </HelperText>
      ) : null}
    </View>
  );
}

type Props = {
  ref?: React.Ref<PriceListItemFormHandle>;
  // The row being edited; the "Add Item" form has none.
  item?: FormItem;
  index?: number;
  items: FormItem[];
  fuelPriceLists?: boolean;
  // Only the "Add Item" form shows the average cost.
  costInsights?: boolean;
  costCenterId?: number | null;
  storeId?: number | null;
  onSave: (item: PriceListItem, index: number) => void;
  onCloseEdit?: () => void;
};

// Port of live-repo pos/priceLists/form/PriceListItemForm.tsx: product, unit, price and bottom
// cap of one price list item ("Add Item" form, or a row being edited).
export default function PriceListItemForm({
  ref,
  item,
  index = -1,
  items,
  fuelPriceLists,
  costInsights,
  costCenterId,
  storeId,
  onSave,
  onCloseEdit,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const productsQuery = useProductOptions();

  // Web ProductSelect includeOnlyFuelProducts on fuel price lists.
  const products = useMemo<PriceListProduct[]>(
    () => (productsQuery.data ?? []).filter((product) => !fuelPriceLists || product.is_fuel),
    [productsQuery.data, fuelPriceLists]
  );
  const productOptions = useMemo<PickerOption[]>(
    () =>
      products.map((product) => ({
        value: String(product.id),
        label: productOptionLabel(product),
      })),
    [products]
  );
  const optionOf = (id?: number) =>
    (productsQuery.data ?? []).find((product) => product.id === id) as PriceListProduct | undefined;

  const [defaults] = useState<ItemValues>(() => ({
    product: item ? (optionOf(item.product?.id) ?? item.product) : undefined,
    price: item?.price || 0,
    bottom_cap: item?.bottom_cap || 0,
    measurement_unit_id: item?.measurement_unit_id,
    unit_symbol: item?.unit_symbol || item?.measurement_unit?.symbol,
  }));

  const { control, handleSubmit, setValue, setError, clearErrors, getValues } = useForm<ItemValues>(
    {
      resolver: yupResolver(schema) as never,
      defaultValues: defaults,
    }
  );

  const product = useWatch({ control, name: 'product' });
  const measurementUnitId = useWatch({ control, name: 'measurement_unit_id' });

  // Web productUnits: an edited row lists every unit of its product; picking a product lists
  // the units that product has no price for yet.
  const [pickedUnits, setPickedUnits] = useState<PriceListUnit[] | null>(null);
  const units = pickedUnits ?? (item ? productUnitsOf(optionOf(item.product?.id)) : []);

  const [priceText, setPriceText] = useState(item ? formatCommaSeparatedValue(item.price) : '');
  const [bottomCapText, setBottomCapText] = useState(
    formatCommaSeparatedValue(item?.bottom_cap || 0)
  );

  // ---- Average cost (web retrieveCostInsights) ----
  const costParams =
    costInsights && costCenterId && storeId && product?.id && measurementUnitId
      ? {
          cost_center_id: costCenterId,
          store_id: storeId,
          product_id: product.id,
          measurement_unit_id: measurementUnitId,
        }
      : null;
  const costQuery = useQuery({
    queryKey: priceListKeys.costInsights(authOrganization?.organization.id, costParams),
    queryFn: costParams ? () => priceListsApi.costInsights(costParams) : skipToken,
  });

  // Web getAvailableUnits(): units already priced for this product are left out.
  // WEB-QUIRK: an edited row's own unit counts as priced when its product is picked again.
  const availableUnits = (all: PriceListUnit[], productId: number) => {
    const pricedUnits = items
      .filter((existing) => existing.product?.id === productId)
      .map((existing) => existing.measurement_unit_id);
    return all.filter((unit) => !pricedUnits.includes(unit.id));
  };

  const pickProduct = (id?: string) => {
    const picked = id ? products.find((option) => String(option.id) === id) : undefined;
    if (!picked) {
      setPickedUnits([]);
      setValue('measurement_unit_id', undefined);
      setValue('unit_symbol', undefined);
      setValue('product', null);
      setValue('product_id', undefined);
      return;
    }

    const available = availableUnits(productUnitsOf(picked), picked.id);
    if (available.length < 1) {
      setError('product', { type: 'manual', message: v.noAvailableUnit });
      return;
    }
    clearErrors('product');
    setPickedUnits(available);
    setValue('product', picked, { shouldDirty: true, shouldValidate: true });
    setValue('measurement_unit_id', available[0]?.id);
    setValue('unit_symbol', available[0]?.unit_symbol);
    setValue('product_id', picked.id);
  };

  const changePrice = (text: string) => {
    setPriceText(formatCommaSeparatedValue(text));
    const amount = parseAmount(text) || 0;
    setValue('price', amount, { shouldValidate: true, shouldDirty: true });
    // WEB-QUIRK: typing a price also overwrites the bottom cap with the same amount.
    setValue('bottom_cap', amount, { shouldValidate: true, shouldDirty: true });
    setBottomCapText(formatCommaSeparatedValue(amount));
  };

  const changeBottomCap = (text: string) => {
    setBottomCapText(formatCommaSeparatedValue(text));
    setValue('bottom_cap', text ? parseAmount(text) : 0, {
      shouldValidate: true,
      shouldDirty: true,
    });
  };

  // ---- Save (web updateItems) ----
  const save = (values: ItemValues): PriceListItem => {
    const saved: PriceListItem = {
      product: values.product as PriceListProduct,
      price: values.price,
      bottom_cap: values.bottom_cap,
      measurement_unit_id: values.measurement_unit_id,
      unit_symbol: values.unit_symbol,
      product_id: values.product_id,
    };
    onSave(saved, index);
    return saved;
  };

  useImperativeHandle(ref, () => ({
    commit: () =>
      new Promise<CommittedItem | null>((resolve) => {
        void handleSubmit(
          (values) => resolve({ index, item: save(values) }),
          () => resolve(null)
        )();
      }),
    isDirty: () => {
      const values = getValues();
      return (
        values.product?.id !== defaults.product?.id ||
        values.price !== defaults.price ||
        values.bottom_cap !== defaults.bottom_cap
      );
    },
  }));

  const unitOptions: PickerOption[] = units.map((unit) => ({
    value: String(unit.id),
    label: unit.name ?? unit.unit_symbol ?? unit.symbol ?? String(unit.id),
  }));

  return (
    <View
      style={[
        styles.form,
        {
          borderColor: palette.divider,
          backgroundColor: item ? palette.background : palette.paper,
        },
      ]}
    >
      {!item ? (
        <Text style={[styles.title, { color: palette.textPrimary }]}>{t.itemForm.addItem}</Text>
      ) : null}

      {costInsights ? (
        costQuery.isFetching ? (
          <ProgressBar indeterminate color={palette.primary} style={styles.progress} />
        ) : (
          <Text style={[styles.averageCost, { color: palette.error }]}>
            {`${t.itemForm.averageCost}: ${(costQuery.data ?? 0).toLocaleString('en-US')}`}
          </Text>
        )
      ) : null}

      <Controller
        control={control}
        name="product"
        render={({ field, fieldState }) => (
          <OptionPicker
            label={t.labels.productService}
            options={productOptions}
            knownOptions={
              field.value
                ? [{ value: String(field.value.id), label: productOptionLabel(field.value) }]
                : []
            }
            value={field.value ? [String(field.value.id)] : []}
            clearable
            loading={productsQuery.isPending}
            error={fieldState.error?.message}
            onChange={(values) => pickProduct(values[0])}
          />
        )}
      />

      {units.length > 0 && measurementUnitId ? (
        <OptionPicker
          label={t.labels.unit}
          options={unitOptions}
          value={[String(measurementUnitId)]}
          onChange={(values) => {
            const unit = units.find((option) => String(option.id) === values[0]);
            if (unit) {
              setValue('measurement_unit_id', unit.id, { shouldValidate: true });
              setValue('unit_symbol', unit.unit_symbol, { shouldValidate: true });
            }
          }}
        />
      ) : null}

      <View style={styles.amounts}>
        <Controller
          control={control}
          name="price"
          render={({ fieldState }) => (
            <AmountInput
              label={t.labels.price}
              value={priceText}
              error={fieldState.error?.message}
              onChange={changePrice}
            />
          )}
        />
        {!fuelPriceLists ? (
          <Controller
            control={control}
            name="bottom_cap"
            render={({ fieldState }) => (
              <AmountInput
                label={t.labels.bottomCap}
                value={bottomCapText}
                error={fieldState.error?.message}
                onChange={changeBottomCap}
              />
            )}
          />
        ) : null}
      </View>

      <View style={styles.actions}>
        {item ? (
          <IconButton
            icon="close-box"
            iconColor={palette.success}
            accessibilityLabel={tips.closeEdit}
            onPress={onCloseEdit}
          />
        ) : null}
        <Button
          mode="contained"
          compact
          icon={item ? 'check' : 'plus'}
          onPress={() => void handleSubmit(save)()}
        >
          {item ? t.buttons.done : t.buttons.add}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 4, marginVertical: 6 },
  title: { fontFamily: fonts.semiBold, fontSize: 16, textAlign: 'center', marginBottom: 4 },
  averageCost: { fontFamily: fonts.semiBold, fontSize: 15, textAlign: 'center' },
  progress: { marginVertical: 8 },
  amounts: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6, marginTop: 4 },
  outline: { borderRadius: 10 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 4 },
});
