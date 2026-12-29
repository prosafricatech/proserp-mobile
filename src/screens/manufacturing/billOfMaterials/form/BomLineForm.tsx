// Port of live-repo production/boms/form/BillOfMaterialItemForm.jsx (kind 'item') and
// alternatives/AlternativesForm.jsx (kind 'alternative'): the form that adds an input product
// to the BOM (or an alternative to an input product), or edits one in its row. Both pick an
// Inventory product (with web's quick registration) and its quantity in a unit of the product.
//
// Web's rules differ: an input product of type Inventory needs a positive quantity in whole
// units when its unit is sold whole; an alternative's quantity is not checked (WEB-QUIRK below).
//
// Deviation (user decision, 2026-12-23): web's "Add and Submit" saves the BOM without the line it
// just added and leaves rows being edited and typed alternatives out. The handle below lets the
// BOM form apply this line first.

import { yupResolver } from '@hookform/resolvers/yup';
import React, { useImperativeHandle, useState } from 'react';
import { type Resolver, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton } from 'react-native-paper';
import * as yup from 'yup';
import type { MfgProduct, MfgUnitOption } from '../../../../api/modules/manufacturing/types';
import { useAuth } from '../../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { ProductQuickAdd } from '../../../procurement/products/ProductQuickAdd';
import BomProductFields from './BomProductFields';
import {
  allowsQuantity,
  defaultUnitOf,
  defaultUnitSymbolOf,
  isInventory,
  type BomLineValues,
  type BomProducts,
  type LineFormHandle,
} from './bomFormLines';

const t = dictionary.manufacturing.boms;
const v = t.validation;
const tips = dictionary.tooltips;

type Kind = 'item' | 'alternative';

/** A saved or listed line, as the edit form starts from it. */
type EditedLine = {
  product_id?: number;
  product?: MfgProduct | null;
  quantity?: number | null;
  measurement_unit_id?: number | null;
  measurement_unit?: { id: number; symbol?: string } | null;
  conversion_factor?: number;
  unit_symbol?: string | null;
  remarks?: string | null;
};

type Values = Omit<BomLineValues, 'product'> & { product: MfgProduct | null };

// Web's labels per form, with its quick registration titles (ProductQuickAdd's heading).
const TEXT = {
  item: {
    productLabel: t.labels.inputProduct,
    addProductLabel: tips.addNewInputProduct,
    quickAddTitle: t.titles.quickInput,
  },
  alternative: {
    productLabel: t.labels.alternativeInputProduct,
    addProductLabel: tips.addNewMaterial,
    quickAddTitle: t.titles.quickAlternative,
  },
};

// BillOfMaterialItemForm: an Inventory product needs a positive quantity, whole when its unit is
// sold whole.
const itemSchema = yup.object({
  product: yup.object().required(v.materialRequired).typeError(v.materialRequired),
  quantity: yup.number().when('product', {
    is: (product: MfgProduct | null) => isInventory(product),
    then: (schema) =>
      schema
        .required(v.quantityRequired)
        .positive(v.quantityPositiveShort)
        .typeError(v.quantityRequired)
        .test('whole-unit', v.wholeUnit, function (value) {
          return allowsQuantity(this.parent.product, this.parent.measurement_unit_id, value);
        }),
  }),
});

// AlternativesForm: the product only.
// WEB-QUIRK: web's quantity rule here never runs (yup 1 hands its `when` function the product
// inside an array), so an alternative may be added with any quantity, or none.
const alternativeSchema = yup.object({
  product: yup.object().required(v.materialRequired).typeError(v.materialRequired),
  quantity: yup.number().nullable(),
});

const resolvers: Record<Kind, Resolver<Values>> = {
  item: yupResolver(itemSchema) as unknown as Resolver<Values>,
  alternative: yupResolver(alternativeSchema) as unknown as Resolver<Values>,
};

// Web defaultValues: the add form starts empty; the edit form from the line, with the line's
// product option (its units and type).
function defaultsOf(kind: Kind, line: EditedLine | undefined, products: MfgProduct[]): Values {
  if (!line) {
    return {
      product: null,
      product_id: undefined,
      quantity: undefined,
      measurement_unit_id: null,
      conversion_factor: 1,
      unit_symbol: undefined,
    };
  }
  const productId = line.product_id || line.product?.id;
  return {
    product: products.find((option) => option.id === productId) ?? line.product ?? null,
    product_id: line.product_id,
    quantity: line.quantity,
    measurement_unit_id: line.measurement_unit_id || line.measurement_unit?.id || null,
    // Web: the item form falls back to 1, the alternative form keeps what the line has.
    conversion_factor: kind === 'item' ? line.conversion_factor || 1 : line.conversion_factor,
    unit_symbol: line.measurement_unit?.symbol || line.unit_symbol,
    ...(kind === 'alternative' ? { remarks: line.remarks } : {}),
  };
}

