// Port of live-repo bioProduction/batches/dialogs/TransferDialog.tsx: moves the batch to another
// unit on the same farm.

import { yupResolver } from '@hookform/resolvers/yup';
import React from 'react';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import * as yup from 'yup';
import { batchesApi } from '../../../../api/modules/bioProduction/batches/services';
import TextField from '../../../../components/form/TextField';
import { dictionary } from '../../../../i18n';
import { nowStamp } from '../../shared/dateTime';
import ActionDialog, {
  FormDate,
  showFieldErrors,
  useBatchAction,
  type BatchDialogProps,
} from './ActionDialog';
import UnitChoice from './UnitChoice';

const text = dictionary.bioProduction.batches;
const dialog = text.dialogs.transfer;

const schema = yup.object({
  to_unit_id: yup
    .number()
    .typeError(text.validation.unitRequired)
    .required(text.validation.unitRequired),
  transfer_date: yup.string().required(text.validation.dateRequired),
  remarks: yup.string().nullable(),
});

type FormValues = { to_unit_id: number | ''; transfer_date: string; remarks: string };

export default function TransferDialog({ batch, onClose, onNotice }: BatchDialogProps) {
  const { control, handleSubmit, setError } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: { to_unit_id: '', transfer_date: nowStamp(), remarks: '' },
  });

  const { mutate, isPending, error, reset } = useBatchAction(batch.id, batchesApi.transfer, {
    onDone: onClose,
    onNotice,
    onFieldErrors: showFieldErrors(setError),
  });

  return (
    <ActionDialog
      title={dialog.title}
      help={dialog.help}
      loading={isPending}
      error={error}
      onErrorDismiss={reset}
      onClose={onClose}
      onSubmit={handleSubmit((data) =>
        mutate({
          id: batch.id,
          to_unit_id: Number(data.to_unit_id),
          transfer_date: data.transfer_date,
          remarks: data.remarks,
        })
      )}
    >
      <Controller
        name="to_unit_id"
        control={control}
        render={({ field, fieldState }) => (
          <UnitChoice
            batch={batch}
            label={dialog.toUnit}
            error={!!fieldState.error}
            helperText={fieldState.error?.message}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />
      <FormDate
        control={control}
        name="transfer_date"
        label={text.labels.date}
        minDate={batch.start_date}
      />
      <TextField control={control} name="remarks" label={text.labels.remarks} multiline />
    </ActionDialog>
  );
}
