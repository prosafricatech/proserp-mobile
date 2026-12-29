// Port of live-repo bioProduction/batches/dialogs/ExpenseDialog.tsx: moves a cost already booked
// in another ledger (labour, power, purchase of fry, ...) into the batch.

import { yupResolver } from '@hookform/resolvers/yup';
import React from 'react';
import { Controller, useForm, useWatch, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import * as yup from 'yup';
import { batchesApi } from '../../../../api/modules/bioProduction/batches/services';
import { BIO_WIP_LEDGER_ID } from '../../../../api/modules/bioProduction/types';
import LedgerSelect from '../../../../components/form/LedgerSelect';
import TextField from '../../../../components/form/TextField';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { FormNumber } from '../../shared/NumberField';
import { nowStamp } from '../../shared/dateTime';
import ActionDialog, {
  FormDate,
  showFieldErrors,
  useBatchAction,
  type BatchDialogProps,
} from './ActionDialog';

const text = dictionary.bioProduction.batches;
const dialog = text.dialogs.expense;

const EXPENSE_GROUPS = ['Expenses'];
const NOT_WIP = [BIO_WIP_LEDGER_ID];

const schema = yup.object({
  expense_date: yup.string().required(text.validation.dateRequired),
  ledger_id: yup
    .number()
    .typeError(text.validation.ledgerRequired)
    .required(text.validation.ledgerRequired),
  quantity: yup
    .number()
    .typeError(text.validation.numberInvalid)
    .moreThan(0, text.validation.numberInvalid)
    .required(text.validation.numberInvalid),
  rate: yup
    .number()
    .typeError(text.validation.numberInvalid)
    .moreThan(0, text.validation.numberInvalid)
    .required(text.validation.numberInvalid),
  remarks: yup.string().nullable(),
});

type FormValues = {
  expense_date: string;
  ledger_id: number | null;
  quantity: string;
  rate: string;
  remarks: string;
};

export default function ExpenseDialog({ batch, onClose, onNotice }: BatchDialogProps) {
  const { palette } = useAppTheme();

  const { control, handleSubmit, setError } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: {
      expense_date: nowStamp(),
      ledger_id: null,
      quantity: '1',
      rate: '',
      remarks: '',
    },
  });

  const { mutate, isPending, error, reset } = useBatchAction(batch.id, batchesApi.addExpense, {
    onDone: onClose,
    onNotice,
    onFieldErrors: showFieldErrors(setError),
  });

  const [quantity, rate] = useWatch({ control, name: ['quantity', 'rate'] });
  const total = Number(quantity || 0) * Number(rate || 0);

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
          expense_date: data.expense_date,
          ledger_id: Number(data.ledger_id),
          quantity: Number(data.quantity),
          rate: Number(data.rate),
          remarks: data.remarks,
        })
      )}
    >
      <Controller
        name="ledger_id"
        control={control}
        render={({ field, fieldState }) => (
          <LedgerSelect
            label={dialog.ledger}
            allowedGroups={EXPENSE_GROUPS}
            notAllowedLedgers={NOT_WIP}
            value={field.value}
            error={fieldState.error?.message}
            onChange={(ledger) => field.onChange(ledger?.id ?? null)}
          />
        )}
      />
      <FormDate
        control={control}
        name="expense_date"
        label={text.labels.date}
        minDate={batch.start_date}
      />
      <FormNumber control={control} name="quantity" label={dialog.quantity} />
      <FormNumber control={control} name="rate" label={dialog.rate} />
      <View>
        <Text style={[styles.totalLabel, { color: palette.textSecondary }]}>{dialog.total}</Text>
        <Text style={[styles.total, { color: palette.textPrimary }]}>
          {total.toLocaleString(undefined, { maximumFractionDigits: 2 })}
        </Text>
      </View>
      <TextField control={control} name="remarks" label={text.labels.remarks} multiline />
    </ActionDialog>
  );
}

const styles = StyleSheet.create({
  totalLabel: { fontSize: 14 },
  total: { fontFamily: fonts.semiBold, fontSize: 24 },
});
