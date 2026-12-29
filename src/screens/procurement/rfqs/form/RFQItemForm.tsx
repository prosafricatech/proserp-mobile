import { yupResolver } from '@hookform/resolvers/yup';
import React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton, Text } from 'react-native-paper';
import * as yup from 'yup';
import type { ProductOption } from '../../../../api/modules/processApproval/requisitions/services';
import type {
  RFQItem,
  RFQItemProduct,
  RFQUnit,
} from '../../../../api/modules/procurement/rfqs/types';
import SelectField from '../../../../components/form/SelectField';
import TextField from '../../../../components/form/TextField';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { productOptionLabel } from '../../shared/useProcurementOptions';

const t = dictionary.procurement.forms.rfqs;
const extra = dictionary.procurementExtra.rfqs;
const tips = dictionary.tooltips;

type Values = {
  product_id: string;
  measurement_unit_id: string;
  quantity: string;
  remarks: string;
};

// Web sanitizedNumber(): "1,250.5" → 1250.5 (NaN when empty).
const sanitizedNumber = (value: string) => parseFloat(String(value ?? '').replace(/,/g, ''));

// WEB-QUIRK: web lists the secondary units first, so the default unit of a product that has
// secondary units is the first secondary unit, not the primary one.
const productUnitList = (product?: RFQItemProduct | null): RFQUnit[] =>
  product
    ? [...(product.secondary_units ?? []), ...(product.primary_unit ? [product.primary_unit] : [])]
    : [];

// live-repo measurement-unit-helpers.js unitAllowsFractional().
const unitAllowsFractional = (product?: RFQItemProduct | null, unitId?: number) => {
  if (!product) return true;
  const unit = unitId
    ? productUnitList(product).find((candidate) => candidate?.id === unitId)
    : product.primary_unit;
  return unit?.allows_fractional !== false;
};

const unitLabel = (unit: RFQUnit) =>
  unit.name ?? unit.unit_symbol ?? unit.symbol ?? String(unit.id);

type Props = {
  products: ProductOption[];
  items: RFQItem[];
  // Editing an existing row (web passes item + index); omitted for the "Add RFQ Item" form.
  item?: RFQItem | null;
  index?: number;
  onSave: (item: RFQItem) => void;
  onClose?: () => void;
};

