// The product block web repeats in live-repo production/boms/form/ (BillOfMaterialForm,
// BillOfMaterialItemForm, alternatives/AlternativesForm): an Inventory product picker with web's
// quick registration button (+, with PRODUCTS_CREATE only), then the quantity in a unit of that
// product. Web picks the unit inside the quantity field; mobile shows it as its own picker above
// the quantity, like the purchase order lines.

import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton } from 'react-native-paper';
import type { MfgProduct, MfgUnitOption } from '../../../../api/modules/manufacturing/types';
import NumberInput from '../../../../components/form/NumberInput';
import { SelectInput, type SelectOption } from '../../../../components/form/SelectField';
import { dictionary } from '../../../../i18n';
import { productOptionLabel } from '../../../procurement/shared/useProcurementOptions';
import { unitsOf } from './bomFormLines';

const t = dictionary.manufacturing.boms;

type Props = {
  productLabel: string;
  /** The + button's label (web's tooltip). */
  addProductLabel: string;
  /** The Inventory products (web ProductSelect excludeIds: every other type). */
  inventory: MfgProduct[];
  /** The product registered in this form (web addedProduct), offered at the end of the list. */
  addedProduct: MfgProduct | null;
  product: MfgProduct | null | undefined;
  unitId: number | null | undefined;
  /** The line's unit symbol, for a product whose units are not known here. */
  unitSymbol?: string | null;
  quantity: number | null | undefined;
  productError?: string;
  unitError?: string;
  quantityError?: string;
  onPickProduct: (product: MfgProduct) => void;
  onPickUnit: (unit: MfgUnitOption) => void;
  onQuantityChange: (value: number | null) => void;
  /** Opens web's quick registration; without it (no PRODUCTS_CREATE) there is no + button. */
  onAddProduct?: () => void;
};

export default function BomProductFields({
  productLabel,
  addProductLabel,
  inventory,
  addedProduct,
  product,
  unitId,
  unitSymbol,
  quantity,
  productError,
  unitError,
  quantityError,
  onPickProduct,
  onPickUnit,
  onQuantityChange,
  onAddProduct,
}: Props) {
  // ---------- Options ----------
  const products = useMemo(() => {
    const list = inventory.filter((option) => option.id !== addedProduct?.id);
    if (addedProduct) list.push(addedProduct);
    // Web shows the picked product even when the list lacks it (a saved line's product).
    if (product && !list.some((option) => option.id === product.id)) list.push(product);
    return list;
  }, [inventory, addedProduct, product]);

  const productOptions: SelectOption[] = useMemo(
    () =>
      products.map((option) => ({ value: String(option.id), label: productOptionLabel(option) })),
    [products]
  );

  const units = useMemo(() => unitsOf(product), [product]);
  const unitOptions: SelectOption[] = units.map((unit) => ({
    value: String(unit.id),
    label: unit.unit_symbol ?? unit.symbol ?? String(unit.id),
  }));
  const symbol = units.find((unit) => unit.id === unitId)?.unit_symbol ?? unitSymbol ?? undefined;

  // ---------- Render ----------
  return (
    <>
      <View style={styles.productRow}>
        <View style={styles.flex}>
          <SelectInput
            label={productLabel}
            options={productOptions}
            value={product ? String(product.id) : ''}
            error={productError}
            onChange={(option) => {
              const picked = products.find((candidate) => String(candidate.id) === option.value);
              if (picked) onPickProduct(picked);
            }}
          />
        </View>
        {onAddProduct ? (
          <IconButton
            icon="plus"
            mode="outlined"
            accessibilityLabel={addProductLabel}
            onPress={onAddProduct}
            style={styles.addButton}
          />
        ) : null}
      </View>

      {/* Web shows the unit picker once a product and its unit are set. */}
      {product && unitId ? (
        <SelectInput
          label={t.labels.unit}
          options={unitOptions}
          value={String(unitId)}
          error={unitError}
          onChange={(option) => {
            const picked = units.find((unit) => String(unit.id) === option.value);
            if (picked) onPickUnit(picked);
          }}
        />
      ) : null}

      <NumberInput
        label={t.labels.quantity}
        value={quantity}
        suffix={symbol}
        // A cleared quantity is 0 in some of web's forms; the box stays empty then, as on web.
        blankZero
        error={quantityError}
        onChange={onQuantityChange}
      />
    </>
  );
}

const styles = StyleSheet.create({
  productRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  flex: { flex: 1 },
  addButton: { marginTop: 25, width: 44, height: 44 },
});
