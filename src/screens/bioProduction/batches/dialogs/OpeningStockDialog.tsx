// Port of live-repo bioProduction/batches/dialogs/OpeningStockDialog.tsx: corrects the number
// stocked (and the starting weight) of a batch that is still in its first stage.

import { yupResolver } from '@hookform/resolvers/yup';
import React from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import * as yup from 'yup';
import { batchesApi } from '../../../../api/modules/bioProduction/batches/services';
import { dictionary, format } from '../../../../i18n';
import { FormNumber } from '../../shared/NumberField';
import { animalText } from '../../shared/animalText';
import { fromGrams, toGrams, withUnit } from '../../shared/weightUnit';
import ActionDialog, {
  HintRow,
  showFieldErrors,
  useBatchAction,
  type BatchDialogProps,
} from './ActionDialog';

const text = dictionary.bioProduction.batches;
const dialog = text.dialogs.openingStock;

const schema = yup.object({
  initial_quantity: yup
    .number()
    .typeError(text.validation.numberInvalid)
    .integer(text.validation.numberInvalid)
    .min(1, text.validation.numberInvalid)
    .required(text.validation.numberInvalid),
  average_weight_g: yup
    .number()
    .transform((value, original) => (original === '' || original == null ? null : value))
    .nullable()
    .moreThan(0, text.validation.numberInvalid)
    .typeError(text.validation.numberInvalid),
});

type FormValues = { initial_quantity: string; average_weight_g: string };

const isEmpty = (value: unknown) => value == null || value === '';

export default function OpeningStockDialog({ batch, onClose, onNotice }: BatchDialogProps) {
  const unit = batch.species_template?.weight_unit;
  const opening = batch.stages?.[0]?.opening_avg_weight_g;
  const died = batch.initial_quantity - batch.current_quantity;

  const { control, handleSubmit, setError } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: {
      initial_quantity: String(batch.initial_quantity),
      average_weight_g: opening != null ? String(fromGrams(Number(opening), unit)) : '',
    },
  });

  const { mutate, isPending, error, reset } = useBatchAction(batch.id, batchesApi.correctOpening, {
    onDone: onClose,
    onNotice,
    onFieldErrors: showFieldErrors(setError),
  });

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
          initial_quantity: Number(data.initial_quantity),
          average_weight_g: isEmpty(data.average_weight_g)
            ? undefined
            : toGrams(Number(data.average_weight_g), unit),
        })
      )}
    >
      <HintRow hint={animalText(dialog.quantityHelp, batch.species_template?.count_label)}>
        <FormNumber
          control={control}
          name="initial_quantity"
          label={dialog.quantity}
          integer
          helperText={format(dialog.quantityHint, { died: died.toLocaleString() })}
        />
      </HintRow>
      <HintRow hint={dialog.weightHelp}>
        <FormNumber
          control={control}
          name="average_weight_g"
          label={withUnit(dialog.weight, unit)}
        />
      </HintRow>
    </ActionDialog>
  );
}