// Port of live-repo procurement/rfqs/form/RFQItemForm.tsx.
export default function RFQItemForm({
  products,
  items,
  item = null,
  index = -1,
  onSave,
  onClose,
}: Props) {
  const { palette } = useAppTheme();
  const isEditing = index !== -1 && !!item;

  // The product option (with its unit list). Web getDefaultProduct(): an edited item whose
  // product has no unit list falls back to the item's own unit.
  const productFor = (productId: string): RFQItemProduct | undefined => {
    const option = products.find((product) => String(product.id) === productId);
    if (option) return option as RFQItemProduct;
    const product = item?.product;
    if (!isEditing || !product || String(product.id) !== productId) return undefined;
    if (product.primary_unit || product.secondary_units) return product;
    const unit = item?.measurement_unit;
    return {
      ...product,
      primary_unit: unit ? { id: unit.id, name: unit.name, unit_symbol: unit.symbol } : undefined,
      secondary_units: [],
    };
  };

  // Web getAvailableUnits(): a unit another row already uses for the same product is not offered.
  const availableUnitsFor = (product?: RFQItemProduct) => {
    if (!product) return [];
    const usedUnitIds = items
      .filter((existing, position) => !(isEditing && position === index))
      .filter((existing) => existing.product?.id === product.id)
      .map((existing) => existing.measurement_unit_id);
    return productUnitList(product).filter((unit) => !usedUnitIds.includes(unit.id));
  };

  // The chosen unit while it is still offered, otherwise the first available one.
  const unitFor = (productId: string, unitId: string) => {
    const units = availableUnitsFor(productFor(productId));
    return units.find((unit) => String(unit.id) === unitId) ?? units[0];
  };

  const { control, handleSubmit, setValue, reset } = useForm<Values>({
    resolver: yupResolver(
      yup.object({
        product_id: yup.string().required(t.item.validation.product),
        measurement_unit_id: yup.string().default(''),
        quantity: yup
          .string()
          .default('')
          .test('quantity', (value, context) => {
            const quantity = sanitizedNumber(value ?? '');
            if (!Number.isFinite(quantity) || quantity <= 0) {
              return context.createError({ message: t.item.validation.quantity });
            }
            const { product_id: productId, measurement_unit_id: unitId } = context.parent;
            const product = productFor(productId);
            const unit = unitFor(productId, unitId);
            if (!unitAllowsFractional(product, unit?.id) && !Number.isInteger(quantity)) {
              return context.createError({ message: extra.fields.wholeUnit });
            }
            return true;
          }),
        remarks: yup.string().default(''),
      })
    ),
    defaultValues: {
      product_id: String(item?.product_id ?? item?.product?.id ?? ''),
      measurement_unit_id: String(item?.measurement_unit_id ?? item?.measurement_unit?.id ?? ''),
      quantity: item?.quantity ? String(item.quantity) : '',
      remarks: item?.remarks ?? '',
    },
  });

  const [productId, unitId] = useWatch({ control, name: ['product_id', 'measurement_unit_id'] });
  const availableUnits = availableUnitsFor(productFor(productId));
  const selectedUnit = unitFor(productId, unitId);

  const save = (values: Values) => {
    const unit = unitFor(values.product_id, values.measurement_unit_id);
    const quantity = sanitizedNumber(values.quantity);
    onSave({
      product: productFor(values.product_id),
      product_id: Number(values.product_id),
      measurement_unit_id: unit?.id,
      quantity: Number.isFinite(quantity) ? quantity : 0,
      remarks: values.remarks || '',
      unit_symbol: unit?.unit_symbol || '',
      measurement_unit: unit
        ? { id: unit.id, name: unit.name, symbol: unit.symbol ?? unit.unit_symbol }
        : undefined,
    });
    if (!isEditing) {
      reset({ product_id: '', measurement_unit_id: '', quantity: '', remarks: '' });
    }
  };

  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      {!isEditing ? (
        <Text variant="titleMedium" style={[styles.heading, { color: palette.textPrimary }]}>
          {t.item.addTitle}
        </Text>
      ) : null}

      <SelectField
        control={control}
        name="product_id"
        label={t.common.product}
        icon="package-variant-closed"
        options={products.map((option) => ({
          value: String(option.id),
          label: productOptionLabel(option),
        }))}
        onSelect={(option) => {
          const first = availableUnitsFor(productFor(option.value))[0];
          setValue('measurement_unit_id', first ? String(first.id) : '');
        }}
      />

      {availableUnits.length > 0 && selectedUnit ? (
        <SelectField
          control={control}
          name="measurement_unit_id"
          label={t.common.unit}
          icon="scale-balance"
          options={availableUnits.map((unit) => ({
            value: String(unit.id),
            label: unitLabel(unit),
          }))}
        />
      ) : null}

      <TextField
        control={control}
        name="quantity"
        label={t.common.quantity}
        icon="counter"
        keyboardType="decimal-pad"
      />
      <TextField control={control} name="remarks" label={t.common.remarks} icon="text" />

      <View style={styles.actions}>
        {isEditing ? (
          <IconButton
            icon="close-box"
            iconColor={palette.error}
            accessibilityLabel={tips.cancelEdit}
            onPress={onClose}
          />
        ) : null}
        <Button
          mode="contained"
          icon={isEditing ? 'check' : 'plus'}
          onPress={() => void handleSubmit(save)()}
        >
          {isEditing ? t.common.update : t.common.add}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
  heading: { fontFamily: fonts.semiBold, textAlign: 'center', marginBottom: 8 },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
});
