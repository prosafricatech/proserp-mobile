// Port of live-repo bioProduction/batches/dialogs/StageDateDialog.tsx: corrects when one stage
// of an open batch began, and the weight it began at; the server checks the date against the
// neighbouring stages and the records made.

import { yupResolver } from '@hookform/resolvers/yup';
import React from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import * as yup from 'yup';
import { batchesApi } from '../../../../api/modules/bioProduction/batches/services';
import type { BatchStage } from '../../../../api/modules/bioProduction/types';
import { dictionary, format } from '../../../../i18n';
import { FormNumber } from '../../shared/NumberField';
import { fromGrams, toGrams, withUnit } from '../../shared/weightUnit';
import ActionDialog, {
  FormDate,
  HintRow,
  showFieldErrors,
  useBatchAction,
  type BatchDialogProps,
} from './ActionDialog';

const text = dictionary.bioProduction.batches;
const dialog = text.dialogs.stageDate;

const schema = yup.object({
  start_date: yup.string().required(text.validation.dateRequired),
  average_weight_g: yup
    .number()
    .transform((value, original) => (original === '' || original == null ? null : value))
    .nullable()
    .moreThan(0, text.validation.numberInvalid)
    .typeError(text.validation.numberInvalid),
});

type FormValues = { start_date: string; average_weight_g: string };

export default function StageDateDialog({
  batch,
  stage,
  onClose,
  onNotice,
}: BatchDialogProps & { stage: BatchStage }) {
  const unit = batch.species_template?.weight_unit;

  const { control, handleSubmit, setError } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: {
      start_date: stage.start_date,
      average_weight_g:
        stage.opening_avg_weight_g == null
          ? ''
          : String(fromGrams(Number(stage.opening_avg_weight_g), unit)),
    },
  });

  const { mutate, isPending, error, reset } = useBatchAction(batch.id, batchesApi.updateStage, {
    onDone: onClose,
    onNotice,
    onFieldErrors: showFieldErrors(setError),
  });

  return (
    <ActionDialog
      title={format(dialog.title, { stage: stage.name })}
      loading={isPending}
      error={error}
      onErrorDismiss={reset}
      onClose={onClose}
      onSubmit={handleSubmit((data) =>
        mutate({
          id: batch.id,
          stageId: stage.id,
          ...data,
          average_weight_g:
            data.average_weight_g == null || data.average_weight_g === ''
              ? null
              : toGrams(Number(data.average_weight_g), unit),
        })
      )}
    >
      <HintRow hint={dialog.help}>
        <FormDate control={control} name="start_date" label={dialog.label} />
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
