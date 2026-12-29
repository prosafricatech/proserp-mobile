// Port of live-repo bioProduction/batches/dialogs/HarvestDialog.tsx: moves animals out of the
// batch into stock as a product, or, with a record, corrects the latest harvest. Blocked while
// abnormal mortality is waiting to be written off.

import { yupResolver } from '@hookform/resolvers/yup';
import React from 'react';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import * as yup from 'yup';
import { batchesApi } from '../../../../api/modules/bioProduction/batches/services';
import type { BatchHarvest } from '../../../../api/modules/bioProduction/types';
import TextField from '../../../../components/form/TextField';
import { dictionary, format } from '../../../../i18n';
import InlineAlert from '../../../../components/common/InlineAlert';
import { FormNumber } from '../../shared/NumberField';
import { animalText } from '../../shared/animalText';
import { nowStamp } from '../../shared/dateTime';
import { useFarmCategories } from '../../shared/useFarmCategories';
import { useSpeciesProducts } from '../../shared/useSpeciesProducts';
import ActionDialog, {
  FormDate,
  showFieldErrors,
  useBatchAction,
  type BatchDialogProps,
} from './ActionDialog';
import { ProductPicker, StorePicker } from '../../shared/BioPickers';
import { useWriteOffPreview } from './WriteOffDialog';

const text = dictionary.bioProduction.batches;
const dialog = text.dialogs.harvest;

const INVENTORY = ['Inventory'];

type FormValues = {
  harvest_date: string;
  quantity: string;
  product_id: number | null;
  store_id: number | null;
  product_quantity: string;
  remarks: string;
};

type Props = BatchDialogProps & { record?: BatchHarvest | null };

export default function HarvestDialog({ batch, record = null, onClose, onNotice }: Props) {
  const animals = batch.species_template?.count_label;
  const categories = useFarmCategories(batch.farm_id);
  const speciesProducts = useSpeciesProducts(batch.species_template_id);
  // Taking the harvest back first returns its animals to the batch.
  const available = batch.current_quantity + (record?.quantity ?? 0);
  const { data: preview } = useWriteOffPreview(batch.id, true);
  const blocked = (preview?.quantity ?? 0) > 0;

  const schema = yup.object({
    harvest_date: yup.string().required(text.validation.dateRequired),
    quantity: yup
      .number()
      .typeError(text.validation.quantityRequired)
      .integer(text.validation.quantityRequired)
      .min(1, text.validation.quantityRequired)
      .max(available, text.validation.tooMany)
      .required(text.validation.quantityRequired),
    product_id: yup
      .number()
      .typeError(text.validation.productRequired)
      .required(text.validation.productRequired),
    store_id: yup
      .number()
      .typeError(text.validation.storeRequired)
      .required(text.validation.storeRequired),
    product_quantity: yup
      .number()
      .typeError(text.validation.numberInvalid)
      .moreThan(0, text.validation.numberInvalid)
      .required(text.validation.numberInvalid),
    remarks: yup.string().nullable(),
  });

  const { control, handleSubmit, setError } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: record
      ? {
          harvest_date: record.harvest_date,
          quantity: String(record.quantity),
          product_id: record.product_id,
          store_id: record.store_id,
          product_quantity: String(Number(record.product_quantity)),
          remarks: record.remarks ?? '',
        }
      : {
          harvest_date: nowStamp(),
          quantity: '',
          product_id: null,
          store_id: null,
          product_quantity: '',
          remarks: '',
        },
  });

  const { mutate, isPending, error, reset } = useBatchAction(
    batch.id,
    (data: FormValues) => {
      const body = {
        harvest_date: data.harvest_date,
        quantity: Number(data.quantity),
        product_id: Number(data.product_id),
        store_id: Number(data.store_id),
        product_quantity: Number(data.product_quantity),
        remarks: data.remarks,
      };

      return record
        ? batchesApi.updateHarvest({ id: batch.id, harvestId: record.id, ...body })
        : batchesApi.harvest({ id: batch.id, ...body });
    },
    { onDone: onClose, onNotice, onFieldErrors: showFieldErrors(setError) }
  );

  return (
    <ActionDialog
      title={record ? dialog.editTitle : dialog.title}
      help={animalText(dialog.help, animals)}
      loading={isPending}
      disableSubmit={blocked}
      error={error}
      onErrorDismiss={reset}
      onClose={onClose}
      onSubmit={handleSubmit((data) => mutate(data))}
    >
      {blocked ? <InlineAlert severity="warning">{dialog.blocked}</InlineAlert> : null}
      <FormDate
        control={control}
        name="harvest_date"
        label={text.labels.date}
        minDate={batch.start_date}
      />
      <FormNumber
        control={control}
        name="quantity"
        integer
        label={format(text.mobile.harvestMax, {
          label: animalText(dialog.fish, animals),
          count: available.toLocaleString(),
        })}
      />
      <Controller
        name="product_id"
        control={control}
        render={({ field, fieldState }) => (
          <ProductPicker
            label={dialog.product}
            allowedTypes={INVENTORY}
            allowedCategoryIds={categories.output}
            requiredProducts={speciesProducts}
            value={field.value}
            error={fieldState.error?.message}
            onChange={(product) => field.onChange(product?.id ?? null)}
          />
        )}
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
            error={fieldState.error?.message}
          />
        )}
      />
      <FormNumber control={control} name="product_quantity" label={dialog.weight} />
      <TextField control={control} name="remarks" label={text.labels.remarks} multiline />
    </ActionDialog>
  );
}
