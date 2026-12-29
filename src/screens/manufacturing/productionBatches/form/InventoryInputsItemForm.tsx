// Port of live-repo production/batches/form/InventoryInputsItemForm.jsx: the form of the
// Inventory inputs tab that adds an input (manual form), and the editor a row opens. An
// Inventory product shows its available balance in the picked store, as at the consumption date,
// for the work center's cost center (productsApi.storeBalances); other products take a rate.
// After "Add" the next line keeps the consumption date and the store, as on web.
//
// WEB-QUIRK: web means to check an Inventory product's store, quantity and rate (the quantity
// required, positive, not above the current balance and not above the available balance unless
// that is 0), but yup 1 hands its `when('product', …)` callbacks an array, never the product. So
// on web the store and the rate are never required, and the quantity, of any product, only has
// to be positive when given. Mobile keeps those rules as they run; the balances are still shown
// and sent with the line, and the server decides (as in LedgerForm and the BOM forms).

import { yupResolver } from '@hookform/resolvers/yup';
import { skipToken, useQuery } from '@tanstack/react-query';
import React, { useImperativeHandle, useState } from 'react';
import { type Resolver, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { HelperText, IconButton, ProgressBar, Text, TextInput } from 'react-native-paper';
import * as yup from 'yup';
import type { BatchInventoryInput, WorkCenter } from '../../../../api/modules/manufacturing/types';
import { productsApi } from '../../../../api/modules/procurement/products/services';
import type { ProductStoreBalancesParams } from '../../../../api/modules/procurement/products/types';
import { useAuth } from '../../../../auth/AuthProvider';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { productUnits } from '../../../processApproval/requisitions/form/itemMath';
import { useProductOptions } from '../../../procurement/shared/useProcurementOptions';
import { mfgKeys } from '../../manufacturingQueries';
import { isUnavailableOffline } from '../../shared/manufacturingReferenceQueries';
import {
  balanceFigures,
  defaultUnitOf,
  findStore,
  lineStoreChoices,
  type LineFormHandle,
  lineUnitId,
  NOT_APPLICABLE,
  productSelectOptions,
  type ProductionDates,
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

type InputLineValues = {
  consumption_date: string | null;
  /** '' for none. */
  store_id: string;
  /** '' for none. */
  product_id: string;
  quantity: number | null;
  rate: number | null;
  remarks: string;
  measurement_unit_id: number | null;
  conversion_factor: number | null;
  unit_symbol: string | null;
};

// Web's rules as they run (see the WEB-QUIRK above).
const inputLineSchema = yup.object({
  consumption_date: yup
    .string()
    .required(v.consumptionDateRequired)
    .typeError(v.consumptionDateRequired),
  product_id: yup.string().required(v.productRequired),
  quantity: yup.number().nullable().typeError(v.quantityNumber).positive(v.quantityPositiveNumber),
  rate: yup.number().nullable().typeError(v.rateNumber),
});

const inputLineResolver = yupResolver(inputLineSchema) as unknown as Resolver<InputLineValues>;

const EMPTY_VALUES: InputLineValues = {
  consumption_date: null,
  store_id: '',
  product_id: '',
  quantity: null,
  rate: null,
  remarks: '',
  measurement_unit_id: null,
  conversion_factor: 1,
  unit_symbol: null,
};

// Web defaultValues: a row's own values, or an empty line.
function initialValues(item?: BatchInventoryInput): InputLineValues {
  if (!item) return EMPTY_VALUES;
  return {
    consumption_date: item.consumption_date ?? null,
    store_id: String(item.store_id ?? item.store?.id ?? ''),
    product_id: String(item.product_id || item.product.id),
    quantity: item.quantity ?? null,
    rate: item.rate ?? null,
    remarks: item.remarks ?? '',
    measurement_unit_id: lineUnitId(item),
    conversion_factor: item.conversion_factor ?? null,
    unit_symbol: item.measurement_unit?.symbol || item.unit_symbol || null,
  };
}

const sameValues = (a: InputLineValues, b: InputLineValues) =>
  (a.consumption_date ?? null) === (b.consumption_date ?? null) &&
  a.store_id === b.store_id &&
  a.product_id === b.product_id &&
  (a.quantity ?? null) === (b.quantity ?? null) &&
  (a.rate ?? null) === (b.rate ?? null) &&
  (a.remarks ?? '') === (b.remarks ?? '') &&
  (a.measurement_unit_id ?? null) === (b.measurement_unit_id ?? null);

type Props = {
  /** The row being edited; absent for the "Add" form. */
  item?: BatchInventoryInput;
  /** The row's position; -1 for the "Add" form. */
  index: number;
  workCenter: WorkCenter;
  productionDates: ProductionDates;
  /** The unsaved inputs, as last rendered (the balance shown). */
  lines: BatchInventoryInput[];
  /** The unsaved inputs as they are now (the balance checked on "Add"). */
  getLines: () => BatchInventoryInput[];
  onSave: (line: BatchInventoryInput, index: number) => void;
  onCloseEdit?: () => void;
  ref?: React.Ref<LineFormHandle>;
};

export default function InventoryInputsItemForm({
  item,
  index,
  workCenter,
  productionDates,
  lines,
  getLines,
  onSave,
  onCloseEdit,
  ref,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const productsQuery = useProductOptions();
  const products = productsQuery.data;
  const storeChoices = lineStoreChoices(workCenterStoreChoices(workCenter), item?.store);
  const costCenterId = workCenter.cost_center.id;

  // ---------- Form ----------
  const [defaults, setDefaults] = useState<InputLineValues>(() => initialValues(item));
  const {
    control,
    handleSubmit,
    setValue,
    getValues,
    reset,
    clearErrors,
    trigger,
    setError,
    formState,
  } = useForm<InputLineValues>({ defaultValues: defaults, resolver: inputLineResolver });
  const errors = formState.errors;
  const [consumptionDate, storeValue, productValue, quantity, rate, remarks, unitId] = useWatch({
    control,
    name: [
      'consumption_date',
      'store_id',
      'product_id',
      'quantity',
      'rate',
      'remarks',
      'measurement_unit_id',
    ],
  });

  // Web keeps the picked product option; a row whose product is not (yet) an option keeps its own.
  const findProduct = (productId: string) =>
    products?.find((option) => String(option.id) === productId) ??
    (item && String(item.product_id || item.product.id) === productId ? item.product : undefined);
  const product = findProduct(productValue);
  const isInventory = product?.type === 'Inventory';
  const units = productUnits(product);
  const storeId = Number(storeValue) || null;

  // ---------- Balance (web retrieveBalances) ----------
  const balanceParams: ProductStoreBalancesParams | null =
    product && isInventory && storeId
      ? {
          as_at: consumptionDate ?? undefined,
          productId: product.id,
          storeIds: [storeId],
          costCenterId,
          measurement_unit_id: unitId,
        }
      : null;
  const balanceQuery = useQuery({
    queryKey: mfgKeys.productionBatches.storeBalances(organizationId, balanceParams ?? undefined),
    queryFn: balanceParams ? () => productsApi.storeBalances(balanceParams) : skipToken,
    // Web asks the server on every change.
    staleTime: 0,
  });

  // The balances for some values and lines: those shown, and those sent with the line.
  const figuresFor = (values: InputLineValues, currentLines: BatchInventoryInput[]) =>
    balanceFigures({
      balances: balanceQuery.data,
      costCenterId,
      lines: currentLines,
      index,
      item,
      product: findProduct(values.product_id),
      storeId: Number(values.store_id) || null,
      unitId: values.measurement_unit_id,
    });
  const shownFigures = balanceFigures({
    balances: balanceQuery.data,
    costCenterId,
    lines,
    index,
    item,
    product,
    storeId,
    unitId,
  });

  // ---------- Save (web updateItems) ----------
  // Returns whether the line was saved, for "Add and Submit".
  const save = (values: InputLineValues): boolean => {
    const picked = findProduct(values.product_id);
    if (!picked) {
      // Shown, not dropped: a press that cannot save says why.
      setError('product_id', { message: v.productRequired });
      return false;
    }
    const store = findStore(storeChoices, values.store_id);
    const figures = figuresFor(values, getLines());
    // WEB-QUIRK: the line is rebuilt from the form values, so an edited row keeps no other field
    // it had (web sends only what its form holds).
    onSave(
      {
        product: picked,
        product_id: picked.id,
        consumption_date: values.consumption_date ?? '',
        store,
        store_id: store?.id ?? null,
        quantity: values.quantity,
        rate: values.rate,
        remarks: values.remarks,
        measurement_unit_id: values.measurement_unit_id,
        conversion_factor: values.conversion_factor ?? undefined,
        unit_symbol: values.unit_symbol,
        available_balance: figures.available,
        unit_cost: figures.unitCost,
        current_balance: figures.current,
      },
      index
    );
    if (item) {
      onCloseEdit?.();
      return true;
    }
    // Web: the next line keeps the consumption date and the store.
    const next: InputLineValues = {
      ...EMPTY_VALUES,
      consumption_date: values.consumption_date,
      store_id: values.store_id,
    };
    reset(next);
    setDefaults(next);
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

  // Web setValue(…, { shouldValidate: true, shouldDirty: true }) on every field but the remarks.
  const change = { shouldDirty: true, shouldValidate: true } as const;

  // ---------- Render ----------
  const unitSymbol = units.find((unit) => unit.id === unitId)?.unit_symbol ?? null;
  const availableText =
    shownFigures.available === NOT_APPLICABLE
      ? t.mobile.notApplicable
      : String(shownFigures.available);

  return (
    <View style={[styles.form, { borderColor: palette.divider }]}>
      <DateTimeInput
        label={t.labels.consumptionDate}
        value={consumptionDate}
        minDate={productionDates.start_date}
        maxDate={productionDates.end_date}
        error={errors.consumption_date?.message}
        onChange={(next) => setValue('consumption_date', next, change)}
      />

      <PickerField
        label={t.labels.store}
        options={storeSelectOptions(storeChoices)}
        value={storeValue}
        error={errors.store_id?.message}
        clearable
        onChange={(option) => setValue('store_id', option?.value ?? '', change)}
      />

      <PickerField
        label={t.labels.product}
        options={productSelectOptions(products ?? [])}
        value={product ? productValue : ''}
        error={errors.product_id?.message}
        clearable
        loading={productsQuery.isLoading}
        onChange={(option) => {
          const picked = option ? findProduct(option.value) : undefined;
          clearErrors('rate');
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
          // Web validates the store again: whether it is required depends on the product.
          void trigger('store_id');
        }}
      />

      {isInventory ? (
        <View>
          <Text style={[styles.label, { color: palette.textSecondary }]}>
            {t.labels.availableBalance}
          </Text>
          {balanceQuery.isFetching ? (
            <ProgressBar indeterminate color={palette.primary} style={styles.progress} />
          ) : (
            <View style={styles.balanceRow}>
              <TextInput
                mode="outlined"
                dense
                value={availableText}
                editable={false}
                accessibilityLabel={t.labels.availableBalance}
                right={unitSymbol ? <TextInput.Affix text={unitSymbol} /> : undefined}
                outlineStyle={styles.outline}
                outlineColor={palette.divider}
                textColor={palette.textPrimary}
                style={[styles.grow, { backgroundColor: palette.background }]}
              />
              {balanceQuery.isError ? (
                <IconButton
                  icon="refresh"
                  accessibilityLabel={dictionary.shell.retry}
                  style={styles.icon}
                  onPress={() => void balanceQuery.refetch()}
                />
              ) : null}
            </View>
          )}
          {balanceQuery.isError && !balanceQuery.isFetching ? (
            <HelperText type="error" visible>
              {t.mobile.balanceFailed}
            </HelperText>
          ) : null}
          {/* Online only: offline, the balance waits for the network. */}
          {isUnavailableOffline(balanceQuery) ? (
            <HelperText type="info" visible>
              {dictionary.offline.notAvailableOffline}
            </HelperText>
          ) : null}
        </View>
      ) : null}

      <QuantityUnitField
        label={t.labels.quantity}
        value={quantity}
        error={errors.quantity?.message}
        units={product ? units : []}
        unitId={unitId}
        onChange={(next) => setValue('quantity', next, change)}
        onUnitChange={(unit) => {
          setValue('conversion_factor', unit.conversion_factor ?? null);
          setValue('unit_symbol', unit.unit_symbol ?? null);
          setValue('measurement_unit_id', unit.id, change);
        }}
      />

      {product && !isInventory ? (
        <NumberField
          label={t.labels.rate}
          value={rate}
          error={errors.rate?.message}
          onChange={(next) => setValue('rate', next, change)}
        />
      ) : null}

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
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  progress: { marginVertical: 12 },
  balanceRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  grow: { flex: 1 },
  outline: { borderRadius: 10 },
  icon: { margin: 0, width: 44, height: 44 },
});