type Props = {
  kind: Kind;
  /** The line being edited in its row; without it the form adds a line. */
  line?: EditedLine;
  products: BomProducts;
  onSave: (values: BomLineValues) => void;
  /** Closes the row's edit form without applying it (web "Close Edit"). */
  onClose?: () => void;
  /** The quick registration's success message. */
  onNotice?: (message: string) => void;
  ref?: React.Ref<LineFormHandle>;
};

export default function BomLineForm({
  kind,
  line,
  products,
  onSave,
  onClose,
  onNotice,
  ref,
}: Props) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const canAddProduct = checkOrganizationPermission([PERMISSIONS.PRODUCTS_CREATE]);
  const text = TEXT[kind];
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [addedProduct, setAddedProduct] = useState<MfgProduct | null>(null);

  // ---------- Form ----------
  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isDirty },
  } = useForm<Values>({
    resolver: resolvers[kind],
    defaultValues: defaultsOf(kind, line, products.all),
  });

  const product = useWatch({ control, name: 'product' });
  const unitId = useWatch({ control, name: 'measurement_unit_id' });
  const unitSymbol = useWatch({ control, name: 'unit_symbol' });
  const quantity = useWatch({ control, name: 'quantity' });

  // ---------- Handlers ----------
  // Web ProductSelect onChange: the product in its first unit.
  // WEB-QUIRK: the conversion factor of a unit picked for the previous product stays.
  const pickProduct = (next: MfgProduct) => {
    setValue('product', next, { shouldDirty: true, shouldValidate: true });
    setValue('measurement_unit_id', defaultUnitOf(next), { shouldDirty: true });
    setValue('unit_symbol', defaultUnitSymbolOf(next), { shouldDirty: true });
    setValue('product_id', next.id, { shouldDirty: true });
  };

  // Web's unit select: a product with a primary unit takes the picked unit and its factor (a
  // product with one unit has nothing to change).
  const pickUnit = (unit: MfgUnitOption) => {
    if (!product?.primary_unit) return;
    setValue('conversion_factor', unit.conversion_factor, { shouldDirty: true });
    setValue('measurement_unit_id', unit.id, { shouldDirty: true });
    setValue('unit_symbol', unit.unit_symbol ?? null, { shouldDirty: true });
  };

  // Web: a cleared quantity is 0 in the item form and empty in the alternative form.
  const changeQuantity = (value: number | null) =>
    setValue('quantity', value ?? (kind === 'item' ? 0 : null), {
      shouldDirty: true,
      shouldValidate: true,
    });

  // Web addedProduct: the registered product is picked, in its own unit.
  const productAdded = (added: MfgProduct) => {
    setAddedProduct(added);
    pickProduct(added);
    setQuickAddOpen(false);
  };

  // Web updateItems: the edited line is replaced (its row closes); the add form empties again.
  const apply = (values: Values) => {
    onSave({ ...values, product: values.product as MfgProduct });
    setAddedProduct(null);
    if (!line) reset(defaultsOf(kind, undefined, products.all));
  };

  useImperativeHandle(ref, () => ({
    submit: () =>
      new Promise<boolean>((resolve) => {
        void handleSubmit(
          (values) => {
            apply(values);
            resolve(true);
          },
          () => resolve(false)
        )();
      }),
    isDirty: () => isDirty,
  }));

  // ---------- Render ----------
  return (
    <View style={[styles.form, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <BomProductFields
        productLabel={text.productLabel}
        addProductLabel={text.addProductLabel}
        inventory={products.inventory}
        addedProduct={addedProduct}
        product={product}
        unitId={unitId}
        unitSymbol={unitSymbol}
        quantity={quantity}
        productError={errors.product?.message}
        quantityError={errors.quantity?.message}
        onPickProduct={pickProduct}
        onPickUnit={pickUnit}
        onQuantityChange={changeQuantity}
        onAddProduct={canAddProduct ? () => setQuickAddOpen(true) : undefined}
      />

      <View style={styles.actions}>
        {line && onClose ? (
          <IconButton
            icon="close-box"
            iconColor={palette.success}
            accessibilityLabel={tips.closeEdit}
            onPress={onClose}
            style={styles.iconButton}
          />
        ) : null}
        <Button
          mode="contained"
          icon={line ? 'check' : 'plus'}
          onPress={() => void handleSubmit(apply)()}
        >
          {line ? t.buttons.done : t.buttons.add}
        </Button>
      </View>

      {quickAddOpen ? (
        <ProductQuickAdd
          title={text.quickAddTitle}
          onClose={() => setQuickAddOpen(false)}
          onAdded={productAdded}
          onNotice={onNotice}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 4 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8 },
  iconButton: { width: 44, height: 44 },
});
