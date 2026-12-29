import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, HelperText, Text, TextInput } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage } from '../../../../../api/client';
import type { CounterLedger } from '../../../../../api/modules/pos/counter/types';
import { posSaleReceiptsApi } from '../../../../../api/modules/pos/sales/receipts/services';
import type { SalesOrder } from '../../../../../api/modules/pos/sales/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import { applyServerErrors } from '../../../../../auth/serverErrors';
import FullScreenDialog from '../../../../../components/common/FullScreenDialog';
import DateTimeInput from '../../../../../components/form/DateTimeInput';
import { SelectInput, type SelectOption } from '../../../../../components/form/SelectField';
import TextField from '../../../../../components/form/TextField';
import { dictionary, format } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { useCurrencies } from '../../../../masters/currencies/currencyQueries';
import { useInvalidateReceipts } from './receiptQueries';

const r = dictionary.pos.forms.counter.receipt;
const v = r.validation;
const x = dictionary.posExtra.deliveries;

// Web sanitizedNumber on a CommaSeparatedField value, with the field's empty fallback
// (amount 0, exchange rate 1).
const toNumber = (text: unknown, empty: number) => {
  if (typeof text === 'number') return text;
  const parsed = parseFloat(String(text ?? '').replace(/,/g, ''));
  return Number.isNaN(parsed) ? empty : parsed;
};

// The amount and exchange rate keep the typed text (so decimals can be typed); everything
// else matches web's FormValues.
type ReceiptFormValues = {
  id?: number;
  debit_ledger_id: number | null;
  amount: string;
  receiptable_amount?: number;
  reference: string;
  narration: string;
  currency_id: number;
  exchange_rate: string;
  transaction_date: string;
};

// Web validationSchema; the exchange rate is converted so the amount test reads a number.
const receiptSchema = yup.object({
  transaction_date: yup.string().required(v.paymentDateRequired).typeError(v.paymentDateRequired),
  narration: yup.string().typeError(v.narrationRequired),
  debit_ledger_id: yup
    .number()
    .required(v.receivingAccountRequired)
    .positive(v.receivingAccountRequired)
    .typeError(v.receivingAccountRequired),
  exchange_rate: yup.number().transform((_, original) => toNumber(original, 1)),
  amount: yup
    .number()
    .transform((_, original) => toNumber(original, 0))
    .test('zero-amount', v.amountGreaterThanZero, (value) => Number(value) > 0)
    .test('exceeds-receiptable-amount', v.amountExceedsReceiptable, function (value) {
      const { receiptable_amount, exchange_rate } = this.parent;
      // WEB-QUIRK: web multiplies the amount by its exchange rate before comparing it with
      // the sale's receiptable amount.
      return Number(value) * exchange_rate <= (receiptable_amount || 0);
    })
    .required(v.amountRequired)
    .typeError(v.amountRequired),
});

const receiptResolver = yupResolver(receiptSchema) as unknown as Resolver<ReceiptFormValues>;

const SERVER_FIELDS = [
  'transaction_date',
  'debit_ledger_id',
  'currency_id',
  'exchange_rate',
  'amount',
  'reference',
  'narration',
] as const;

// Web amountOf helper: the receiptable amount in the sale's currency, three decimals.
const receiptableText = (sale: SalesOrder) => {
  const value = sale.receiptable_amount || 0;
  const currency = sale.currency?.code || 'USD';
  try {
    return value.toLocaleString('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 3,
      maximumFractionDigits: 3,
    });
  } catch {
    return `${currency} ${value.toLocaleString('en-US', { minimumFractionDigits: 3 })}`;
  }
};

type Props = {
  sale: SalesOrder;
  // Web activeCounter?.ledgers: the accounts the counter receives money into.
  ledgers: CounterLedger[];
  onClose: () => void;
  // Shown by the caller once the dialog has closed (web success snackbar).
  onNotice: (message: string) => void;
};

