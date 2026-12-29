// Port of live-repo bioProduction/batches/dialogs/EditDialog.tsx: corrects when a batch
// started, and its remarks.

import { yupResolver } from '@hookform/resolvers/yup';
import React from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import * as yup from 'yup';
import { batchesApi } from '../../../../api/modules/bioProduction/batches/services';
import { useAuth } from '../../../../auth/AuthProvider';
import TextField from '../../../../components/form/TextField';
import { dictionary } from '../../../../i18n';
import ActionDialog, {
  FormDate,
  showFieldErrors,
  useBatchAction,
  type BatchDialogProps,
} from './ActionDialog';

const text = dictionary.bioProduction.batches;
const dialog = text.dialogs.edit;

const schema = yup.object({
  start_date: yup.string().required(text.validation.dateRequired),
  remarks: yup.string().nullable(),
});

type FormValues = { start_date: string; remarks: string };

export default function EditDialog({ batch, onClose, onNotice }: BatchDialogProps) {
  const { authOrganization } = useAuth();
  const recordingStart = authOrganization?.organization.recording_start_date;

  // Web resets the form to the batch each time the dialog opens; the dialog mounts on open.
  const { control, handleSubmit, setError } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: { start_date: batch.start_date, remarks: batch.remarks ?? '' },
  });

  const { mutate, isPending, error, reset } = useBatchAction(batch.id, batchesApi.update, {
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
      onSubmit={handleSubmit((data) => mutate({ id: batch.id, ...data }))}
    >
      <FormDate
        control={control}
        name="start_date"
        label={text.labels.startDate}
        minDate={recordingStart}
      />
      <TextField control={control} name="remarks" label={text.labels.remarks} multiline />
    </ActionDialog>
  );
}
