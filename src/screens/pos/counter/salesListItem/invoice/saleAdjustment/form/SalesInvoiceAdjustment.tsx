import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { Controller, useForm, useWatch, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage } from '../../../../../../../api/client';
import {
  posSaleAdjustmentsApi,
  type AdjustmentPayload,
} from '../../../../../../../api/modules/pos/sales/adjustments/services';
import { useAuth } from '../../../../../../../auth/AuthProvider';
import { applyServerErrors } from '../../../../../../../auth/serverErrors';
import DateTimeInput from '../../../../../../../components/form/DateTimeInput';
import { SelectInput, type SelectOption } from '../../../../../../../components/form/SelectField';
import TextField from '../../../../../../../components/form/TextField';
import { dictionary, format } from '../../../../../../../i18n';
import { useLedgerOptions } from '../../../../../../accounts/ledgers/forms/useLedgerOptions';
import { InvoiceDialogLayout } from '../../InvoiceDialogShell';
import { InputField, SummaryCard } from '../../invoiceParts';
import {
  currencyAmount,
  unitLabel,
  useInvalidateSaleDocuments,
  useInvoiceKeys,
  useMeasurementUnits,
} from '../../invoiceQueries';
import {
  unitOf,
  type AdjustmentFormSource,
  type AdjustmentFormValues,
  type AdjustmentRowValues,
  type AdjustmentSourceItem,
} from './adjustmentFormTypes';
import SaleAdjustmentItemForm from './SaleAdjustmentItemForm';
import SaleAdjustmentItemRow from './SaleAdjustmentItemRow';

const a = dictionary.pos.forms.counter.adjustment;
const x = dictionary.posExtra.invoices;

// WEB-QUIRK: every line is validated, the unchecked ones included, so an unchecked invoice line
// without a complement ledger (or with a zero rate) blocks the submit.
const schema = yup.object({
  transaction_date: yup
    .string()
    .required(a.validation.invoiceDateRequired)
    .typeError(a.validation.invoiceDateRequired),
  note_type: yup
    .string()
    .required(a.validation.noteTypeRequired)
    .typeError(a.validation.noteTypeRequired),
  narration: yup
    .string()
    .required(a.validation.narrationRequired)
    .typeError(a.validation.narrationRequired),
  items: yup.array().of(
    yup
      .object({
        complement_ledger_id: yup
          .number()
          .required(a.validation.complementLedgerRequired)
          .min(1, a.validation.complementLedgerInvalid)
          .typeError(a.validation.complementLedgerRequired),
        measurement_unit_id: yup
          .number()
          .nullable()
          .when(['product_id', 'description'], {
            is: (productId: number | null, description: string) => !productId && !!description,
            then: (rule) =>
              rule
                .required(a.validation.measurementUnitRequired)
                .typeError(a.validation.measurementUnitRequired),
            otherwise: (rule) => rule.notRequired().nullable(),
          }),
        product_id: yup.number().nullable().notRequired(),
        quantity: yup
          .number()
          .required(a.validation.quantityRequired)
          .typeError(a.validation.quantityNumber)
          .positive(a.validation.quantityPositive)
          .typeError(a.validation.quantityRequired),
        rate: yup
          .number()
          .required(a.validation.rateRequired)
          .typeError(a.validation.rateNumber)
          .positive(a.validation.ratePositive)
          .typeError(a.validation.rateRequired),
        description: yup.string().nullable().notRequired(),
        isSelected: yup.boolean().required(),
      })
      .test(
        'product-or-description',
        a.validation.productOrDescription,
        (value) => !!(value.product_id || value.description)
      )
  ),
});

const adjustmentResolver = yupResolver(schema) as unknown as Resolver<AdjustmentFormValues>;

type Props = {
  invoiceData: AdjustmentFormSource;
  isEdit?: boolean;
  // The sale whose tabs list the note; unknown when opened from the accounts transactions.
  saleId?: number;
  onClose: () => void;
  onSaved: (message: string) => void;
};

