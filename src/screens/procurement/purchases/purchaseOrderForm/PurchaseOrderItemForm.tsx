import { useQueryClient } from '@tanstack/react-query';
import React, { useImperativeHandle, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  ActivityIndicator,
  Button,
  Checkbox,
  IconButton,
  Text,
  TextInput,
} from 'react-native-paper';
import type {
  ProductOption,
  UnitOption,
} from '../../../../api/modules/processApproval/requisitions/services';
import {
  purchaseOrdersApi,
  type LastPriceParams,
} from '../../../../api/modules/procurement/purchaseOrders/services';
import { useAuth } from '../../../../auth/AuthProvider';
import NumberInput from '../../../../components/form/NumberInput';
import { SelectInput, type SelectOption } from '../../../../components/form/SelectField';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import {
  productUnits,
  toNumber,
  unitAllowsFractional,
} from '../../../processApproval/requisitions/form/itemMath';
import { ProductQuickAdd } from '../../products/ProductQuickAdd';
import { productOptionLabel, useProductOptions } from '../../shared/useProcurementOptions';
import { purchaseOrderKeys } from '../purchaseOrderQueries';
import { vatExemptFlag, type OrderItem, type OrderLineFormHandle } from './purchaseOrderFormTypes';

const t = dictionary.procurement.forms.purchases.itemForm;
const tips = dictionary.tooltips;
const extra = dictionary.procurementExtra.purchases.form;

// The order values the recent-price lookup reads (web getLastPriceItems).
export type LastPriceContext = {
  stakeholder_id: number | null;
  currency_id: number;
  date: string | null;
};

type Props = {
  // Editing a row (web PurchaseOrderItemRow renders this form with its item).
  item?: OrderItem | null;
  onSubmit: (item: OrderItem) => void;
  onCloseEdit?: () => void;
  // "Suggest Recent Price" from the order summary.
  checked: boolean;
  lastPriceContext: LastPriceContext;
  // Shows the quick product registration's success message in the order form.
  onNotice?: (message: string) => void;
  // Lets the order form save this line from "Add and Submit".
  ref?: React.Ref<OrderLineFormHandle>;
};

type Errors = Partial<Record<'product' | 'quantity' | 'rate', string>>;

const unitLabel = (unit: UnitOption) => unit.unit_symbol ?? unit.symbol ?? String(unit.id);

