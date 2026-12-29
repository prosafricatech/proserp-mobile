import { yupResolver } from '@hookform/resolvers/yup';
import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query';
import React, { useImperativeHandle } from 'react';
import { Controller, useForm, useWatch, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, HelperText, IconButton, ProgressBar, Text, TextInput } from 'react-native-paper';
import * as yup from 'yup';
import type { ProductOption } from '../../../../../api/modules/processApproval/requisitions/services';
import { productsApi } from '../../../../../api/modules/procurement/products/services';
import type { ProductStoreBalancesParams } from '../../../../../api/modules/procurement/products/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import { SelectInput } from '../../../../../components/form/SelectField';
import { dictionary, format } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { productUnits } from '../../../../processApproval/requisitions/form/itemMath';
import { productOptionLabel } from '../../../shared/useProcurementOptions';
import ReadOnlyField from '../shared/ReadOnlyField';
import { productBalancesKey } from '../shared/storeOpsQueries';
import { existingLineQuantity, type TransferLine } from './transferLine';

// Port of live-repo inventoryTransfer/form/InventoryTrasferItemForm.jsx: the "Add Item" form
// under the transfer fields, and the editor a row opens.

const t = dictionary.procurement.forms.stores.inventoryTransfer;
const x = dictionary.procurementExtra.storeOps;

// What the transfer form needs from every open item form: web's submitItemForm flag
// ("Add and Submit") and setIsDirty (the "Unsaved Changes" warning).
export type TransferItemFormHandle = {
  // Validates and puts the line on the list; false when the form has errors.
  submit: () => Promise<boolean>;
  // The form holds input that is not on the list yet.
  isDirty: () => boolean;
};

type ItemValues = {
  product_id: string;
  quantity: string;
  measurement_unit_id: number | null;
  unit_symbol: string | null;
  conversion_factor: number | undefined;
};

type Props = {
  // The row being edited; absent for the "Add Item" form.
  item?: TransferLine;
  // The row's position; -1 for the "Add Item" form.
  index: number;
  lines: TransferLine[];
  // Every product option (web useProductsSelect); only Inventory products can be picked.
  products: ProductOption[];
  storeId: number;
  sourceCostCenterId: string | null;
  transferDate?: string | null;
  onSave: (line: TransferLine, index: number) => void;
  onCloseEdit?: () => void;
  ref?: React.Ref<TransferItemFormHandle>;
};

// measurement-unit-helpers.js unitAllowsFractional(), as web calls it: legacy products
// without a primary unit always allow fractions.
function webUnitAllowsFractional(product: ProductOption | undefined, unitId: number | null) {
  if (!product) return true;
  const unit = unitId
    ? [...(product.secondary_units ?? []), product.primary_unit].find((u) => u?.id === unitId)
    : product.primary_unit;
  return unit?.allows_fractional !== false;
}

