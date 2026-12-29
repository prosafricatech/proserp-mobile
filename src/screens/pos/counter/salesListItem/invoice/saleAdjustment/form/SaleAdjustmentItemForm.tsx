import { yupResolver } from '@hookform/resolvers/yup';
import React, { useState } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button } from 'react-native-paper';
import * as yup from 'yup';
import type { MeasurementUnit } from '../../../../../../../api/modules/masters/types';
import { SelectInput, type SelectOption } from '../../../../../../../components/form/SelectField';
import { dictionary } from '../../../../../../../i18n';
import { useAppTheme } from '../../../../../../../theme/ThemeProvider';
import { AmountInput, InputField } from '../../invoiceParts';
import {
  idOrNull,
  productOptionsOf,
  type AdjustmentProduct,
  type AdjustmentSourceItem,
} from './adjustmentFormTypes';

const a = dictionary.pos.forms.counter.adjustment;
const x = dictionary.posExtra.invoices;

const schema = yup.object({
  product_id: yup.number().nullable().notRequired(),
  description: yup.string().nullable().notRequired(),
  complement_ledger_id: yup
    .number()
    .required(a.validation.complementLedgerRequired)
    .min(1, a.validation.complementLedgerInvalid)
    .typeError(a.validation.complementLedgerRequired),
  measurement_unit_id: yup
    .number()
    .required(a.validation.measurementUnitRequired)
    .typeError(a.validation.measurementUnitRequired),
  quantity: yup
    .number()
    .required(a.validation.quantityRequired)
    .typeError(a.validation.quantityNumber)
    .positive(a.validation.quantityPositive),
  rate: yup
    .number()
    .required(a.validation.rateRequired)
    .typeError(a.validation.rateNumber)
    .positive(a.validation.ratePositive),
});

type FormData = {
  product_id: number | null;
  product: AdjustmentProduct | null;
  description: string;
  complement_ledger_id: number | null;
  measurement_unit_id: number | null;
  measurement_unit?: MeasurementUnit | null;
  quantity: number;
  rate: number;
  isFromItemForm: boolean;
};

const DEFAULTS: FormData = {
  product: null,
  product_id: null,
  description: '',
  complement_ledger_id: null,
  measurement_unit_id: null,
  quantity: 0,
  rate: 0,
  isFromItemForm: true,
};

type Props = {
  items: AdjustmentSourceItem[];
  onAdd: (item: AdjustmentSourceItem) => void;
  ledgerOptions: SelectOption[];
  units: MeasurementUnit[];
  unitOptions: SelectOption[];
};

// Port of live-repo invoice/saleAdjustment/form/SaleAdjustmentItemForm.tsx: adds a line that
// is not on the invoice (or note) to the adjustment.
export default function SaleAdjustmentItemForm({
  items,
  onAdd,
  ledgerOptions,
  units,
  unitOptions,
}: Props) {
  const { palette } = useAppTheme();
  // Web reset() clears the inputs; mobile remounts them.
  const [formKey, setFormKey] = useState(0);

  const {
    control,
    setValue,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormData>({
    resolver: yupResolver(schema) as unknown as Resolver<FormData>,
    defaultValues: DEFAULTS,
  });
  const formValues = useWatch({ control }) as Partial<FormData>;

  const products = productOptionsOf(items).filter((product) => product.id !== undefined);
  const productOptions: SelectOption[] = [
    // Mobile stand-in for the Autocomplete's clear button.
    ...(formValues.product_id ? [{ value: '', label: x.common.none }] : []),
    ...products.map((product) => ({ value: String(product.id), label: product.name })),
  ];

  const updateItems = (data: FormData) => {
    const newItem: AdjustmentSourceItem = {
      product_id: data.product_id,
      product: data.product,
      description: data.description,
      complement_ledger_id: data.complement_ledger_id,
      measurement_unit: data.measurement_unit,
      // WEB-QUIRK: web reads the unit of items[-1] here (always undefined) for a line with a
      // product; the row and the payload take the picked unit from `measurement_unit`.
      measurement_unit_id: data.product_id ? undefined : data.measurement_unit_id,
      quantity: parseFloat(String(data.quantity)),
      rate: parseFloat(String(data.rate)),
      // WEB-QUIRK: an added line carries no VAT percentage.
      vat_percentage: 0,
      isFromItemForm: true,
    };
    onAdd(newItem);
    reset(DEFAULTS);
    setFormKey((key) => key + 1);
  };

  return (
    <View
      key={formKey}
      style={[styles.form, { borderColor: palette.divider, backgroundColor: palette.paper }]}
    >
      <SelectInput
        label={a.labels.product}
        options={productOptions}
        value={formValues.product_id ? String(formValues.product_id) : ''}
        error={errors.product_id?.message}
        onChange={(option) => {
          const productId = idOrNull(option.value);
          setValue('product_id', productId, { shouldValidate: true, shouldDirty: true });
          setValue('product', products.find((product) => product.id === productId) ?? null);
          if (!productId) {
            setValue('measurement_unit_id', null, { shouldValidate: true, shouldDirty: true });
          }
        }}
      />

      <InputField
        label={a.labels.description}
        value={formValues.description || ''}
        error={errors.description?.message}
        onChangeText={(description) =>
          setValue('description', description, { shouldValidate: true, shouldDirty: true })
        }
      />

      <SelectInput
        label={a.labels.complementLedger}
        options={ledgerOptions}
        value={formValues.complement_ledger_id ? String(formValues.complement_ledger_id) : ''}
        error={errors.complement_ledger_id?.message}
        onChange={(option) =>
          setValue('complement_ledger_id', Number(option.value), {
            shouldValidate: true,
            shouldDirty: true,
          })
        }
      />

      <SelectInput
        label={a.labels.unit}
        options={unitOptions}
        value={formValues.measurement_unit_id ? String(formValues.measurement_unit_id) : ''}
        error={errors.measurement_unit_id?.message}
        onChange={(option) => {
          const unitId = Number(option.value);
          setValue('measurement_unit', units.find((unit) => Number(unit.id) === unitId) ?? null);
          setValue('measurement_unit_id', unitId, { shouldValidate: true, shouldDirty: true });
        }}
      />

      <View style={styles.amounts}>
        <View style={styles.amount}>
          <AmountInput
            label={a.labels.quantity}
            value={formValues.quantity}
            blankZero
            error={errors.quantity?.message}
            onChange={(quantity) =>
              setValue('quantity', quantity, { shouldValidate: true, shouldDirty: true })
            }
          />
        </View>
        <View style={styles.amount}>
          <AmountInput
            label={a.labels.rate}
            value={formValues.rate}
            blankZero
            error={errors.rate?.message}
            onChange={(rate) => setValue('rate', rate, { shouldValidate: true, shouldDirty: true })}
          />
        </View>
      </View>

      {/* Add Button */}
      <View style={styles.actions}>
        <Button mode="contained" onPress={() => void handleSubmit(updateItems)()}>
          {a.buttons.add}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
  amounts: { flexDirection: 'row', gap: 8 },
  amount: { flex: 1 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8 },
});
