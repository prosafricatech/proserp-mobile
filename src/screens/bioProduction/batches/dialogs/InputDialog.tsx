// Port of live-repo bioProduction/batches/dialogs/InputDialog.tsx: records feed, medication or
// another input issued from a store, or, with a record, corrects one made before inputs were
// daily records. Each item row shows the stock the farm holds of its product (web StockField),
// and a quantity beyond it blocks saving.
//
// Web keeps the chosen product object in each row; mobile keeps its id and looks the product up,
// so a corrected record shows its units even before the product list has loaded.

import { yupResolver } from '@hookform/resolvers/yup';
import React from 'react';
import { Controller, useFieldArray, useForm, useWatch, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, Divider, HelperText, IconButton, ProgressBar, Text } from 'react-native-paper';
import * as yup from 'yup';
import { batchesApi } from '../../../../api/modules/bioProduction/batches/services';
import type { BatchInput, BioInputType } from '../../../../api/modules/bioProduction/types';
import type {
  ProductOption,
  UnitOption,
} from '../../../../api/modules/processApproval/requisitions/services';
import TextField from '../../../../components/form/TextField';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { useProductOptions } from '../../../procurement/shared/useProcurementOptions';
import BioSelect from '../../shared/BioSelect';
import NumberField from '../../shared/NumberField';
import { nowStamp } from '../../shared/dateTime';
import { useFarmCategories } from '../../shared/useFarmCategories';
import ActionDialog, {
  FormDate,
  showFieldErrors,
  useBatchAction,
  type BatchDialogProps,
} from './ActionDialog';
import { ProductPicker, StorePicker, useRowsStock } from '../../shared/BioPickers';
import FeedGuide from './FeedGuide';

const text = dictionary.bioProduction.batches;
const dialog = text.dialogs.input;
const rounds = dictionary.bioProduction.rounds;

const INPUT_TYPES: BioInputType[] = ['feed', 'medication', 'other'];
const INVENTORY = ['Inventory'];
const NO_PRODUCTS: ProductOption[] = [];

type ItemRow = { product_id: number | null; measurement_unit_id: number | null; quantity: string };

type FormValues = {
  event_date: string;
  type: BioInputType;
  store_id: number | null;
  reason: string;
  remarks: string;
  items: ItemRow[];
};

const emptyRow = (): ItemRow => ({ product_id: null, measurement_unit_id: null, quantity: '' });

type Unit = UnitOption & { name?: string };

const unitOptions = (product?: ProductOption): Unit[] =>
  product
    ? [product.primary_unit, ...(product.secondary_units ?? [])].filter(
        (unit): unit is Unit => !!unit
      )
    : [];

const unitLabel = (unit: Unit) => unit.symbol ?? unit.name ?? unit.unit_symbol ?? '';

const schema = yup.object({
  event_date: yup.string().required(text.validation.dateRequired),
  type: yup.string().oneOf(INPUT_TYPES).required(),
  store_id: yup
    .number()
    .typeError(text.validation.storeRequired)
    .required(text.validation.storeRequired),
  reason: yup.string().nullable(),
  remarks: yup.string().nullable(),
  items: yup
    .array()
    .min(1, text.validation.itemsRequired)
    .of(
      yup.object({
        product_id: yup
          .number()
          .typeError(text.validation.productRequired)
          .required(text.validation.productRequired),
        measurement_unit_id: yup
          .number()
          .typeError(text.validation.unitOfMeasureRequired)
          .required(text.validation.unitOfMeasureRequired),
        quantity: yup
          .number()
          .typeError(text.validation.numberInvalid)
          .moreThan(0, text.validation.numberInvalid)
          .required(text.validation.numberInvalid),
      })
    ),
});

type Props = BatchDialogProps & { record?: BatchInput | null };

