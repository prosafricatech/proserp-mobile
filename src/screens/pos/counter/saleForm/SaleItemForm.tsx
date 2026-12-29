import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useImperativeHandle, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, HelperText, IconButton, ProgressBar, Text, TextInput } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage } from '../../../../api/client';
import type { UserOutlet } from '../../../../api/modules/pos/counter/types';
import { posSalesApi, type SaleLastPriceParams } from '../../../../api/modules/pos/sales/services';
import type { UnitOption } from '../../../../api/modules/processApproval/requisitions/services';
import { productsApi } from '../../../../api/modules/procurement/products/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { SelectInput, type SelectOption } from '../../../../components/form/SelectField';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import {
  productUnits,
  toNumber,
  unitAllowsFractional,
} from '../../../processApproval/requisitions/form/itemMath';
import { useProductOptions } from '../../../procurement/shared/useProcurementOptions';
import NumberField from './NumberField';
import QuickAdd from './QuickAdd';
import {
  chargesVat,
  outletStoresOf,
  productLabel,
  saleFormKeys,
  saleStoreOptions,
  type LastPriceContext,
  type SaleLine,
  type SaleProduct,
  type SaleStoreBalances,
} from './saleFormTypes';

const t = dictionary.pos.forms.counter.saleItem;
const tips = dictionary.tooltips;
const extra = dictionary.posExtra.saleForm;

const NO_PRODUCTS: SaleProduct[] = [];
// Web ProductSelect allowedTypes.
const SALEABLE_TYPES = ['Inventory', 'Non-Inventory', 'Service'];

// Lets SaleDialogForm submit an open item form from its "Add and Submit" button (web's
// submitItemForm flag). submit returns the line, or null after showing the form's errors;
// isDirty tells whether the form holds input that is not on the list (web dirtyFields).
export type SaleItemFormHandle = { submit: () => SaleLine | null; isDirty: () => boolean };

type ItemField = 'product' | 'store_id' | 'quantity' | 'rate';
type ItemErrors = Partial<Record<ItemField, string>>;
type DirtyField = ItemField | 'description';

// The values web's yup schema sees (react-hook-form values of SaleItemForm).
type ItemValues = {
  product: SaleProduct | null | undefined;
  store_id: number | null | false | undefined;
  // '' until the quantity is first typed, like web's default value.
  quantity: number | string;
  rate: number | null;
  available_balance: number | 'N/A';
  current_balance: number;
  measurement_unit_id: number | null | undefined;
};

type Props = {
  // Passed down from SaleDialogForm: useCounter() is not reachable inside the dialog's Portal.
  outlet: UserOutlet | null;
  // The line being edited (SaleItemRow); the add form has none.
  item?: SaleLine | null;
  index?: number;
  items: SaleLine[];
  vatPercentage: number | false;
  salesDate: string | null;
  checkedForInstantSale: boolean;
  checkedForSuggestPrice: boolean;
  lastPriceContext: LastPriceContext;
  onSubmit: (line: SaleLine) => void;
  onQuickAdd?: (line: SaleLine) => void;
  onCloseEdit?: () => void;
  ref?: React.Ref<SaleItemFormHandle>;
};

