import { useQueryClient } from '@tanstack/react-query';
import React, { useImperativeHandle, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, IconButton, Text, TextInput } from 'react-native-paper';
import type {
  ProformaItem,
  ProformaItemProduct,
} from '../../../../api/modules/pos/proformas/types';
import type {
  ProductOption,
  UnitOption,
} from '../../../../api/modules/processApproval/requisitions/services';
import { productsApi } from '../../../../api/modules/procurement/products/services';
import { useAuth } from '../../../../auth/AuthProvider';
import NumberInput from '../../../../components/form/NumberInput';
import { SelectInput, type SelectOption } from '../../../../components/form/SelectField';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { ProductQuickAdd } from '../../../procurement/products/ProductQuickAdd';
import {
  productOptionLabel,
  useProductOptions,
} from '../../../procurement/shared/useProcurementOptions';
import { proformaKeys, useOrganizationId } from '../proformaQueries';

const t = dictionary.pos.forms.proformaInvoices;
const v = t.validation;
const tips = dictionary.tooltips;
const extra = dictionary.posExtra.proformas;

// What the proforma form needs from an open item form: web's submitItemForm flag ("Add and
// Submit" runs every open item form).
export type ProformaItemFormHandle = {
  // Validates and hands the line over; false when the line has errors.
  submit: () => boolean;
  // The form holds values that are not on the list (web dirtyFields).
  isDirty: () => boolean;
};

type Props = {
  // Editing a row (web ProformaItemRow renders this form with its item).
  item?: ProformaItem | null;
  // The active outlet (web useSalesOutlet). Passed in: this form renders inside the proforma
  // form's Portal, which the screen's OutletProvider does not reach.
  salesOutletId?: number | string;
  vatPercentage: number;
  onSubmit: (item: ProformaItem) => void;
  onCloseEdit?: () => void;
  // The quick product registration's success message.
  onNotice: (message: string) => void;
  ref?: React.Ref<ProformaItemFormHandle>;
};

type Errors = Partial<Record<'product' | 'quantity' | 'rate', string>>;

// The values web marks dirty (product, quantity, rate, description).
type DirtyValues = {
  productId: number | null;
  quantity: number | null | undefined;
  rate: number | null | undefined;
  description: string | undefined;
};

// yup number().positive().required(): a number above zero.
const isPositive = (value: number | null | undefined): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0;

// Web combinedUnits: the picked product's secondary units, then its primary unit.
const unitsOf = (product: ProductOption | null): UnitOption[] => [
  ...(product?.secondary_units ?? []),
  ...(product?.primary_unit ? [product.primary_unit] : []),
];

const unitLabel = (unit: UnitOption) => unit.unit_symbol ?? unit.symbol ?? '';

// GET /products/{id}/selling-price, as this form reads it.
type SellingPrice = { price?: number | string | null; currency_id?: number } | null;