export default function InputDialog({ batch, record, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { data: products = NO_PRODUCTS } = useProductOptions();
  const categories = useFarmCategories(batch.farm_id);

  const {
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: record
      ? {
          event_date: record.event_date,
          type: record.type,
          store_id: record.store?.id ?? null,
          reason: record.reason ?? '',
          remarks: record.remarks ?? '',
          items: record.items.map((item) => ({
            product_id: item.product?.id ?? null,
            measurement_unit_id: item.measurement_unit?.id ?? null,
            quantity: String(item.quantity),
          })),
        }
      : {
          event_date: nowStamp(),
          type: 'feed',
          store_id: null,
          reason: '',
          remarks: '',
          items: [emptyRow()],
        },
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });

  const [type, storeId, eventDate, watchedItems = []] = useWatch({
    control,
    name: ['type', 'store_id', 'event_date', 'items'],
  });

  // What each row may issue, and the problems that follow from the quantities typed.
  const costCenterId =
    batch.farm?.cost_center?.id ??
    (batch.farm as { cost_center_id?: number } | undefined)?.cost_center_id;
  const stock = useRowsStock(
    watchedItems.map((item) => ({ productId: item.product_id, unitId: item.measurement_unit_id })),
    { storeId, costCenterId, date: eventDate }
  );

  const stockIssue = (index: number): string | undefined => {
    const item = watchedItems[index];
    // Correcting an input puts its own stock back first, so what it gave counts as available.
    const given =
      record && record.store?.id === storeId
        ? record.items
            .filter(
              (original) =>
                original.product?.id === item?.product_id &&
                original.measurement_unit?.id === item?.measurement_unit_id
            )
            .reduce((sum, original) => sum + Number(original.quantity), 0)
        : 0;
    const usable = stock[index]?.usable;
    const available = usable == null ? null : usable + given;
    if (!item || available == null || !(Number(item.quantity) > 0)) return undefined;

    // Rows for the same product in the same unit draw on the same stock.
    const others = watchedItems.reduce(
      (sum, other, j) =>
        j !== index &&
        other.product_id === item.product_id &&
        other.measurement_unit_id === item.measurement_unit_id
          ? sum + Number(other.quantity || 0)
          : sum,
      0
    );
    const remaining = available - others;

    if (Number(item.quantity) <= remaining + 1e-9) return undefined;

    // WEB-QUIRK: web fills {unit} with nothing, leaving the unit out of the message.
    return available === 0
      ? rounds.messages.noStock
      : format(rounds.messages.exceedsStock, {
          remaining: Math.max(0, remaining).toLocaleString(undefined, {
            maximumFractionDigits: 4,
          }),
          unit: '',
        });
  };
  const hasStockIssue = fields.some((_, index) => !!stockIssue(index));

  const { mutate, isPending, error, reset } = useBatchAction(
    batch.id,
    (data: FormValues) => {
      const body = {
        event_date: data.event_date,
        type: data.type,
        reason: data.reason,
        remarks: data.remarks,
        store_id: Number(data.store_id),
        items: data.items.map((item) => ({
          product_id: Number(item.product_id),
          measurement_unit_id: Number(item.measurement_unit_id),
          quantity: Number(item.quantity),
        })),
      };

      return record
        ? batchesApi.updateInput({ id: batch.id, eventId: record.id, ...body })
        : batchesApi.recordInput({ id: batch.id, ...body });
    },
    { onDone: onClose, onNotice, onFieldErrors: showFieldErrors(setError) }
  );

  const itemsMessage = errors.items?.message ?? errors.items?.root?.message;

  return (
    <ActionDialog
      title={record ? dialog.editTitle : dialog.title}
      help={dialog.help}
      loading={isPending}
      disableSubmit={hasStockIssue}
      error={error}
      onErrorDismiss={reset}
      onClose={onClose}
      onSubmit={handleSubmit((data) => mutate(data))}
    >
      {!record && type === 'feed' && batch.status !== 'closed' && !batch.end_date ? (
        <FeedGuide batch={batch} />
      ) : null}

      <Controller
        name="type"
        control={control}
        render={({ field }) => (
          <BioSelect
            required
            label={dialog.type}
            options={INPUT_TYPES.map((value) => ({ value, label: text.inputTypes[value] }))}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />
      <FormDate
        control={control}
        name="event_date"
        label={text.labels.date}
        minDate={batch.start_date}
      />
      <Controller
        name="store_id"
        control={control}
        render={({ field, fieldState }) => (
          <StorePicker
            label={dialog.store}
            value={field.value}
            onChange={field.onChange}
            saved={record?.store}
            userStoresOnly
            error={fieldState.error?.message}
          />
        )}
      />
      {type === 'medication' ? (
        <TextField control={control} name="reason" label={dialog.reason} />
      ) : null}

      {fields.map((field, index) => {
        const item = watchedItems[index];
        const product = products.find((option) => option.id === item?.product_id);
        const units = unitOptions(product);
        const symbol = units.find((unit) => unit.id === item?.measurement_unit_id)?.symbol;
        const issue = stockIssue(index);
        const usable = stock[index]?.usable ?? null;

        return (
          <View key={field.id} style={styles.item}>
            <Divider />
            <Controller
              name={`items.${index}.product_id`}
              control={control}
              render={({ field: productField, fieldState }) => (
                <ProductPicker
                  label={dialog.product}
                  allowedTypes={INVENTORY}
                  allowedCategoryIds={categories.input}
                  value={productField.value}
                  error={fieldState.error?.message}
                  onChange={(selected) => {
                    const unit =
                      selected?.primary_unit?.id ?? selected?.measurement_unit_id ?? null;
                    productField.onChange(selected?.id ?? null);
                    setValue(`items.${index}.measurement_unit_id`, unit, { shouldValidate: true });
                  }}
                />
              )}
            />
            <View style={styles.row}>
              <View style={styles.cell}>
                <Controller
                  name={`items.${index}.measurement_unit_id`}
                  control={control}
                  render={({ field: unitField, fieldState }) => (
                    <BioSelect
                      required
                      label={dialog.unit}
                      options={units.map((unit) => ({ value: unit.id, label: unitLabel(unit) }))}
                      value={unitField.value ?? ''}
                      onChange={(value) => unitField.onChange(value === '' ? null : Number(value))}
                      error={fieldState.error?.message}
                    />
                  )}
                />
              </View>
              <View style={styles.cell}>
                <Text style={[styles.label, { color: palette.textSecondary }]}>
                  {rounds.labels.available}
                </Text>
                {stock[index]?.isFetching ? (
                  <ProgressBar indeterminate color={palette.primary} style={styles.progress} />
                ) : (
                  <Text
                    style={[
                      styles.stock,
                      {
                        color:
                          usable === 0 && !!product
                            ? palette.error
                            : usable
                              ? palette.success
                              : palette.textPrimary,
                      },
                    ]}
                  >
                    {usable == null
                      ? '—'
                      : `${usable.toLocaleString(undefined, { maximumFractionDigits: 4 })}${
                          symbol ? ` ${symbol}` : ''
                        }`}
                  </Text>
                )}
              </View>
            </View>
            <View style={styles.row}>
              <View style={styles.cell}>
                <Controller
                  name={`items.${index}.quantity`}
                  control={control}
                  render={({ field: quantityField, fieldState }) => (
                    <NumberField
                      label={text.labels.quantity}
                      value={quantityField.value}
                      onChange={quantityField.onChange}
                      onBlur={quantityField.onBlur}
                      error={fieldState.error?.message ?? issue}
                    />
                  )}
                />
              </View>
              <IconButton
                icon="delete-outline"
                iconColor={palette.error}
                style={styles.remove}
                accessibilityLabel={dialog.removeItem}
                disabled={fields.length === 1}
                onPress={() => remove(index)}
              />
            </View>
          </View>
        );
      })}

      {typeof itemsMessage === 'string' ? (
        <HelperText type="error" visible>
          {itemsMessage}
        </HelperText>
      ) : null}

      <View style={styles.add}>
        <Button icon="plus" onPress={() => append(emptyRow())}>
          {dialog.addItem}
        </Button>
      </View>

      <TextField control={control} name="remarks" label={text.labels.remarks} multiline />
    </ActionDialog>
  );
}

const styles = StyleSheet.create({
  item: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  cell: { flex: 1 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  stock: { fontFamily: fonts.semiBold, fontSize: 16, paddingVertical: 14 },
  progress: { marginTop: 24 },
  // Lines the button up with the quantity input under its label.
  remove: { margin: 0, marginTop: 22, width: 44, height: 44 },
  add: { alignItems: 'flex-start' },
});