// Web: the item schema, lazy on the product type. Stock rules apply only to an instant sale
// of an inventory product.
function itemSchema(requiresInventoryValidation: boolean) {
  const v = t.validation;
  // live-repo measurement-unit-helpers.js wholeUnitQuantityTest.
  const wholeUnitQuantityTest = {
    name: 'whole-unit',
    message: extra.validation.wholeUnit,
    test(this: yup.TestContext, value: number | undefined) {
      const parent = this.parent as ItemValues;
      return (
        unitAllowsFractional(parent.product, parent.measurement_unit_id) ||
        !value ||
        Number.isInteger(value)
      );
    },
  };

  const inventoryQuantity = yup
    .number()
    .required(v.quantityRequired)
    .positive(v.quantityPositive)
    .typeError(v.quantityRequired)
    .test(wholeUnitQuantityTest)
    .test('balance-check', v.quantityExceedsBalance, function (value) {
      const availableBalance = (this.parent as ItemValues).available_balance;
      return availableBalance === 'N/A' || !value || value <= availableBalance;
    })
    .test('negative-balance-check', function (value) {
      const parent = this.parent as ItemValues;
      const currentBalance = parseFloat(String(parent.current_balance)) || 0;
      const availableBalance = parent.available_balance;
      if (
        availableBalance === 'N/A' ||
        currentBalance >= parseFloat(String(availableBalance || 0))
      ) {
        return true;
      }
      return (
        (value !== undefined && value <= currentBalance) ||
        this.createError({
          message: format(v.negativeBalance, { balance: currentBalance.toLocaleString() }),
        })
      );
    });

  const nonInventoryQuantity = yup
    .number()
    .positive(v.quantityPositive)
    .typeError(v.quantityRequired)
    .test(wholeUnitQuantityTest);

  return yup.object({
    product: yup.object().required(v.productRequired).typeError(v.productRequired),
    rate: yup
      .number()
      .required(v.priceRequired)
      .positive(v.pricePositive)
      .typeError(v.priceRequired),
    quantity: requiresInventoryValidation ? inventoryQuantity : nonInventoryQuantity,
    store_id: requiresInventoryValidation
      ? yup.number().required(v.storeRequired).typeError(v.storeRequired)
      : yup.mixed().notRequired().nullable(),
  });
}

// react-hook-form keeps the first yup error of each field.
function validateItem(values: ItemValues, checkedForInstantSale: boolean): ItemErrors {
  const requiresInventoryValidation = checkedForInstantSale && values.product?.type === 'Inventory';
  try {
    itemSchema(requiresInventoryValidation).validateSync(values, { abortEarly: false });
    return {};
  } catch (error) {
    if (!(error instanceof yup.ValidationError)) throw error;
    const errors: ItemErrors = {};
    const list = error.inner.length > 0 ? error.inner : [error];
    list.forEach((entry) => {
      const path = entry.path as ItemField | undefined;
      if (path && !errors[path]) errors[path] = entry.message;
    });
    return errors;
  }
}

// Web priceFilling: the outlet cost center's stock balance less what the cart already holds
// of this product in this store (in the picked unit), and the balance the sale date ends at.
function deriveBalances({
  product,
  balances,
  items,
  index,
  item,
  storeId,
  unitId,
  costCenterId,
}: {
  product: SaleProduct | null | undefined;
  balances: SaleStoreBalances | undefined;
  items: SaleLine[];
  index: number;
  item: SaleLine | null;
  storeId: ItemValues['store_id'];
  unitId: number | null | undefined;
  costCenterId: number | string | undefined;
}): { available: number | 'N/A'; current: number } {
  if (product?.type !== 'Inventory') return { available: 'N/A', current: 0 };

  const row = balances?.stock_balances?.find((entry) => entry.cost_center_id === costCenterId);
  const balance = row?.balance;
  const currentBalance = row?.current_balance;
  const pickedUnitFactor =
    productUnits(product).find((unit) => unit.id === unitId)?.conversion_factor || 1;

  const existingQuantity = items
    .filter(
      (existing, itemIndex) =>
        existing.store_id === storeId &&
        existing.product?.id === product.id &&
        itemIndex !== index &&
        !item?.id
    )
    .reduce(
      (total, existing) =>
        total + Number(existing.quantity) / (Number(existing.conversion_factor) / pickedUnitFactor),
      0
    );

  if (!balance) return { available: 0, current: 0 };
  return {
    available: parseFloat((Number(balance) - existingQuantity).toFixed(6)),
    current:
      parseFloat(String(currentBalance)) +
        parseFloat(String(item ? item.quantity : existingQuantity)) || 0,
  };
}

// react-hook-form's dirty check: objects by id, everything else strictly.
const sameValue = (value: unknown, defaultValue: unknown) => {
  if (value && defaultValue && typeof value === 'object' && typeof defaultValue === 'object') {
    return (value as { id?: unknown }).id === (defaultValue as { id?: unknown }).id;
  }
  return value === defaultValue;
};

const priceValue = (price: unknown) =>
  price === null || price === undefined || price === '' ? null : toNumber(price);

