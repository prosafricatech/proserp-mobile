// Port of live-repo fuelStation/shifts/SaleShiftForm/tabs/PaymentsReceived.tsx: the form that
// adds a payment received during the shift, or edits one row: paid by a receivable or payable
// ledger, paid to a station collection ledger, a narration and an amount. The list itself is
// PaymentsReceivedTab (web renders it in SaleShiftForm).
//
// Web tracks whether this form holds input that was not added (isDirty) for a warning it never
// shows. Deviation (user decision, 2026-12-23): Hold and Close Shift ask about such input and
// "Add and Submit" adds it first, through the handle below.

import { yupResolver } from '@hookform/resolvers/yup';
import React, { useImperativeHandle } from 'react';
import { type Resolver, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton } from 'react-native-paper';
import * as yup from 'yup';
import { dictionary } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import FuelLedgerSelect from '../../../shared/FuelLedgerSelect';
import ChoiceField from '../fields/ChoiceField';
import NumberField from '../fields/NumberField';
import TextValueField from '../fields/TextValueField';
import { useShiftForm } from '../ShiftFormContext';
import type { ShiftPaymentValue } from '../shiftForm';

const t = dictionary.fuelStations.shifts;
const v = t.validation;
const tips = dictionary.tooltips;

type Values = {
  id?: number;
  debit_ledger_id: number | null;
  credit_ledger_id: number | null;
  amount: number | null;
  narration: string;
};

const schema = yup.object({
  debit_ledger_id: yup
    .number()
    .required(v.debitAccountRequired)
    .positive(v.debitAccountPositive)
    .typeError(v.debitAccountRequired)
    .test('unique-ledgers', v.accountsSame, function (value) {
      return value !== this.parent.credit_ledger_id;
    }),
  credit_ledger_id: yup
    .number()
    .required(v.creditAccountRequired)
    .positive(v.creditAccountPositive)
    .typeError(v.creditAccountRequired)
    .test('unique-ledgers', v.accountsSame, function (value) {
      return value !== this.parent.debit_ledger_id;
    }),
  narration: yup.string().required(v.narrationRequired).typeError(v.narrationRequired),
  amount: yup
    .number()
    .required(v.amountRequired)
    .positive(v.amountGreaterThanZero)
    .typeError(v.amountNumber),
});

const resolver = yupResolver(schema) as unknown as Resolver<Values>;

const defaultsOf = (item?: ShiftPaymentValue): Values => ({
  id: item?.id,
  credit_ledger_id: item?.credit_ledger_id ?? null,
  debit_ledger_id: item?.debit_ledger_id ?? null,
  amount: item?.amount || 0,
  narration: item?.narration || '',
});

/** One open payment form (the add form, or a row being edited), for "Add and Submit". */
export type PaymentFormHandle = {
  /** Validates and applies the payment (adds it, or replaces the edited one); false if invalid. */
  submit: () => Promise<boolean>;
  /** The form holds input that is not on the list (web dirtyFields). */
  isDirty: () => boolean;
};

type FormProps = {
  /** The row being edited; without it the form adds a payment. */
  item?: ShiftPaymentValue;
  onSave: (item: ShiftPaymentValue) => void;
  onClose?: () => void;
  ref?: React.Ref<PaymentFormHandle>;
};

export default function PaymentsReceived({ item, onSave, onClose, ref }: FormProps) {
  const { palette } = useAppTheme();
  const { station } = useShiftForm();
  const collectionLedgers = station.collection_ledgers ?? [];

  const {
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors, isDirty },
  } = useForm<Values>({ resolver, defaultValues: defaultsOf(item) });

  const creditLedgerId = useWatch({ control, name: 'credit_ledger_id' });
  const debitLedgerId = useWatch({ control, name: 'debit_ledger_id' });
  const amount = useWatch({ control, name: 'amount' });
  const narration = useWatch({ control, name: 'narration' });

  // Web updateItems: the edited row keeps its id; the add form empties again.
  const apply = (values: Values) => {
    onSave({
      id: values.id,
      debit_ledger_id: values.debit_ledger_id as number,
      credit_ledger_id: values.credit_ledger_id as number,
      amount: values.amount as number,
      narration: values.narration,
    });
    if (!item) reset(defaultsOf());
  };

  useImperativeHandle(ref, () => ({
    submit: () =>
      new Promise<boolean>((resolve) => {
        void handleSubmit(
          (values) => {
            apply(values);
            resolve(true);
          },
          () => resolve(false)
        )();
      }),
    isDirty: () => isDirty,
  }));

  return (
    <View style={[styles.form, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      {/* Web's quick add of a payer ledger is commented out there, so it is not offered. */}
      <FuelLedgerSelect
        label={t.labels.paidBy}
        allowedGroups={['Accounts Receivable', 'Accounts Payable']}
        value={creditLedgerId}
        error={errors.credit_ledger_id?.message}
        onChange={(ledger) =>
          setValue('credit_ledger_id', ledger ? ledger.id : null, {
            shouldValidate: true,
            shouldDirty: true,
          })
        }
      />
      <ChoiceField
        label={t.labels.paidTo}
        options={collectionLedgers.map((ledger) => ({
          value: String(ledger.id),
          label: ledger.name,
        }))}
        value={debitLedgerId ? String(debitLedgerId) : ''}
        error={errors.debit_ledger_id?.message}
        clearable
        onChange={(option) =>
          setValue('debit_ledger_id', option ? Number(option.value) : null, {
            shouldValidate: true,
            shouldDirty: true,
          })
        }
      />
      <TextValueField
        label={t.labels.narration}
        value={narration}
        error={errors.narration?.message}
        onChange={(text) =>
          setValue('narration', text || '', { shouldValidate: true, shouldDirty: true })
        }
      />
      <NumberField
        label={t.labels.amount}
        value={amount}
        error={errors.amount?.message}
        onChange={(value) => setValue('amount', value, { shouldValidate: true, shouldDirty: true })}
      />

      <View style={styles.actions}>
        {item && onClose ? (
          <IconButton
            icon="close-box"
            iconColor={palette.success}
            accessibilityLabel={tips.closeEdit}
            onPress={onClose}
          />
        ) : null}
        <Button
          mode="contained"
          icon={item ? 'check' : 'plus'}
          onPress={() => void handleSubmit(apply)()}
        >
          {item ? t.buttons.done : t.buttons.add}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 10 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8 },
});