// Port of live-repo procurement/purchases/purchaseOrderForm/PurchaseOrderItemForm.jsx: product,
// unit, quantity, VAT, price / VAT-inclusive price and the line amount. The add form keeps its
// VAT choice for the next line, like web's preservedValues.
export default function PurchaseOrderItemForm({
  item = null,
  onSubmit,
  onCloseEdit,
  checked,
  lastPriceContext,
  onNotice,
  ref,
}: Props) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const canCreateProduct = checkOrganizationPermission([PERMISSIONS.PRODUCTS_CREATE]);
  const productsQuery = useProductOptions();

  // ---------- state ----------
  const initialProductId = item ? item.product_id || item.product?.id || null : null;
  // undefined until a product is picked: the edit form then reads the item's product from the
  // options (web defaultValues), even when they finish loading after it opens.
  const [selectedProduct, setSelectedProduct] = useState<ProductOption | null | undefined>(
    undefined
  );
  const [addedProduct, setAddedProduct] = useState<ProductOption | null>(null);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [unitId, setUnitId] = useState<number | null>(
    item ? item.measurement_unit_id || item.measurement_unit?.id || null : null
  );
  const [unitSymbol, setUnitSymbol] = useState<string | null>(
    item ? item.measurement_unit?.symbol || item.unit_symbol || null : null
  );
  const [quantity, setQuantity] = useState<number | null>(item ? item.quantity : null);
  const [rate, setRate] = useState<number | null>(item ? item.rate : null);
  const [vatPercentage, setVatPercentage] = useState<number>(item ? item.vat_percentage : 0);
  // The VAT-inclusive price as typed (web priceInclusiveVAT / isVatfieldChange).
  const [priceInclusive, setPriceInclusive] = useState<number | null>(null);
  const [isRetrieving, setIsRetrieving] = useState(false);
  const [errors, setErrors] = useState<Errors>({});

  // ---------- options ----------
  const productOptions = useMemo(() => {
    const list = (productsQuery.data ?? []).filter((option) => option.id !== addedProduct?.id);
    return addedProduct ? [...list, addedProduct] : list;
  }, [productsQuery.data, addedProduct]);
  const product =
    selectedProduct !== undefined
      ? selectedProduct
      : (productOptions.find((option) => option.id === initialProductId) ?? null);
  const productSelectOptions: SelectOption[] = useMemo(
    () =>
      productOptions.map((option) => ({
        value: String(option.id),
        label: productOptionLabel(option),
      })),
    [productOptions]
  );
  const units = productUnits(product);

  // ---------- derived values ----------
  const exemptFlag = vatExemptFlag(product);
  // A VAT-exempt product (vat_exempted === 1) always carries 0 VAT.
  const effectiveVat = exemptFlag === 1 ? 0 : vatPercentage;
  const vatFactor = effectiveVat * 0.01;
  // Web calculateAmount(): an edited line falls back to its saved quantity and rate.
  const amount = (quantity || item?.quantity || 0) * (rate || item?.rate || 0) * (1 + vatFactor);
  const itemVat = (rate ?? 0) * vatFactor;
  const inclusivePrice = priceInclusive ?? (rate ?? 0) * (1 + vatFactor);

  // ---------- handlers ----------
  // The form holds input that is not on the order yet (web isDirty).
  const [dirty, setDirty] = useState(false);
  const markDirty = () => setDirty(true);
  const clearError = (key: keyof Errors) =>
    setErrors((current) => (current[key] ? { ...current, [key]: undefined } : current));

  // Web: the order's VAT follows the edited line, else stays (add form) for vat_exempted 0
  // products and drops to 0 for any other product.
  const vatForProduct = (next: ProductOption) => {
    const flag = vatExemptFlag(next);
    if (item) return flag === 1 ? 0 : item.vat_percentage;
    return flag === 0 ? vatPercentage : 0;
  };

  const retrieveLastPrice = async (next: ProductOption, measurementUnitId?: number | null) => {
    if (!checked || lastPriceContext.stakeholder_id === null) return;
    const params: LastPriceParams = {
      stakeholder_id: lastPriceContext.stakeholder_id,
      product_id: next.id,
      as_at: lastPriceContext.date,
      currency_id: lastPriceContext.currency_id,
      measurement_unit_id: measurementUnitId,
    };
    setIsRetrieving(true);
    try {
      const data = await queryClient.fetchQuery({
        queryKey: purchaseOrderKeys.lastPrice(organization?.id, params),
        queryFn: () => purchaseOrdersApi.lastPrice(params),
        staleTime: 0,
      });
      const price = data?.message;
      setRate(price === null || price === undefined || price === '' ? null : toNumber(price));
      setPriceInclusive(null);
    } catch {
      // The price field keeps what was typed when the lookup fails.
    } finally {
      setIsRetrieving(false);
    }
  };

  const selectProduct = (option: SelectOption) => {
    const next = productOptions.find((candidate) => String(candidate.id) === option.value);
    if (!next) return;
    setSelectedProduct(next);
    setAddedProduct(null);
    setUnitId(next.primary_unit ? next.primary_unit.id : (next.measurement_unit_id ?? null));
    setUnitSymbol(
      next.primary_unit
        ? (next.primary_unit.unit_symbol ?? null)
        : (next.measurement_unit?.symbol ?? null)
    );
    setVatPercentage(vatForProduct(next));
    clearError('product');
    markDirty();
    // WEB-QUIRK: the lookup gets primary_unit?.id, so products without a primary unit are
    // priced without a unit.
    void retrieveLastPrice(next, next.primary_unit?.id);
  };

  const selectUnit = (option: SelectOption) => {
    const unit = units.find((candidate) => String(candidate.id) === option.value);
    if (!unit) return;
    setUnitId(unit.id);
    setUnitSymbol(unit.unit_symbol ?? null);
    if (product) void retrieveLastPrice(product, unit.id);
  };

  const productAdded = (added: ProductOption) => {
    setAddedProduct(added);
    setSelectedProduct(added);
    setUnitId(added.measurement_unit_id ?? null);
    setUnitSymbol(added.measurement_unit?.symbol ?? null);
    setVatPercentage(vatForProduct(added));
    setQuickAddOpen(false);
  };

  const toggleVat = () => {
    setVatPercentage(effectiveVat > 0 ? 0 : Number(organization?.settings?.vat_percentage ?? 0));
    setPriceInclusive(null);
    markDirty();
  };

  const submit = () => {
    const next: Errors = {};
    if (!product) next.product = t.errors.validation.product.required;
    if (!quantity || quantity <= 0) {
      next.quantity = t.errors.validation.quantity.required;
    } else if (!unitAllowsFractional(product, unitId) && !Number.isInteger(quantity)) {
      next.quantity = extra.wholeUnit;
    }
    if (!rate || rate <= 0) next.rate = t.errors.validation.price.required;
    setErrors(next);
    if (!product || !quantity || !rate || Object.keys(next).length) return false;

    onSubmit({
      product,
      product_id: product.id,
      quantity,
      rate,
      vat_percentage: effectiveVat,
      measurement_unit_id: unitId ?? undefined,
      unit_symbol: unitSymbol ?? undefined,
      amount,
      item_vat: itemVat,
    });

    if (!item) {
      // Web reset(): the next line starts empty but keeps this line's VAT.
      setSelectedProduct(null);
      setAddedProduct(null);
      setUnitId(null);
      setUnitSymbol(null);
      setQuantity(null);
      setRate(null);
      setPriceInclusive(null);
      setDirty(false);
    }
    return true;
  };

  useImperativeHandle(ref, () => ({ submit, isDirty: () => dirty }));

  // ---------- render ----------
  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      {!item ? (
        <Text variant="titleMedium" style={[styles.title, { color: palette.textPrimary }]}>
          {quickAddOpen ? t.titles.quickProductRegistration : t.titles.addItem}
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
                label={t.labels.productOrService}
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
                accessibilityLabel={tips.addNewProduct}
                onPress={() => setQuickAddOpen(true)}
              />
            ) : null}
          </View>

          {product && unitId ? (
            <SelectInput
              label={extra.unit}
              options={units.map((unit) => ({ value: String(unit.id), label: unitLabel(unit) }))}
              value={String(unitId)}
              onChange={selectUnit}
            />
          ) : null}

          <NumberInput
            label={t.labels.quantity}
            value={quantity}
            suffix={unitSymbol ?? undefined}
            error={errors.quantity}
            onChange={(value) => {
              setQuantity(value);
              clearError('quantity');
              markDirty();
            }}
          />

          <Checkbox.Item
            label={t.labels.vat}
            status={effectiveVat > 0 ? 'checked' : 'unchecked'}
            disabled={exemptFlag === 1}
            position="leading"
            style={styles.checkbox}
            onPress={toggleVat}
          />

          {isRetrieving ? (
            <ActivityIndicator style={styles.retrieving} />
          ) : (
            <NumberInput
              label={t.labels.price}
              value={rate}
              blankZero
              error={errors.rate}
              onChange={(value) => {
                setRate(value ?? 0);
                setPriceInclusive(null);
                clearError('rate');
                markDirty();
              }}
            />
          )}

          {vatFactor ? (
            <NumberInput
              label={t.labels.priceVatInclusive}
              value={inclusivePrice}
              blankZero
              error={errors.rate}
              onChange={(value) => {
                setPriceInclusive(value);
                setRate(value ? value / (1 + vatFactor) : 0);
                clearError('rate');
                markDirty();
              }}
            />
          ) : null}

          <TextInput
            mode="outlined"
            dense
            label={t.labels.amount}
            value={amount.toLocaleString('en-US', { maximumFractionDigits: 5 })}
            editable={false}
            style={{ backgroundColor: palette.paper }}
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
            <Button mode="contained" icon={item ? 'check' : 'plus'} onPress={submit}>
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
  checkbox: { paddingHorizontal: 0, paddingVertical: 0 },
  retrieving: { marginVertical: 12 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8 },
});
