import React from 'react';
import type { FieldError, FieldErrorsImpl, Merge } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Checkbox, Text } from 'react-native-paper';
import { SelectInput, type SelectOption } from '../../../../../../../components/form/SelectField';
import { dictionary, format } from '../../../../../../../i18n';
import { fonts } from '../../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../../theme/ThemeProvider';
import { AmountInput, Figure, InputField } from '../../invoiceParts';
import {
  idOrNull,
  productOptionsOf,
  unitOf,
  type AdjustmentRowValues,
  type AdjustmentSourceItem,
} from './adjustmentFormTypes';

const a = dictionary.pos.forms.counter.adjustment;
const x = dictionary.posExtra.invoices;
const tips = dictionary.tooltips;

export type AdjustmentRowErrors =
  Merge<FieldError, FieldErrorsImpl<AdjustmentRowValues>> | undefined;

type Props = {
  index: number;
  // The line this row adjusts, and every line (the product choices).
  item: AdjustmentSourceItem;
  items: AdjustmentSourceItem[];
  row?: AdjustmentRowValues;
  // Web setFormValue(field, value) with shouldValidate: the parent merges and validates the row.
  updateRow: (patch: Partial<AdjustmentRowValues>) => void;
  errors?: AdjustmentRowErrors;
  ledgerOptions: SelectOption[];
  unitOptions: SelectOption[];
};

// Port of live-repo invoice/saleAdjustment/form/SaleAdjustmentItemRow.tsx: a checked line is
// edited in place, an unchecked line shows the source values.
export default function SaleAdjustmentItemRow({
  index,
  item,
  items,
  row,
  updateRow,
  errors,
  ledgerOptions,
  unitOptions,
}: Props) {
  const { palette } = useAppTheme();
  const isChecked = !!row?.isSelected;
  const unit = unitOf(item);

  const productOptions: SelectOption[] = [
    // Mobile stand-in for the Autocomplete's clear button.
    ...(row?.product_id ? [{ value: '', label: x.common.none }] : []),
    ...productOptionsOf(items)
      .filter((product) => product.id !== undefined)
      .map((product) => ({ value: String(product.id), label: product.name })),
  ];

  // The values web takes from the line whenever it is checked or unchecked.
  const lineValues = (): Partial<AdjustmentRowValues> => ({
    product_id: item.product?.id || item.product_id || null,
    description: item.description || '',
    complement_ledger_id:
      item.complement_ledger_id || item.product?.category?.income_ledger_id || null,
    measurement_unit_id: unit?.id ? Number(unit.id) : null,
  });

  const handleCheckboxChange = () => {
    if (!isChecked) {
      // clear for editing
      updateRow({ isSelected: true, ...lineValues(), quantity: '', rate: item.rate });
    } else {
      // restore defaults
      updateRow({
        isSelected: false,
        ...lineValues(),
        quantity: item.quantity || 0,
        rate: item.rate || 0,
      });
    }
  };

  // Mobile: web shows no message on an unchecked line, although every line is validated
  // (see SalesInvoiceAdjustment), so the reason a submit does nothing stays visible here.
  const uncheckedErrors = Array.from(
    new Set(
      [
        errors?.message,
        errors?.product_id?.message,
        errors?.description?.message,
        errors?.complement_ledger_id?.message,
        errors?.measurement_unit_id?.message,
        errors?.quantity?.message,
        errors?.rate?.message,
      ].filter((message): message is string => !!message)
    )
  );

  return (
    <View style={[styles.row, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <Checkbox.Item
        label={`${index + 1}.`}
        status={isChecked ? 'checked' : 'unchecked'}
        mode="android"
        position="leading"
        accessibilityLabel={format(x.adjustments.selectLine, { index: index + 1 })}
        labelStyle={[styles.checkboxLabel, { color: palette.textPrimary }]}
        style={styles.checkbox}
        onPress={handleCheckboxChange}
      />

      {isChecked && row ? (
        <View style={styles.fields}>
          <SelectInput
            label={a.labels.product}
            options={productOptions}
            value={row.product_id ? String(row.product_id) : ''}
            error={errors?.product_id?.message}
            onChange={(option) => updateRow({ product_id: idOrNull(option.value) })}
          />
          <InputField
            label={a.labels.description}
            value={row.description || ''}
            error={errors?.description?.message}
            onChangeText={(description) => updateRow({ description })}
          />
          <SelectInput
            label={a.labels.complementLedger}
            options={ledgerOptions}
            value={row.complement_ledger_id ? String(row.complement_ledger_id) : ''}
            error={errors?.complement_ledger_id?.message}
            onChange={(option) => updateRow({ complement_ledger_id: Number(option.value) })}
          />
          <SelectInput
            label={a.labels.unit}
            options={unitOptions}
            value={row.measurement_unit_id ? String(row.measurement_unit_id) : ''}
            error={errors?.measurement_unit_id?.message}
            onChange={(option) => updateRow({ measurement_unit_id: Number(option.value) })}
          />
          <View style={styles.amounts}>
            <View style={styles.amount}>
              <AmountInput
                label={a.labels.quantity}
                value={row.quantity}
                error={errors?.quantity?.message}
                onChange={(quantity) => updateRow({ quantity })}
              />
            </View>
            <View style={styles.amount}>
              <AmountInput
                label={a.labels.rate}
                value={row.rate}
                error={errors?.rate?.message}
                onChange={(rate) => updateRow({ rate })}
              />
            </View>
          </View>
          {errors?.message ? (
            <Text style={[styles.rowError, { color: palette.error }]}>{errors.message}</Text>
          ) : null}
        </View>
      ) : (
        <View style={styles.fields}>
          <Text
            style={[styles.product, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.product}: ${item.product?.name ?? ''}`}
          >
            {item.product?.name}
          </Text>
          {item.description ? (
            <Text
              style={{ color: palette.textSecondary }}
              accessibilityLabel={`${tips.description}: ${item.description}`}
            >
              {item.description}
            </Text>
          ) : null}
          <Text style={{ color: palette.textPrimary }}>
            {
              ledgerOptions.find(
                (ledger) =>
                  ledger.value ===
                  String(item.product?.category?.income_ledger_id || item.complement_ledger_id)
              )?.label
            }
          </Text>
          <View style={styles.figures}>
            <Figure
              label={tips.quantity}
              value={`${(item.quantity || 0).toLocaleString()} ${unit?.symbol || ''}`}
            />
            <Figure label={tips.rate} value={(item.rate || 0).toLocaleString()} align="center" />
            <Figure
              label={tips.amount}
              value={(Number(item.quantity) * Number(item.rate) || 0).toLocaleString()}
              align="right"
            />
          </View>
          {uncheckedErrors.map((message) => (
            <Text key={message} style={[styles.rowError, { color: palette.error }]}>
              {message}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingBottom: 10 },
  checkbox: { paddingHorizontal: 0, paddingVertical: 4 },
  checkboxLabel: { textAlign: 'left', fontFamily: fonts.semiBold },
  fields: { gap: 4 },
  product: { fontFamily: fonts.semiBold },
  amounts: { flexDirection: 'row', gap: 8 },
  amount: { flex: 1 },
  figures: { flexDirection: 'row', gap: 8, marginTop: 4 },
  rowError: { textAlign: 'center', fontFamily: fonts.semiBold },
});