// Port of live-repo pos/proformaInvoices/form/ProformaItemForm.tsx: product (with quick add),
// unit, quantity, price / VAT-inclusive price, amount and description. The add form looks up
// the outlet's selling price when a product is picked.
export default function ProformaItemForm({
  item = null,
  salesOutletId,
  vatPercentage,
  onSubmit,
  onCloseEdit,
  onNotice,
  ref,
}: Props) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const organizationId = useOrganizationId();
  const { checkOrganizationPermission } = useAuth();
  const productsQuery = useProductOptions();
  const canCreateProduct = checkOrganizationPermission([PERMISSIONS.PRODUCTS_CREATE]);
  const vatFactor = vatPercentage * 0.01;

  // ---------- State ----------
  const defaultProductId = item ? (item.product_id ?? item.product?.id ?? null) : null;
  // Web currentProduct: the product picked in this form (it feeds the unit list).
  const [pickedProduct, setPickedProduct] = useState<ProductOption | null>(null);
  const [addedProduct, setAddedProduct] = useState<ProductOption | null>(null);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [unitId, setUnitId] = useState<number | null>(
    item ? (item.measurement_unit_id ?? item.measurement_unit?.id ?? null) : null
  );
  const [unitSymbol, setUnitSymbol] = useState<string | null>(
    item ? (item.measurement_unit?.unit_symbol ?? item.unit_symbol ?? null) : null
  );
  const [quantity, setQuantity] = useState<number | null | undefined>(item?.quantity);
  const [rate, setRate] = useState<number | null | undefined>(item?.rate);
  const [description, setDescription] = useState<string | undefined>(item?.description);
  // The VAT-inclusive price as typed (web priceInclusiveVAT while isVatfieldChange).
  const [priceInclusive, setPriceInclusive] = useState<number | null>(null);
  // Web sets the currency the selling-price lookup answered with on the line.
  const [priceCurrencyId, setPriceCurrencyId] = useState<number | undefined>(undefined);
  const [fetchingPrice, setFetchingPrice] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  // Only the latest selling-price lookup may set the price.
  const priceRequest = useRef(0);

  // ---------- Options ----------
  const productOptions = useMemo(() => {
    const list = (productsQuery.data ?? []).filter((option) => option.id !== addedProduct?.id);
    return addedProduct ? [...list, addedProduct] : list;
  }, [productsQuery.data, addedProduct]);

  // Web defaultValues: an edited line reads its product from the product options. Mobile falls
  // back to the line's own product while the options load (or when it is no longer listed).
  const product: ProformaItemProduct | null =
    pickedProduct ??
    (defaultProductId !== null
      ? (productOptions.find((option) => option.id === defaultProductId) ?? item?.product ?? null)
      : null);

  const productSelectOptions = useMemo<SelectOption[]>(() => {
    const options = productOptions.map((option) => ({
      value: String(option.id),
      label: productOptionLabel(option),
    }));
    if (product && !productOptions.some((option) => option.id === product.id)) {
      options.push({
        value: String(product.id),
        label: product.type ? `${product.name ?? ''} (${product.type})` : (product.name ?? ''),
      });
    }
    return options;
  }, [productOptions, product]);

  const unitOptions: SelectOption[] = (() => {
    const units = unitsOf(pickedProduct);
    if (units.length) {
      return units.map((unit) => ({ value: String(unit.id), label: unitLabel(unit) }));
    }
    // WEB-QUIRK: the unit list comes from a product picked in this form, so an edited line can
    // switch units only after its product is picked again. Mobile shows the line's unit meanwhile.
    return unitId !== null
      ? [
          {
            value: String(unitId),
            label: unitSymbol || item?.measurement_unit?.symbol || product?.unit_symbol || '',
          },
        ]
      : [];
  })();

  // ---------- Derived values ----------
  const productVatFactor = product?.vat_exempted ? 0 : vatFactor;
  const amount = (quantity ?? 0) * (rate ?? 0) * (1 + productVatFactor);
  const inclusivePrice = priceInclusive ?? (rate ? rate * (1 + productVatFactor) : null);

  // ---------- Handlers ----------
  // The values differ from what the form opened with.
  const differsFromItem = (values: DirtyValues) =>
    values.productId !== defaultProductId ||
    values.quantity !== item?.quantity ||
    values.rate !== item?.rate ||
    (values.description ?? '') !== (item?.description ?? '');
  const currentValues = (): DirtyValues => ({
    productId: product?.id ?? null,
    quantity,
    rate,
    description,
  });

  // Web setValue(..., { shouldValidate: true }) checks a field as it changes.
  const checkField = (key: keyof Errors, valid: boolean, message: string) =>
    setErrors((current) => ({ ...current, [key]: valid ? undefined : message }));

  // Web's useQuery(['sellingPrice', …]) in the add form: the outlet's price for the product.
  const retrieveSellingPrice = async (next: ProductOption) => {
    if (item || !salesOutletId) return;
    const request = ++priceRequest.current;
    // WEB-QUIRK: ProformaForm never passes its currency, so the lookup goes without currency_id.
    const params = { productId: next.id, sales_outlet_id: salesOutletId, currency_id: undefined };
    setFetchingPrice(true);
    try {
      const data = await queryClient.fetchQuery<SellingPrice>({
        queryKey: proformaKeys.sellingPrice(organizationId, {
          id: next.id,
          sales_outlet_id: salesOutletId,
          currency_id: undefined,
        }),
        queryFn: () => productsApi.sellingPrices(params),
        staleTime: 0,
      });
      if (request !== priceRequest.current) return;
      const price =
        data?.price === null || data?.price === undefined || data.price === ''
          ? null
          : Number(data.price);
      setRate(price);
      setPriceCurrencyId(data?.currency_id);
      checkField('rate', isPositive(price), v.priceRequired);
    } catch {
      // The price field keeps its value when the lookup fails.
    } finally {
      if (request === priceRequest.current) setFetchingPrice(false);
    }
  };

  const selectProduct = (option: SelectOption) => {
    const next = productOptions.find((candidate) => String(candidate.id) === option.value);
    if (!next) return;
    setPickedProduct(next);
    setAddedProduct(null);
    setPriceInclusive(null);
    setUnitId(next.primary_unit ? next.primary_unit.id : (next.measurement_unit_id ?? null));
    setUnitSymbol(
      next.primary_unit
        ? (next.primary_unit.unit_symbol ?? null)
        : (next.measurement_unit?.symbol ?? '')
    );
    checkField('product', true, v.productRequired);
    void retrieveSellingPrice(next);
  };

  // Web: the quick-added product is selected with its own measurement unit.
  const productAdded = (added: ProductOption) => {
    setAddedProduct(added);
    setPickedProduct(added);
    setPriceInclusive(null);
    setUnitId(added.measurement_unit_id ?? null);
    setUnitSymbol(added.measurement_unit?.symbol ?? '');
    setQuickAddOpen(false);
    checkField('product', true, v.productRequired);
    void retrieveSellingPrice(added);
  };

  const selectUnit = (option: SelectOption) => {
    const unit = unitsOf(pickedProduct).find((candidate) => String(candidate.id) === option.value);
    if (!unit) return;
    setUnitId(unit.id);
    setUnitSymbol(unit.unit_symbol ?? null);
  };

  const submit = () => {
    const next: Errors = {};
    // Deviation: web's schema lets a line through without a product (nullable), which the
    // proforma's own validation then rejects without a message.
    if (!product) next.product = v.productRequired;
    if (!isPositive(quantity)) next.quantity = v.quantityRequired;
    if (!isPositive(rate)) next.rate = v.priceRequired;
    setErrors(next);
    if (!product || !isPositive(quantity) || !isPositive(rate)) return false;

    const lineAmount = quantity * rate * (1 + productVatFactor);
    onSubmit({
      product,
      product_id: product.id,
      quantity,
      rate,
      measurement_unit_id: unitId,
      unit_symbol: unitSymbol,
      description,
      ...(priceCurrencyId !== undefined ? { currency_id: priceCurrencyId } : {}),
      amount: lineAmount,
      // WEB-QUIRK: web takes VAT on the VAT-inclusive amount here; the line's vat_amount is
      // not sent with the proforma.
      vat_amount: product.vat_exempted ? 0 : lineAmount * vatFactor,
    });
    return true;
  };

  useImperativeHandle(ref, () => ({
    submit,
    isDirty: () => differsFromItem(currentValues()),
  }));

  // ---------- Render ----------
  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      {!item ? (
        <Text variant="titleMedium" style={[styles.title, { color: palette.textPrimary }]}>
          {quickAddOpen ? t.labels.quickProductRegistration : t.labels.addItem}
        </Text>
      ) : null}

      {quickAddOpen ? (
        <ProductQuickAdd
          onClose={() => setQuickAddOpen(false)}
          onAdded={productAdded}
          onNotice={onNotice}
        />
      ) : (
        <>
          <View style={styles.productRow}>
            <View style={styles.flex}>
              <SelectInput
                label={t.labels.productService}
                options={productSelectOptions}
                value={product ? String(product.id) : ''}
                error={errors.product}
                onChange={selectProduct}
              />
            </View>
            {canCreateProduct ? (
              <IconButton
                icon="plus"
                mode="outlined"
                accessibilityLabel={tips.quickAddNewProduct}
                onPress={() => setQuickAddOpen(true)}
              />
            ) : null}
          </View>

          {/* Web shows the unit picker inside the quantity field. */}
          {product && unitId ? (
            <SelectInput
              label={extra.form.unit}
              options={unitOptions}
              value={String(unitId)}
              onChange={selectUnit}
            />
          ) : null}

          <NumberInput
            label={t.labels.quantity}
            value={quantity}
            error={errors.quantity}
            onChange={(value) => {
              const next = value ?? 0;
              setQuantity(next);
              checkField('quantity', isPositive(next), v.quantityRequired);
            }}
          />

          {fetchingPrice ? (
            <ActivityIndicator style={styles.fetching} />
          ) : (
            <NumberInput
              label={t.labels.price}
              value={rate}
              blankZero
              error={errors.rate}
              onChange={(value) => {
                const next = value ?? 0;
                setRate(next);
                setPriceInclusive(null);
                checkField('rate', isPositive(next), v.priceRequired);
              }}
            />
          )}

          {vatFactor > 0 ? (
            <NumberInput
              label={t.labels.priceVatInclusive}
              value={inclusivePrice}
              blankZero
              error={errors.rate}
              onChange={(value) => {
                const next = value ? value / (1 + productVatFactor) : 0;
                setPriceInclusive(value ?? 0);
                setRate(next);
                checkField('rate', isPositive(next), v.priceRequired);
              }}
            />
          ) : null}

          <TextInput
            mode="outlined"
            dense
            label={t.labels.amount}
            value={amount.toLocaleString('en-US', { maximumFractionDigits: 5 })}
            editable={false}
            outlineStyle={styles.outline}
            outlineColor={palette.divider}
            style={{ backgroundColor: palette.paper }}
          />

          <TextInput
            mode="outlined"
            label={t.labels.description}
            value={description ?? ''}
            multiline
            numberOfLines={2}
            outlineStyle={styles.outline}
            outlineColor={palette.divider}
            style={{ backgroundColor: palette.paper }}
            onChangeText={(text) => {
              setDescription(text);
            }}
          />

          <View style={styles.actions}>
            {item ? (
              <IconButton
                icon="close-box"
                iconColor={palette.success}
                accessibilityLabel={tips.closeEdit}
                onPress={onCloseEdit}
              />
            ) : null}
            <Button mode="contained" icon={item ? 'check' : 'plus'} onPress={() => submit()}>
              {item ? t.buttons.done : t.buttons.add}
            </Button>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 8 },
  title: { textAlign: 'center', fontFamily: fonts.semiBold },
  flex: { flex: 1 },
  productRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  fetching: { marginVertical: 12 },
  outline: { borderRadius: 10 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8 },
});
