// Port of live-repo bioProduction/batches/dialogs/MortalityDialog.tsx: records a loss, or, with
// a record, corrects one entered earlier.

import { yupResolver } from '@hookform/resolvers/yup';
import React from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import * as yup from 'yup';
import { batchesApi } from '../../../../api/modules/bioProduction/batches/services';
import type { BatchMortality } from '../../../../api/modules/bioProduction/types';
import TextField from '../../../../components/form/TextField';
import { dictionary } from '../../../../i18n';
import { FormNumber } from '../../shared/NumberField';
import { nowStamp } from '../../shared/dateTime';
import ActionDialog, {
  FormDate,
  showFieldErrors,
  useBatchAction,
  type BatchDialogProps,
} from './ActionDialog';

const text = dictionary.bioProduction.batches;
const dialog = text.dialogs.mortality;

type FormValues = { event_date: string; quantity: string; cause: string; remarks: string };

type Props = BatchDialogProps & { record?: BatchMortality | null };

export default function MortalityDialog({ batch, record, onClose, onNotice }: Props) {
  const schema = yup.object({
    event_date: yup.string().required(text.validation.dateRequired),
    quantity: yup
      .number()
      .typeError(text.validation.quantityRequired)
      .integer(text.validation.quantityRequired)
      .min(1, text.validation.quantityRequired)
      .max(batch.current_quantity + (record?.quantity ?? 0), text.validation.tooMany)
      .required(text.validation.quantityRequired),
    cause: yup.string().nullable(),
    remarks: yup.string().nullable(),
  });

  const { control, handleSubmit, setError } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: record
      ? {
          event_date: record.event_date,
          quantity: String(record.quantity),
          cause: record.cause ?? '',
          remarks: record.remarks ?? '',
        }
      : { event_date: nowStamp(), quantity: '', cause: '', remarks: '' },
  });

  const { mutate, isPending, error, reset } = useBatchAction(
    batch.id,
    (data: FormValues) => {
      const body = {
        event_date: data.event_date,
        quantity: Number(data.quantity),
        cause: data.cause,
        remarks: data.remarks,
      };

      return record
        ? batchesApi.updateMortality({ id: batch.id, eventId: record.id, ...body })
        : batchesApi.recordMortality({ id: batch.id, ...body });
    },
    { onDone: onClose, onNotice, onFieldErrors: showFieldErrors(setError) }
  );

  return (
    <ActionDialog
      title={record ? dialog.editTitle : dialog.title}
      help={dialog.help}
      loading={isPending}
      error={error}
      onErrorDismiss={reset}
      onClose={onClose}
      onSubmit={handleSubmit((data) => mutate(data))}
    >
      <FormDate
        control={control}
        name="event_date"
        label={text.labels.date}
        minDate={batch.start_date}
      />
      <FormNumber control={control} name="quantity" integer label={text.labels.quantity} />
      <TextField control={control} name="cause" label={dialog.cause} />
      <TextField control={control} name="remarks" label={text.labels.remarks} multiline />
    </ActionDialog>
  );
}