export default function InventoryTransferItemForm({
  item,
  index,
  lines,
  products,
  storeId,
  sourceCostCenterId,
  transferDate,
  onSave,
  onCloseEdit,
  ref,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const v = t.errors.validation;

  const defaults: ItemValues = {
    product_id: item ? String(item.product_id || item.product.id) : '',
    quantity: item ? String(item.quantity ?? '') : '',
    measurement_unit_id: item?.measurement_unit_id ?? null,
    unit_symbol: item ? (item.unit_symbol ?? item.measurement_unit?.symbol ?? null) : null,
    conversion_factor: item ? item.conversion_factor : 1,
  };

  const { control, handleSubmit, setValue, getValues, reset } = useForm<ItemValues>({
    defaultValues: defaults,
    resolver: (values, context, options) => resolver(values, context, options),
  });
  const productId = useWatch({ control, name: 'product_id' });
  const unitId = useWatch({ control, name: 'measurement_unit_id' });

  const product = products.find((option) => String(option.id) === productId);
  const units = productUnits(product);

  // ---- Balance (web calculateUpdatedBalance) ----
  const balanceParams: ProductStoreBalancesParams | null =
    product && sourceCostCenterId !== null
      ? {
          // WEB-QUIRK: rows are not given the transfer date, so a row editor asks for the
          // balance as at now.
          as_at: transferDate ?? undefined,
          // WEB-QUIRK: a row editor keeps asking for the balance of the row's original product.
          productId: item ? item.product.id : product.id,
          storeIds: [storeId],
          costCenterId: Number(sourceCostCenterId),
          measurement_unit_id: unitId,
        }
      : null;
  const balanceQuery = useQuery({
    queryKey: productBalancesKey(authOrganization?.organization.id, balanceParams),
    queryFn: balanceParams ? () => productsApi.storeBalances(balanceParams) : skipToken,
    staleTime: 0,
    // Web keeps the previous figure until the new one arrives.
    placeholderData: keepPreviousData,
  });

  const stock = balanceParams ? balanceQuery.data?.stock_balances?.[0] : undefined;
  const sending = parseFloat(String(item?.sending_movement?.quantity || 0));
  const existingQuantity = existingLineQuantity({
    items: lines,
    index,
    product,
    pickedUnitId: unitId,
  });
  const availableBalance = Number(stock?.balance ?? 0) - existingQuantity + sending || 0;
  const currentBalance = (stock ? parseFloat(String(stock.current_balance)) : 0) + sending;

  // ---- Validation (rebuilt every render: it reads the balances above) ----
  const quantity = yup
    .number()
    .transform((value) => (Number.isNaN(value) ? undefined : value))
    .nullable()
    .required(v.quantity.required)
    .positive(v.quantity.positive)
    .typeError(v.quantity.number);
  const schema = yup.object({
    product_id: yup.string().required(v.product.required),
    quantity:
      product?.type === 'Inventory'
        ? quantity
            .test(
              'balance-check',
              v.quantity.exceedsBalance,
              (value) => !value || value <= availableBalance
            )
            .test(
              'whole-unit',
              v.quantity.wholeUnit,
              (value) =>
                webUnitAllowsFractional(product, unitId) || !value || Number.isInteger(value)
            )
            .test('current-balance-check', '', (value, context) => {
              const current = parseFloat(String(currentBalance)) || 0;
              const available = parseFloat(String(availableBalance || 0));
              if (current >= available) return true;
              return (
                (value != null && value <= current) ||
                context.createError({
                  message: format(t.messages.negativeBalance, {
                    balance: current.toLocaleString(),
                  }),
                })
              );
            })
        : quantity,
  });
  const resolver = yupResolver(schema) as unknown as Resolver<ItemValues>;

  // ---- Save (web updateItems) ----
  const save = (values: ItemValues) => {
    if (!product) return;
    onSave(
      {
        product,
        quantity: Number(values.quantity),
        measurement_unit_id: values.measurement_unit_id ?? undefined,
        unit_symbol: values.unit_symbol ?? undefined,
        conversion_factor: values.conversion_factor,
      },
      index
    );
    reset(defaults);
    onCloseEdit?.();
  };

  useImperativeHandle(ref, () => ({
    // False when the line has errors; an error thrown while saving rejects instead of hanging.
    submit: async () => {
      let saved = false;
      await handleSubmit((values) => {
        save(values);
        saved = true;
      })();
      return saved;
    },
    isDirty: () => {
      const values = getValues();
      return (
        values.product_id !== defaults.product_id ||
        values.quantity !== defaults.quantity ||
        values.measurement_unit_id !== defaults.measurement_unit_id
      );
    },
  }));

  const productOptions = products
    .filter((option) => option.type === 'Inventory')
    .map((option) => ({ value: String(option.id), label: productOptionLabel(option) }));
  const unitOptions = units.map((unit) => ({
    value: String(unit.id),
    label: unit.unit_symbol ?? unit.symbol ?? String(unit.id),
  }));

  return (
    <View style={[styles.form, { borderColor: palette.divider }]}>
      {!item ? (
        <Text style={[styles.title, { color: palette.textPrimary }]}>{t.titles.addItem}</Text>
      ) : null}

      <Controller
        control={control}
        name="product_id"
        render={({ field, fieldState }) => (
          <SelectInput
            label={x.common.selectProduct}
            options={productOptions}
            value={field.value}
            error={fieldState.error?.message}
            onChange={(option) => {
              const picked = products.find((candidate) => String(candidate.id) === option.value);
              field.onChange(option.value);
              if (!picked) return;
              // WEB-QUIRK: the conversion factor of the previous unit is kept until a unit
              // is picked from the unit list.
              setValue(
                'measurement_unit_id',
                picked.primary_unit ? picked.primary_unit.id : (picked.measurement_unit_id ?? null)
              );
              setValue(
                'unit_symbol',
                picked.primary_unit
                  ? (picked.primary_unit.unit_symbol ?? null)
                  : (picked.measurement_unit?.symbol ?? null)
              );
            }}
          />
        )}
      />

      {balanceQuery.isFetching ? (
        <View style={styles.progress}>
          <Text style={[styles.label, { color: palette.textSecondary }]}>
            {t.labels.availableBalance}
          </Text>
          <ProgressBar indeterminate color={palette.primary} />
        </View>
      ) : (
        <ReadOnlyField
          label={t.labels.availableBalance}
          value={String(availableBalance)}
          suffix={product?.unit_symbol}
        />
      )}

      <Controller
        control={control}
        name="quantity"
        render={({ field, fieldState }) => (
          <View>
            <Text style={[styles.label, { color: palette.textSecondary }]}>
              {t.labels.quantity}
            </Text>
            <TextInput
              mode="outlined"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              keyboardType="decimal-pad"
              error={!!fieldState.error}
              accessibilityLabel={t.labels.quantity}
              outlineStyle={styles.outline}
              outlineColor={palette.divider}
              activeOutlineColor={palette.primary}
              textColor={palette.textPrimary}
              style={{ backgroundColor: palette.paper }}
            />
            <HelperText type="error" visible={!!fieldState.error}>
              {fieldState.error?.message}
            </HelperText>
          </View>
        )}
      />

      {product && unitId && unitOptions.length ? (
        <SelectInput
          label={x.transfers.itemForm.unit}
          options={unitOptions}
          value={String(unitId)}
          onChange={(option) => {
            const unit = units.find((candidate) => String(candidate.id) === option.value);
            if (!unit) return;
            setValue('conversion_factor', unit.conversion_factor);
            setValue('measurement_unit_id', unit.id);
            setValue('unit_symbol', unit.unit_symbol ?? null);
          }}
        />
      ) : null}

      <View style={styles.actions}>
        {item ? (
          <IconButton
            icon="close-box-outline"
            iconColor={palette.success}
            accessibilityLabel={dictionary.tooltips.closeEdit}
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
  form: { gap: 4, paddingVertical: 8 },
  title: { fontFamily: fonts.semiBold, fontSize: 15, textAlign: 'center', marginBottom: 8 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  progress: { paddingVertical: 12 },
  outline: { borderRadius: 10 },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 4,
  },
});
