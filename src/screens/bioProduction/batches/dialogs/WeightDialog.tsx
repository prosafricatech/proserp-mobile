// Port of live-repo bioProduction/batches/dialogs/WeightDialog.tsx: records a weight sample,
// with the weight check (what the typed weight does to the feed projection) beside the weight.

import { yupResolver } from '@hookform/resolvers/yup';
import React from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import * as yup from 'yup';
import { batchesApi } from '../../../../api/modules/bioProduction/batches/services';
import TextField from '../../../../components/form/TextField';
import { dictionary } from '../../../../i18n';
import { FormNumber } from '../../shared/NumberField';
import WeightCheckHint from '../../shared/WeightCheckHint';
import { animalText } from '../../shared/animalText';
import { nowStamp } from '../../shared/dateTime';
import { toGrams, withUnit } from '../../shared/weightUnit';
import ActionDialog, {
  FormDate,
  HintRow,
  showFieldErrors,
  useBatchAction,
  type BatchDialogProps,
} from './ActionDialog';

const text = dictionary.bioProduction.batches;
const dialog = text.dialogs.weight;

type FormValues = {
  sample_date: string;
  sample_size: string;
  average_weight_g: string;
  remarks: string;
};

export default function WeightDialog({ batch, onClose, onNotice }: BatchDialogProps) {
  const animals = batch.species_template?.count_label;
  const unit = batch.species_template?.weight_unit;

  const schema = yup.object({
    sample_date: yup.string().required(text.validation.dateRequired),
    sample_size: yup
      .number()
      .typeError(text.validation.quantityRequired)
      .integer(text.validation.quantityRequired)
      .min(1, text.validation.quantityRequired)
      .max(batch.current_quantity, text.validation.tooMany)
      .required(text.validation.quantityRequired),
    average_weight_g: yup
      .number()
      .typeError(text.validation.numberInvalid)
      .moreThan(0, text.validation.numberInvalid)
      .required(text.validation.numberInvalid),
    remarks: yup.string().nullable(),
  });

  const { control, handleSubmit, setError } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: { sample_date: nowStamp(), sample_size: '', average_weight_g: '', remarks: '' },
  });

  const [typedWeight, typedDate, typedSize] = useWatch({
    control,
    name: ['average_weight_g', 'sample_date', 'sample_size'],
  });
  const typed = Number(typedWeight);

  const { mutate, isPending, error, reset } = useBatchAction(
    batch.id,
    batchesApi.recordWeightSampling,
    { onDone: onClose, onNotice, onFieldErrors: showFieldErrors(setError) }
  );

  return (
    <ActionDialog
      title={dialog.title}
      loading={isPending}
      error={error}
      onErrorDismiss={reset}
      onClose={onClose}
      onSubmit={handleSubmit((data) =>
        mutate({
          id: batch.id,
          sample_date: data.sample_date,
          sample_size: Number(data.sample_size),
          average_weight_g: toGrams(Number(data.average_weight_g), unit),
          remarks: data.remarks,
        })
      )}
    >
      <FormDate
        control={control}
        name="sample_date"
        label={text.labels.date}
        minDate={batch.start_date}
      />
      <FormNumber
        control={control}
        name="sample_size"
        integer
        label={animalText(dialog.sampleSize, animals)}
      />
      <HintRow
        side={
          <WeightCheckHint
            batchId={batch.id}
            animalsLabel={animals}
            weightUnit={unit}
            weight={typed > 0 ? toGrams(typed, unit) : null}
            date={typedDate}
            sampleSize={typedSize ? Number(typedSize) : null}
          />
        }
      >
        <FormNumber
          control={control}
          name="average_weight_g"
          label={withUnit(dialog.averageWeight, unit)}
        />
      </HintRow>
      <TextField control={control} name="remarks" label={text.labels.remarks} multiline />
    </ActionDialog>
  );
}
