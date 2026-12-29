import { yupResolver } from '@hookform/resolvers/yup';
import React, { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, Checkbox, Text, TextInput } from 'react-native-paper';
import * as yup from 'yup';
import type {
  ProductOption,
  RequisitionItem,
} from '../../../../api/modules/processApproval/requisitions/services';
import { useAuth } from '../../../../auth/AuthProvider';
import SelectField from '../../../../components/form/SelectField';
import TextField from '../../../../components/form/TextField';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { formatAmount, productUnits, toNumber, unitAllowsFractional } from './itemMath';

const t = dictionary.processApproval.form;

type Values = {
  product_id: string;
  measurement_unit_id: string;
  quantity: string;
  rate: string;
  remarks: string;
};

// Quantity is only enforced for Inventory products, like web.
const productItemSchema = (productById: (id: string) => ProductOption | undefined) =>
  yup.object({
    product_id: yup.string().required(t.productItem.validation.product),
    measurement_unit_id: yup.string().default(''),
    // Quantity is only enforced for Inventory products, like web.
    quantity: yup
      .string()
      .default('')
      .test('quantity', function (value) {
        const product = productById(this.parent.product_id);
        if (product?.type !== 'Inventory') return true;
        if (!value?.trim()) return this.createError({ message: t.productItem.validation.quantity });
        const quantity = toNumber(value);
        if (quantity <= 0) {
          return this.createError({ message: t.productItem.validation.quantityPositive });
        }
        const unitId = Number(this.parent.measurement_unit_id) || null;
        if (!unitAllowsFractional(product, unitId) && !Number.isInteger(quantity)) {
          return this.createError({ message: t.extra.wholeUnitProduct });
        }
        return true;
      }),
    rate: yup.string().default(''),
    remarks: yup.string().default(''),
  });

type Props = {
  products: ProductOption[];
  item?: RequisitionItem | null; // editing an existing row
  defaultVatPercentage?: number; // web keeps the last item's VAT choice for the next one
  onSave: (item: RequisitionItem) => void;
  onClose?: () => void;
};

// Port of live-repo RequisitionProductItemForm.tsx (adding or editing one product line).
export default function RequisitionProductItemForm({
  products,
  item,
  defaultVatPercentage = 0,
  onSave,
  onClose,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationVat = Number(authOrganization?.organization.settings?.vat_percentage ?? 0);
  const [vatPercentage, setVatPercentage] = useState(item?.vat_percentage ?? defaultVatPercentage);
  // While the user types the VAT-inclusive price we show their text; otherwise it's derived.
  const [inclusiveText, setInclusiveText] = useState<string | null>(null);

  const productById = (id: string) => products.find((product) => String(product.id) === id);

  const schema = productItemSchema(productById);

  const { control, handleSubmit, setValue, reset } = useForm<Values>({
    resolver: yupResolver(schema),
    defaultValues: {
      product_id: item?.product_id ? String(item.product_id) : '',
      measurement_unit_id: String(item?.measurement_unit_id ?? item?.measurement_unit?.id ?? ''),
      quantity: item?.quantity != null ? String(item.quantity) : '',
      rate: item?.rate != null ? String(Math.round(item.rate * 100000) / 100000) : '',
      remarks: item?.remarks ?? '',
    },
  });

  const [productId, quantity, rate] = useWatch({
    control,
    name: ['product_id', 'quantity', 'rate'],
  });
  const product = productById(productId);
  const units = productUnits(product);
  const vatFactor = vatPercentage * 0.01;
  const amount = toNumber(quantity) * toNumber(rate) * (1 + vatFactor);

  const save = (values: Values) => {
    const unit = units.find((candidate) => String(candidate.id) === values.measurement_unit_id);
    const lineRate = toNumber(values.rate);
    onSave({
      ...item,
      product_id: Number(values.product_id),
      product,
      measurement_unit_id: values.measurement_unit_id
        ? Number(values.measurement_unit_id)
        : undefined,
      unit_symbol: unit?.unit_symbol ?? unit?.symbol,
      conversion_factor: unit?.conversion_factor ?? item?.conversion_factor ?? 1,
      quantity: toNumber(values.quantity),
      rate: lineRate,
      vat_percentage: vatPercentage,
      product_item_vat: lineRate * vatFactor,
      amount: toNumber(values.quantity) * lineRate * (1 + vatFactor),
      remarks: values.remarks,
    });
    if (!item) {
      reset({ product_id: '', measurement_unit_id: '', quantity: '', rate: '', remarks: '' });
      setInclusiveText(null);
    }
  };

  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <SelectField
        control={control}
        name="product_id"
        label={t.common.product}
        icon="package-variant-closed"
        options={products.map((option) => ({ value: String(option.id), label: option.name }))}
        onSelect={(option) => {
          const selected = productById(option.value);
          const primaryUnitId = selected?.primary_unit?.id ?? selected?.measurement_unit_id;
          setValue('measurement_unit_id', primaryUnitId ? String(primaryUnitId) : '');
        }}
      />

      {product && units.length ? (
        <SelectField
          control={control}
          name="measurement_unit_id"
          label={t.common.unit}
          icon="scale-balance"
          options={units.map((unit) => ({
            value: String(unit.id),
            label: unit.unit_symbol ?? unit.symbol ?? String(unit.id),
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

      <View style={styles.vatRow}>
        <Checkbox.Item
          label={t.extra.vat}
          status={vatPercentage > 0 ? 'checked' : 'unchecked'}
          onPress={() => setVatPercentage(vatPercentage > 0 ? 0 : organizationVat)}
          position="leading"
          style={styles.checkbox}
        />
      </View>

      <TextField
        control={control}
        name="rate"
        label={t.common.price}
        icon="cash"
        keyboardType="decimal-pad"
      />

      {vatFactor ? (
        <View>
          <Text style={[styles.label, { color: palette.textSecondary }]}>
            {t.productItem.priceVatInclusive}
          </Text>
          <TextInput
            mode="outlined"
            keyboardType="decimal-pad"
            outlineStyle={styles.outline}
            outlineColor={palette.divider}
            style={{ backgroundColor: palette.paper }}
            value={
              inclusiveText ??
              String(Math.round(toNumber(rate) * (1 + vatFactor) * 100000) / 100000)
            }
            onChangeText={(text) => {
              setInclusiveText(text);
              setValue('rate', String(toNumber(text) / (1 + vatFactor)));
            }}
            onBlur={() => setInclusiveText(null)}
          />
        </View>
      ) : null}

      <View style={styles.amountRow}>
        <Text style={{ color: palette.textSecondary }}>{t.common.amount}</Text>
        <Text style={[styles.amount, { color: palette.textPrimary }]}>{formatAmount(amount)}</Text>
      </View>

      <TextField control={control} name="remarks" label={t.common.remarks} icon="text" />

      <View style={styles.actions}>
        {onClose ? <Button onPress={onClose}>{t.ledgerItem.closeEdit}</Button> : null}
        <Button
          mode="contained"
          icon={item ? 'check' : 'plus'}
          onPress={() => void handleSubmit(save)()}
        >
          {item ? t.common.done : t.common.add}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
  vatRow: { flexDirection: 'row' },
  checkbox: { paddingHorizontal: 0 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
  amountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  amount: { fontFamily: fonts.semiBold, fontSize: 16 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 4 },
});