// Port of live-repo pos/counter/saleForm/SaleItemForm.jsx: product, store and available
// balance (instant sales of inventory products), quantity with its unit, price, VAT-inclusive
// price, amount and description. The add form also hosts the SKU QuickAdd.
export default function SaleItemForm({
  outlet,
  item = null,
  index = -1,
  items,
  vatPercentage,
  salesDate,
  checkedForInstantSale,
  checkedForSuggestPrice,
  lastPriceContext,
  onSubmit,
  onQuickAdd,
  onCloseEdit,
  ref,
}: Props) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const { data: productData } = useProductOptions();
  const productOptions = (productData as SaleProduct[] | undefined) ?? NO_PRODUCTS;
  const allowedToChangePrice = checkOrganizationPermission([
    PERMISSIONS.PRICE_LISTS_CREATE,
    PERMISSIONS.PRICE_LISTS_EDIT,
  ]);
  const vatFactor = Number(vatPercentage) * 0.01;
  const outletStores = outletStoresOf(outlet);
  const costCenterId = outlet?.cost_center?.id;

  // ---------- form values (web react-hook-form defaultValues) ----------
  // Web finds the line's product among the product options by product_id. QuickAdd lines
  // carry no product_id, so — WEB-QUIRK — they open without a product value and must be
  // picked again (the picker still shows the line's product).
  const itemProduct = item ? productOptions.find((option) => option.id === item.product_id) : null;
  const [defaults] = useState(() => ({
    product: itemProduct,
    store_id: item ? item.store_id : outletStores.length > 0 ? outletStores[0].id : false,
    description: item ? item.description : null,
    quantity: item ? item.quantity : '',
    rate: item ? item.rate : null,
  }));

  const [pickedProduct, setPickedProduct] = useState<SaleProduct | null | undefined>(undefined);
  const product = pickedProduct !== undefined ? pickedProduct : itemProduct;
  // Web clears the store as soon as the product is not an inventory product.
  const [storeId, setStoreId] = useState<ItemValues['store_id']>(() =>
    itemProduct && itemProduct.type !== 'Inventory' ? null : defaults.store_id
  );
  const [unitId, setUnitId] = useState<number | null | undefined>(
    item ? item.measurement_unit_id : null
  );
  const [unitSymbol, setUnitSymbol] = useState<string | null | undefined>(
    item ? (item.measurement_unit?.symbol ? item.measurement_unit.symbol : item.unit_symbol) : null
  );
  const [description, setDescription] = useState<string | null | undefined>(defaults.description);
  // null = never typed (web's '' default).
  const [quantity, setQuantity] = useState<number | string | null>(item ? item.quantity : null);
  // Web's first priceFilling run zeroes a new line's price unless recent prices are suggested.
  const [rate, setRate] = useState<number | null>(() =>
    item ? item.rate : checkedForSuggestPrice ? null : 0
  );
  const [canChangePrice, setCanChangePrice] = useState(
    () => !(item ? item.rate : 0) || allowedToChangePrice
  );
  // Web isVatfieldChange/priceInclusiveVAT and isAmountFieldChange/amountValue.
  const [vatPriceTyped, setVatPriceTyped] = useState<number | null>(null);
  const [amountTyped, setAmountTyped] = useState<number | null>(null);
  const [errors, setErrors] = useState<ItemErrors>({});
  const [dirtyFields, setDirtyFields] = useState<Partial<Record<DirtyField, boolean>>>({});
  const [lastPriceLoading, setLastPriceLoading] = useState(false);
  const lastPriceRequest = useRef(0);

  const isInventory = product?.type === 'Inventory';
  const units = useMemo(() => productUnits(product), [product]);

  // ---------- store balances (web retrieveBalances) ----------
  const balanceParams =
    product && isInventory
      ? {
          as_at: salesDate,
          productId: product.id,
          // WEB-QUIRK: without a store web asks for every outlet store, but its BFF forwards
          // only the last storeIds value to the backend.
          storeIds: storeId ? [storeId] : outletStores.slice(-1).map((store) => store.id),
          costCenterId,
          sales_outlet_id: outlet?.id,
          measurement_unit_id: unitId,
        }
      : null;
  const balancesQuery = useQuery({
    queryKey: saleFormKeys.storeBalances(organizationId, balanceParams),
    queryFn: async () => (await productsApi.storeBalances(balanceParams!)) as SaleStoreBalances,
    enabled: !!balanceParams,
    // Web fetches the balances afresh for every pick.
    staleTime: 0,
    gcTime: 0,
  });
  const balances = balancesQuery.isFetching ? undefined : balancesQuery.data;
  const isRetrieving = balancesQuery.isFetching || lastPriceLoading;

  const balanceArgs = { product, items, index, item, storeId, unitId, costCenterId };
  const derived = deriveBalances({ ...balanceArgs, balances });

  const currentValues = (): ItemValues => ({
    product,
    store_id: storeId,
    quantity: quantity === null ? '' : quantity,
    rate,
    available_balance: derived.available,
    current_balance: derived.current,
    measurement_unit_id: unitId,
  });

  // Web's shouldValidate: re-check only the given fields against the whole schema.
  const errorsWith = (
    previous: ItemErrors,
    fields: ItemField[],
    values: ItemValues,
    cleared: ItemField[] = []
  ) => {
    const result = validateItem(values, checkedForInstantSale);
    const next = { ...previous };
    cleared.forEach((field) => delete next[field]);
    fields.forEach((field) => {
      if (result[field]) next[field] = result[field];
      else delete next[field];
    });
    return next;
  };

  // Web clearErrors.
  const withoutErrors = (previous: ItemErrors, cleared: ItemField[]) => {
    const next = { ...previous };
    cleared.forEach((field) => delete next[field]);
    return next;
  };

  const markDirty = (field: DirtyField, value: unknown) =>
    setDirtyFields((previous) => ({ ...previous, [field]: !sameValue(value, defaults[field]) }));

  const isFormDirty = Object.values(dirtyFields).some(Boolean);

  // ---------- reactions to the dialog (web effects) ----------
  // Balances landed: web priceFilling. A new line restarts at 0, the outlet's selling price
  // applies unless recent prices are suggested — WEB-QUIRK: also on a line being edited — and
  // a typed quantity is checked against the new balance.
  const [appliedBalances, setAppliedBalances] = useState<SaleStoreBalances | undefined>();
  if (balances && balances !== appliedBalances) {
    setAppliedBalances(balances);
    let nextRate = !item && !checkedForSuggestPrice ? 0 : rate;
    const sellingPrice = balances.selling_price;
    const fields: ItemField[] = [];
    if (sellingPrice && !checkedForSuggestPrice) {
      nextRate = priceValue(sellingPrice.price);
      fields.push('rate');
      markDirty('rate', nextRate);
      setVatPriceTyped(null);
      setAmountTyped(null);
    }
    const arrived = deriveBalances({ ...balanceArgs, balances });
    if (arrived.available && Number(quantity) > 0) fields.push('quantity');
    const values: ItemValues = {
      ...currentValues(),
      rate: nextRate,
      available_balance: arrived.available,
      current_balance: arrived.current,
    };
    setErrors((previous) => errorsWith(previous, fields, values, ['rate']));
    setRate(nextRate);
    setCanChangePrice(!nextRate || allowedToChangePrice);
  }

  // Sales date changed: web re-reads the balances (the query key carries the date); a new
  // non-inventory line of an instant sale goes back to price 0.
  const [seenSalesDate, setSeenSalesDate] = useState(salesDate);
  if (salesDate !== seenSalesDate) {
    setSeenSalesDate(salesDate);
    if (product) {
      const cleared: ItemField[] = ['quantity'];
      if (product.type !== 'Inventory') {
        const nextRate = !item && !checkedForSuggestPrice && checkedForInstantSale ? 0 : rate;
        setRate(nextRate);
        setCanChangePrice(!nextRate || allowedToChangePrice);
        cleared.push('rate');
      }
      setErrors((previous) => withoutErrors(previous, cleared));
    }
  }

  // Suggest Recent Price switched: turning it off empties a new line's price when a client
  // buys instantly.
  const [seenSuggest, setSeenSuggest] = useState(checkedForSuggestPrice);
  if (checkedForSuggestPrice !== seenSuggest) {
    setSeenSuggest(checkedForSuggestPrice);
    if (
      !checkedForSuggestPrice &&
      checkedForInstantSale &&
      !!lastPriceContext.stakeholder_id &&
      !item
    ) {
      setRate(null);
    } else {
      setErrors((previous) => withoutErrors(previous, ['rate']));
    }
  }

  // ---------- recent price (web retrieveLastPrice) ----------
  const retrieveLastPrice = async (
    picked: SaleProduct | null | undefined,
    measurementUnitId: number | null | undefined
  ) => {
    if (!checkedForSuggestPrice || !picked || !lastPriceContext.stakeholder_id) return;
    const request = ++lastPriceRequest.current;
    setLastPriceLoading(true);
    try {
      const params: SaleLastPriceParams = {
        stakeholder_id: lastPriceContext.stakeholder_id,
        product_id: picked.id,
        as_at: lastPriceContext.date,
        currency_id: lastPriceContext.currency_id,
        measurement_unit_id: measurementUnitId,
      };
      const lastPrice = await queryClient.fetchQuery({
        queryKey: saleFormKeys.lastPrice(organizationId, params),
        queryFn: () => posSalesApi.lastPrice(params),
        staleTime: 0,
      });
      // A newer pick already asked again.
      if (request !== lastPriceRequest.current) return;
      const nextRate = priceValue(lastPrice);
      setRate(nextRate);
      markDirty('rate', nextRate);
      setErrors((previous) =>
        errorsWith(previous, ['rate'], { ...currentValues(), product: picked, rate: nextRate })
      );
      setCanChangePrice(!nextRate || allowedToChangePrice);
      setVatPriceTyped(null);
      setAmountTyped(null);
    } catch {
      // Web's spinner never ends on a failed lookup; here the price simply stays.
    } finally {
      if (request === lastPriceRequest.current) setLastPriceLoading(false);
    }
  };

  // ---------- field handlers ----------
  // Web's priceFilling also runs whenever the product, store or unit changes: a new line
  // restarts at price 0 unless recent prices are suggested.
  const restartedRate = !item && !checkedForSuggestPrice ? 0 : rate;

  const selectProduct = (picked: SaleProduct) => {
    const primaryUnit = picked.primary_unit;
    setPickedProduct(picked);
    setUnitId(primaryUnit?.id);
    setUnitSymbol(primaryUnit?.unit_symbol);
    if (picked.type !== 'Inventory') setStoreId(null);
    setRate(restartedRate);
    setCanChangePrice(!restartedRate || allowedToChangePrice);
    setVatPriceTyped(null);
    setAmountTyped(null);
    markDirty('product', picked);
    setErrors((previous) =>
      errorsWith(previous, ['product'], { ...currentValues(), product: picked }, [
        'quantity',
        'rate',
      ])
    );
    void retrieveLastPrice(picked, primaryUnit?.id);
  };

  const selectStore = (nextStoreId: number) => {
    setStoreId(nextStoreId);
    setRate(restartedRate);
    setCanChangePrice(!restartedRate || allowedToChangePrice);
    markDirty('store_id', nextStoreId);
    setErrors((previous) =>
      errorsWith(previous, ['store_id'], { ...currentValues(), store_id: nextStoreId }, ['rate'])
    );
  };

  const selectUnit = (unit: UnitOption) => {
    setUnitId(unit.id);
    setUnitSymbol(unit.unit_symbol);
    setRate(restartedRate);
    setCanChangePrice(!restartedRate || allowedToChangePrice);
    setVatPriceTyped(null);
    setErrors((previous) => withoutErrors(previous, ['rate']));
    void retrieveLastPrice(product, unit.id);
  };

  const changeQuantity = (value: number | null) => {
    const next = value ?? 0;
    setAmountTyped(null);
    setQuantity(next);
    markDirty('quantity', next);
    setErrors((previous) =>
      errorsWith(previous, ['quantity'], { ...currentValues(), quantity: next })
    );
  };

  const changeRate = (next: number) => {
    setRate(next);
    markDirty('rate', next);
    setErrors((previous) => errorsWith(previous, ['rate'], { ...currentValues(), rate: next }));
  };

  const changePrice = (value: number | null) => {
    setVatPriceTyped(null);
    setAmountTyped(null);
    changeRate(value ?? 0);
  };

  const changeVatInclusivePrice = (value: number | null) => {
    setVatPriceTyped(value);
    setAmountTyped(null);
    changeRate(value ? value / (1 + (chargesVat(product) ? vatFactor : 0)) : 0);
  };

  // Web: the amount sets the quantity; whole-unit products round it.
  const changeAmount = (value: number | null) => {
    const newAmount = value ?? 0;
    setAmountTyped(newAmount);
    const effectiveRate =
      (parseFloat(String(rate)) || 0) * (1 + (chargesVat(product) ? vatFactor : 0));
    const rawQuantity = effectiveRate > 0 ? newAmount / effectiveRate : 0;
    const nextQuantity = unitAllowsFractional(product, unitId)
      ? rawQuantity
      : Math.round(rawQuantity);
    const rounded = Math.round(nextQuantity * 100000000) / 100000000;
    setQuantity(rounded);
    markDirty('quantity', rounded);
    setErrors((previous) =>
      errorsWith(previous, ['quantity'], { ...currentValues(), quantity: rounded })
    );
  };

  // ---------- submit ----------
  const submit = (): SaleLine | null => {
    const nextErrors = validateItem(currentValues(), checkedForInstantSale);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !product) return null;
    // WEB-QUIRK: the line is the form's values only — an edited saved line loses its id and
    // keeps its original conversion_factor even when another unit is picked.
    return {
      product,
      available_balance: derived.available,
      store_id: storeId,
      description,
      quantity: Number(quantity),
      rate: Number(rate),
      conversion_factor: item ? item.conversion_factor : 1,
      measurement_unit_id: unitId,
      unit_symbol: unitSymbol,
      product_id: product.id,
      current_balance: derived.current,
    };
  };

  useImperativeHandle(ref, () => ({ submit, isDirty: () => isFormDirty }));

  // ---------- options ----------
  // Web ProductSelect: no fuel products, the outlet's product categories (when it has any),
  // and saleable product types only.
  const allowedCategoryIds = outlet?.product_category_ids;
  const eligibleProducts = useMemo(
    () =>
      productOptions.filter(
        (option) =>
          !option.is_fuel &&
          (!allowedCategoryIds ||
            allowedCategoryIds.length === 0 ||
            allowedCategoryIds.includes(option.product_category_id as number)) &&
          SALEABLE_TYPES.includes(option.type ?? '')
      ),
    [productOptions, allowedCategoryIds]
  );
  // The picker shows the line's own product until another one is picked.
  const displayProduct = (product ?? (item ? item.product : null)) as SaleProduct | null;
  const productSelectOptions: SelectOption[] = useMemo(() => {
    const options = eligibleProducts.map((option) => ({
      value: String(option.id),
      label: productLabel(option),
    }));
    if (
      displayProduct?.id !== undefined &&
      !options.some((option) => option.value === String(displayProduct.id))
    ) {
      options.push({ value: String(displayProduct.id), label: productLabel(displayProduct) });
    }
    return options;
  }, [eligibleProducts, displayProduct]);

  const storeOptions = useMemo(
    () => saleStoreOptions(outletStores, authOrganization?.stores),
    [outletStores, authOrganization?.stores]
  );
  const unitOptions: SelectOption[] = units.map((unit) => ({
    value: String(unit.id),
    label: unit.unit_symbol ?? unit.symbol ?? '',
  }));
  const pickedUnitSymbol = units.find((unit) => unit.id === unitId)?.unit_symbol;

  // ---------- displayed numbers ----------
  const vatMultiplier = 1 + (chargesVat(product) ? vatFactor : 0);
  const amount = (parseFloat(String(quantity)) || 0) * parseFloat(String(rate)) * vatMultiplier;
  // WEB-QUIRK: the VAT-inclusive price shown leaves out VAT for any truthy vat_exempted, while
  // the price typed into it only does for vat_exempted === 1.
  const vatInclusivePrice =
    vatPriceTyped !== null
      ? vatPriceTyped
      : (rate ?? 0) * (1 + (!product?.vat_exempted ? vatFactor : 0));

  const showStock = checkedForInstantSale && isInventory;

  return (
    <View style={styles.container}>
      {!item ? (
        <Text variant="titleMedium" style={[styles.title, { color: palette.textPrimary }]}>
          {t.addItem}
        </Text>
      ) : null}

      {/* Web shows the SKU quick add only on large screens; phones get it here. */}
      {!item && onQuickAdd ? (
        <QuickAdd
          outlet={outlet}
          items={items}
          productOptions={productOptions}
          onAdd={onQuickAdd}
        />
      ) : null}

      <View>
        <SelectInput
          label={extra.labels.product}
          options={productSelectOptions}
          value={displayProduct?.id !== undefined ? String(displayProduct.id) : ''}
          error={errors.product}
          onChange={(option) => {
            const picked =
              eligibleProducts.find((candidate) => String(candidate.id) === option.value) ??
              (displayProduct && String(displayProduct.id) === option.value
                ? displayProduct
                : undefined);
            if (picked) selectProduct(picked);
          }}
        />
      </View>

      {showStock ? (
        <>
          <View>
            <SelectInput
              label={extra.labels.store}
              options={storeOptions}
              value={storeId ? String(storeId) : ''}
              error={errors.store_id}
              onChange={(option) => selectStore(Number(option.value))}
            />
          </View>
          {isRetrieving ? (
            <ProgressBar indeterminate style={styles.progress} />
          ) : (
            <View>
              <TextInput
                mode="outlined"
                dense
                label={t.labels.availableBalance}
                value={String(derived.available)}
                editable={false}
                style={{ backgroundColor: palette.background }}
                right={pickedUnitSymbol ? <TextInput.Affix text={pickedUnitSymbol} /> : undefined}
              />
              {balancesQuery.isError ? (
                <HelperText type="error" visible>
                  {getErrorMessage(balancesQuery.error)}
                </HelperText>
              ) : null}
            </View>
          )}
        </>
      ) : null}

      <View style={styles.row}>
        <View style={styles.wide}>
          <NumberField
            label={t.labels.quantity}
            value={quantity === null ? null : toNumber(quantity)}
            decimals={8}
            error={errors.quantity}
            onChange={changeQuantity}
          />
        </View>
        {product && unitId ? (
          <View style={styles.narrow}>
            <SelectInput
              label={tips.unit}
              options={unitOptions}
              value={String(unitId)}
              onChange={(option) => {
                const unit = units.find((candidate) => String(candidate.id) === option.value);
                if (unit) selectUnit(unit);
              }}
            />
          </View>
        ) : null}
      </View>

      {isRetrieving ? (
        <ProgressBar indeterminate style={styles.progress} />
      ) : (
        <NumberField
          label={t.labels.price}
          value={rate === null ? null : toNumber(rate)}
          editable={canChangePrice}
          error={errors.rate}
          onChange={changePrice}
        />
      )}

      {vatFactor ? (
        <NumberField
          label={t.labels.priceVatInclusive}
          value={vatInclusivePrice}
          editable={canChangePrice}
          error={errors.rate}
          onChange={changeVatInclusivePrice}
        />
      ) : null}

      <NumberField
        label={t.labels.amount}
        value={amountTyped !== null ? amountTyped : Number.isFinite(amount) ? amount : null}
        editable={!!rate}
        error={errors.quantity}
        onChange={changeAmount}
      />

      <TextInput
        mode="outlined"
        dense
        label={t.labels.description}
        value={description ?? ''}
        multiline
        style={{ backgroundColor: palette.paper }}
        onChangeText={(text) => {
          setDescription(text);
          markDirty('description', text);
        }}
      />

      <View style={styles.actions}>
        {item ? (
          <IconButton
            icon="close-box-outline"
            iconColor={palette.success}
            accessibilityLabel={tips.closeEdit}
            onPress={onCloseEdit}
          />
        ) : null}
        <Button
          mode="contained"
          icon={item ? 'check' : 'plus'}
          onPress={() => {
            const line = submit();
            if (line) onSubmit(line);
          }}
        >
          {item ? t.buttons.done : t.buttons.add}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  title: { textAlign: 'center', fontFamily: fonts.semiBold },
  row: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  wide: { flex: 3 },
  narrow: { flex: 2 },
  progress: { marginVertical: 18 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 4 },
});