// Port of live-repo pos/counter/salesListItem/receipt/SaleReceiptForm.tsx: receive a payment
// against the sale (POST /pos/sale/{id}/receipts).
export default function SaleReceiptForm({ sale, ledgers, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const invalidateReceipts = useInvalidateReceipts();
  const currencies = useCurrencies();
  const [notice, setNotice] = useState<string>();

  // ---------- form ----------
  const [defaultValues] = useState<ReceiptFormValues>(() => ({
    id: sale.id,
    debit_ledger_id: null,
    amount: String(sale.receiptable_amount || 0),
    receiptable_amount: sale.receiptable_amount,
    reference: '',
    narration: '',
    currency_id: sale.currency_id ? sale.currency_id : 1,
    exchange_rate: String(sale.exchange_rate ? sale.exchange_rate : 1),
    transaction_date: dayjs().toISOString(),
  }));
  const {
    control,
    setValue,
    setError,
    clearErrors,
    trigger,
    handleSubmit,
    formState: { errors },
  } = useForm<ReceiptFormValues>({ resolver: receiptResolver, defaultValues });
  const [transactionDate, debitLedgerId, currencyId, exchangeRate, amount] = useWatch({
    control,
    name: ['transaction_date', 'debit_ledger_id', 'currency_id', 'exchange_rate', 'amount'],
  });

  // ---------- options ----------
  const ledgerOptions: SelectOption[] = ledgers.map((ledger) => ({
    value: String(ledger.id),
    label: ledger.name,
  }));
  const currencyOptions: SelectOption[] = currencies.map((currency) => ({
    value: String(currency.id),
    label: `${currency.name_plural} (${currency.symbol})`,
  }));

  // ---------- mutation ----------
  const addSaleReceipt = useMutation({
    mutationFn: posSaleReceiptsApi.create,
    onSuccess: (data) => {
      onClose();
      onNotice(data?.message || x.receipts.created);
      invalidateReceipts(sale.id);
    },
    onError: (error) => {
      applyServerErrors(error, setError, SERVER_FIELDS);
      setNotice(getErrorMessage(error, x.common.failed));
    },
  });

  const onSubmit = handleSubmit((data) =>
    addSaleReceipt.mutate({
      ...data,
      id: Number(data.id),
      amount: toNumber(data.amount, 0),
      exchange_rate: toNumber(data.exchange_rate, 1),
    })
  );

  // ---------- handlers ----------
  // Web CurrencySelector onChange: the currency's own rate, then the amount is checked again.
  const handleCurrencyChange = (option: SelectOption) => {
    const currency = currencies.find((item) => String(item.id) === option.value);
    setValue('currency_id', Number(currency?.id) || 1, { shouldDirty: true, shouldValidate: true });
    clearErrors('exchange_rate');
    setValue('exchange_rate', String(currency?.exchangeRate || 1));
    void trigger('amount');
  };

  // Web CommaSeparatedField only takes digits, commas and a decimal point.
  const numericText = (text: string) => text.replace(/[^0-9.,]/g, '');

  const amountValue = toNumber(amount, 0);
  const amountError = errors.amount?.message;
  const amountHelper =
    amountError && amountValue > 0
      ? format(r.messages.amountOf, { message: amountError, amount: receiptableText(sale) })
      : amountError;

  return (
    <FullScreenDialog
      title={r.title}
      closeLabel={r.buttons.cancel}
      onDismiss={onClose}
      dismissable={!addSaleReceipt.isPending}
      notice={notice}
      onNoticeDismiss={() => setNotice(undefined)}
      footer={
        <>
          <Button onPress={onClose} disabled={addSaleReceipt.isPending}>
            {r.buttons.cancel}
          </Button>
          <Button
            mode="contained"
            loading={addSaleReceipt.isPending}
            disabled={addSaleReceipt.isPending}
            onPress={() => void onSubmit()}
          >
            {r.buttons.receipt}
          </Button>
        </>
      }
    >
      <DateTimeInput
        label={r.labels.paymentDate}
        value={transactionDate || null}
        minDate={organization?.recording_start_date}
        error={errors.transaction_date?.message}
        onChange={(value) =>
          setValue('transaction_date', value ?? '', { shouldValidate: true, shouldDirty: true })
        }
      />

      <View>
        <SelectInput
          label={r.labels.receivingAccount}
          icon="bank-outline"
          options={ledgerOptions}
          value={debitLedgerId ? String(debitLedgerId) : ''}
          error={errors.debit_ledger_id?.message}
          onChange={(option) =>
            setValue('debit_ledger_id', Number(option.value), {
              shouldDirty: true,
              shouldValidate: true,
            })
          }
        />
      </View>

      <View>
        {/* Deliberate deviation: web's selector shows currency 1 while the form posts the sale's
            currency; mobile shows the currency that is posted. */}
        <SelectInput
          label={x.receipts.currency}
          icon="cash-multiple"
          options={currencyOptions}
          value={String(currencyId)}
          error={errors.currency_id?.message}
          onChange={handleCurrencyChange}
        />
      </View>

      {currencyId > 1 ? (
        <View>
          <Text style={[styles.label, { color: palette.textSecondary }]}>
            {r.labels.exchangeRate}
          </Text>
          <TextInput
            mode="outlined"
            value={exchangeRate}
            keyboardType="decimal-pad"
            accessibilityLabel={r.labels.exchangeRate}
            error={!!errors.exchange_rate}
            outlineStyle={styles.outline}
            outlineColor={palette.divider}
            activeOutlineColor={palette.primary}
            textColor={palette.textPrimary}
            style={{ backgroundColor: palette.paper }}
            onChangeText={(text) => {
              setValue('exchange_rate', numericText(text), {
                shouldValidate: true,
                shouldDirty: true,
              });
              void trigger('amount');
            }}
          />
          <HelperText type="error" visible={!!errors.exchange_rate}>
            {errors.exchange_rate?.message}
          </HelperText>
        </View>
      ) : null}

      <View>
        <Text style={[styles.label, { color: palette.textSecondary }]}>{r.labels.amount}</Text>
        <TextInput
          mode="outlined"
          value={amount}
          keyboardType="decimal-pad"
          accessibilityLabel={r.labels.amount}
          error={!!amountError}
          outlineStyle={styles.outline}
          outlineColor={palette.divider}
          activeOutlineColor={palette.primary}
          textColor={palette.textPrimary}
          style={{ backgroundColor: palette.paper }}
          onChangeText={(text) =>
            setValue('amount', numericText(text), { shouldValidate: true, shouldDirty: true })
          }
        />
        <HelperText type="error" visible={!!amountHelper}>
          {amountHelper}
        </HelperText>
      </View>

      <TextField control={control} name="reference" label={r.labels.reference} />
      <TextField
        control={control}
        name="narration"
        label={r.labels.narration}
        multiline
        numberOfLines={2}
      />
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
});