// Port of live-repo invoice/saleAdjustment/form/SalesInvoiceAdjustment.tsx: a debit or credit
// note for an invoice, or the edit of one. Rendered inside a dialog frame.
export default function SalesInvoiceAdjustment({
  invoiceData,
  isEdit,
  saleId,
  onClose,
  onSaved,
}: Props) {
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const keys = useInvoiceKeys();
  const invalidate = useInvalidateSaleDocuments();
  const [notice, setNotice] = useState('');
  const [saleItems, setSaleItems] = useState<AdjustmentSourceItem[]>(() => invoiceData.items ?? []);
  const currencyCode = invoiceData.currency?.code;
  const vatRegistered = !!organization?.settings?.vat_registered;

  const noteTypeOptions: SelectOption[] = [
    { value: 'debit', label: a.noteTypes.debit },
    { value: 'credit', label: a.noteTypes.credit },
  ];

  // ---------- pickers ----------
  // Web LedgerSelect without allowedGroups (every ledger) and MeasurementSelector.
  const ledgerOptions = useLedgerOptions([], true);
  const unitsQuery = useMeasurementUnits();
  const units = useMemo(() => unitsQuery.data ?? [], [unitsQuery.data]);
  const unitOptions = useMemo(
    () => units.map((unit) => ({ value: String(unit.id), label: unitLabel(unit) })),
    [units]
  );

  // ---------- form ----------
  const {
    control,
    handleSubmit,
    setValue,
    getValues,
    setError,
    formState: { errors },
  } = useForm<AdjustmentFormValues>({
    resolver: adjustmentResolver,
    defaultValues: {
      id: isEdit ? invoiceData.id : undefined,
      narration: isEdit ? (invoiceData.narration ?? '') : '',
      transaction_date: (isEdit ? dayjs(invoiceData.transaction_date) : dayjs()).toISOString(),
      note_type: invoiceData.note_type || '',
      currency_id: invoiceData.currency?.id || 1,
      corresponding_to: 'CustomerInvoice',
      corresponding_id: isEdit ? invoiceData.corresponding_id : invoiceData.id,
      stakeholder_id: invoiceData.stakeholder?.id,
      cost_center_ids: invoiceData.cost_centers?.map((costCenter) => costCenter.id) || [],
      items: (invoiceData.items ?? []).map((item) => ({
        product_id: item.product?.id || null,
        measurement_unit_id: unitOf(item)?.id ? Number(unitOf(item)?.id) : null,
        vat_percentage: item.vat_percentage || 0,
        quantity: item.quantity,
        rate: item.rate,
        description: item.description || '',
        complement_ledger_id: isEdit
          ? (item.complement_ledger_id ?? null)
          : item.product?.category?.income_ledger_id || null,
        isSelected: !!isEdit || !!item.isSelected,
      })),
    },
  });
  const rows = useWatch({ control, name: 'items' }) ?? [];
  const selectedNoteType = useWatch({ control, name: 'note_type' });

  const updateRow = (index: number, patch: Partial<AdjustmentRowValues>) =>
    setValue(
      `items.${index}`,
      { ...getValues(`items.${index}`), ...patch },
      { shouldValidate: true, shouldDirty: true }
    );

  // Web SaleAdjustmentItemForm appends the line; its row then starts checked with the values
  // the line was added with.
  const addItem = (newItem: AdjustmentSourceItem) => {
    setSaleItems((previous) => [...previous, newItem]);
    const unit = unitOf(newItem);
    setValue(
      'items',
      [
        ...(getValues('items') ?? []),
        {
          isSelected: true,
          product_id: newItem.product?.id || newItem.product_id || null,
          description: newItem.description || '',
          complement_ledger_id:
            newItem.complement_ledger_id || newItem.product?.category?.income_ledger_id || null,
          measurement_unit_id: unit?.id ? Number(unit.id) : null,
          quantity: newItem.quantity,
          rate: newItem.rate,
        },
      ],
      { shouldDirty: true }
    );
  };

  // ---------- amounts ----------
  const totalAmount = saleItems.reduce((total, _item, index) => {
    const row = rows[index];
    if (!row?.isSelected) return total;
    const quantity = parseFloat(String(row.quantity)) || 0;
    const rate = parseFloat(String(row.rate)) || 0;
    return total + quantity * rate;
  }, 0);

  // WEB-QUIRK: the VAT reduce indexes the form rows by the position in the filtered list, so
  // with an unchecked or VAT-exempt line before a checked one it reads another row's quantity
  // and rate.
  const vatableAmount = saleItems
    .filter((item, index) => rows[index]?.isSelected && Number(item.product?.vat_exempted) !== 1)
    .reduce((sum, item, index) => {
      const quantity = parseFloat(String(rows[index]?.quantity)) || 0;
      const rate = parseFloat(String(rows[index]?.rate)) || 0;
      const vatPercentage = item.vat_percentage || 0;
      return sum + (quantity * rate * vatPercentage) / 100;
    }, 0);

  // ---------- mutation ----------
  const saveAdjustment = useMutation({
    mutationFn: (payload: AdjustmentPayload) =>
      isEdit && payload.id
        ? posSaleAdjustmentsApi.update({ ...payload, id: payload.id })
        : posSaleAdjustmentsApi.create(payload),
    onSuccess: (data) => {
      invalidate({
        saleId,
        invoices: true,
        adjustments: true,
        transactions: true,
        extra: isEdit ? [keys.adjustment(invoiceData.note_type ?? '', invoiceData.id)] : [],
      });
      onSaved(data?.message ?? '');
      onClose();
    },
    onError: (error) => {
      if (!applyServerErrors(error, setError, ['transaction_date', 'note_type', 'narration'])) {
        setNotice(getErrorMessage(error, x.common.somethingWentWrong));
      }
    },
  });

  const onSubmit = (data: AdjustmentFormValues) => {
    const selectedItems = data.items
      .map((item, index) => ({ ...item, index }))
      .filter((item) => item.isSelected);

    saveAdjustment.mutate({
      id: data.id,
      narration: data.narration,
      transaction_date: data.transaction_date,
      note_type: data.note_type,
      currency_id: data.currency_id,
      corresponding_to: data.corresponding_to,
      corresponding_id: data.corresponding_id,
      stakeholder_id: data.stakeholder_id,
      cost_center_ids: data.cost_center_ids,
      items: selectedItems.map((item) => ({
        // WEB-QUIRK: when creating, this is the id of the invoice line the note line came from.
        id: saleItems[item.index]?.id,
        complement_ledger_id: item.complement_ledger_id,
        product_id: item.product_id,
        // WEB-QUIRK: a line with a product keeps its source line's unit, whatever unit is picked.
        measurement_unit_id: item.product_id
          ? unitOf(saleItems[item.index])?.id
          : item.measurement_unit_id,
        quantity: parseFloat(String(item.quantity)),
        rate: parseFloat(String(item.rate)),
        vat_percentage: saleItems[item.index]?.vat_percentage,
        description: item.description,
      })),
    });
  };

  // ---------- header ----------
  const invoiceNo = invoiceData.invoiceNo ?? '';
  let headerText: string;
  if (invoiceData.voucherNo) {
    headerText = format(a.title.edit, { voucherNo: invoiceData.voucherNo });
  } else if (selectedNoteType === 'debit') {
    headerText = format(a.title.debit, { invoiceNo });
  } else if (selectedNoteType === 'credit') {
    headerText = format(a.title.credit, { invoiceNo });
  } else {
    headerText = format(a.title.note, { invoiceNo });
  }

  const noSelectedItems = rows.filter((row) => row?.isSelected).length === 0;

  return (
    <InvoiceDialogLayout
      title={headerText}
      onDismiss={onClose}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      footer={
        <>
          <Button onPress={onClose}>{a.buttons.cancel}</Button>
          <Button
            mode="contained"
            loading={saveAdjustment.isPending}
            disabled={saveAdjustment.isPending || noSelectedItems}
            onPress={() =>
              void handleSubmit(onSubmit, () => setNotice(a.messages.fixValidationErrors))()
            }
          >
            {a.buttons.submit}
          </Button>
        </>
      }
    >
      <View style={styles.fields}>
        {/* Note Date */}
        <Controller
          control={control}
          name="transaction_date"
          render={({ field, fieldState }) => (
            <DateTimeInput
              label={a.labels.noteDate}
              value={field.value || null}
              minDate={organization?.recording_start_date}
              onChange={(value) =>
                setValue('transaction_date', value ?? '', {
                  shouldValidate: true,
                  shouldDirty: true,
                })
              }
              error={fieldState.error?.message}
            />
          )}
        />

        {/* Note Type (fixed once the note exists) */}
        {isEdit ? (
          <InputField
            label={a.labels.noteType}
            value={noteTypeOptions.find((option) => option.value === selectedNoteType)?.label ?? ''}
            onChangeText={() => undefined}
            disabled
          />
        ) : (
          <SelectInput
            label={a.labels.noteType}
            options={noteTypeOptions}
            value={selectedNoteType ?? ''}
            error={errors.note_type?.message}
            onChange={(option) =>
              setValue('note_type', option.value, { shouldValidate: true, shouldDirty: true })
            }
          />
        )}

        {/* Narration */}
        <TextField
          control={control}
          name="narration"
          label={a.labels.narration}
          multiline
          numberOfLines={2}
        />

        {/* Summary */}
        <SummaryCard
          title={a.labels.summary}
          lines={[
            {
              key: 'total',
              label: a.labels.total,
              value: currencyAmount(totalAmount, currencyCode),
            },
            ...(vatRegistered
              ? [
                  {
                    key: 'vat',
                    label: a.labels.vatAmount,
                    value: currencyAmount(vatableAmount, currencyCode),
                  },
                  {
                    key: 'grandTotal',
                    label: a.labels.grandTotal,
                    value: currencyAmount(totalAmount + vatableAmount, currencyCode),
                  },
                ]
              : []),
          ]}
        />
      </View>

      <SaleAdjustmentItemForm
        items={saleItems}
        onAdd={addItem}
        ledgerOptions={ledgerOptions}
        units={units}
        unitOptions={unitOptions}
      />

      {saleItems.map((item, index) => (
        <SaleAdjustmentItemRow
          key={index}
          index={index}
          item={item}
          items={saleItems}
          row={rows[index]}
          updateRow={(patch) => updateRow(index, patch)}
          errors={errors.items?.[index]}
          ledgerOptions={ledgerOptions}
          unitOptions={unitOptions}
        />
      ))}
    </InvoiceDialogLayout>
  );
}

const styles = StyleSheet.create({
  fields: { gap: 4 },
});
