// Port of live-repo bioProduction/batches/dialogs/CloseDialog.tsx: closes a batch with no
// animals left; any cost still in WIP is written off to the loss ledger, which may be left
// empty.

import { yupResolver } from '@hookform/resolvers/yup';
import React from 'react';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import * as yup from 'yup';
import { batchesApi } from '../../../../api/modules/bioProduction/batches/services';
import { ledgerLabel, useLedgerSelectOptions } from '../../../../components/form/LedgerSelect';
import { dictionary, format } from '../../../../i18n';
import InlineAlert from '../../../../components/common/InlineAlert';
import BioSelect from '../../shared/BioSelect';
import { animalText } from '../../shared/animalText';
import { nowStamp } from '../../shared/dateTime';
import ActionDialog, {
  FormDate,
  showFieldErrors,
  useBatchAction,
  type BatchDialogProps,
} from './ActionDialog';

const text = dictionary.bioProduction.batches;
const dialog = text.dialogs.close;

const EXPENSES = { allowedGroups: ['Expenses'] };

const schema = yup.object({
  date: yup.string().required(text.validation.dateRequired),
  loss_ledger_id: yup
    .number()
    .transform((value, original) => (original == null || original === '' ? null : value))
    .nullable(),
});

type FormValues = { date: string; loss_ledger_id: number | null };

export default function CloseDialog({ batch, onClose, onNotice }: BatchDialogProps) {
  const animals = batch.species_template?.count_label;
  const hasFish = batch.current_quantity > 0;
  // The loss ledger is optional, so it is picked from a list that can be cleared (web
  // LedgerSelect is an Autocomplete with a clear button; the mobile one has none).
  const { ledgers, isLoading } = useLedgerSelectOptions(EXPENSES);

  const { control, handleSubmit, setError } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: { date: nowStamp(), loss_ledger_id: null },
  });

  const { mutate, isPending, error, reset } = useBatchAction(batch.id, batchesApi.close, {
    onDone: onClose,
    onNotice,
    onFieldErrors: showFieldErrors(setError),
  });

  return (
    <ActionDialog
      title={dialog.title}
      help={animalText(dialog.help, animals)}
      loading={isPending}
      disableSubmit={hasFish}
      error={error}
      onErrorDismiss={reset}
      onClose={onClose}
      onSubmit={handleSubmit((data) =>
        mutate({
          id: batch.id,
          date: data.date,
          loss_ledger_id: data.loss_ledger_id == null ? null : Number(data.loss_ledger_id),
        })
      )}
    >
      {hasFish ? (
        <InlineAlert severity="warning">
          {format(animalText(dialog.fishLeft, animals), {
            count: batch.current_quantity.toLocaleString(),
          })}
        </InlineAlert>
      ) : null}
      <FormDate control={control} name="date" label={text.labels.date} minDate={batch.start_date} />
      <Controller
        name="loss_ledger_id"
        control={control}
        render={({ field }) => (
          <BioSelect
            label={dialog.lossLedger}
            loading={isLoading}
            options={ledgers.map((ledger) => ({ value: ledger.id, label: ledgerLabel(ledger) }))}
            value={field.value ?? ''}
            onChange={(value) => field.onChange(value === '' ? null : Number(value))}
          />
        )}
      />
    </ActionDialog>
  );
}
