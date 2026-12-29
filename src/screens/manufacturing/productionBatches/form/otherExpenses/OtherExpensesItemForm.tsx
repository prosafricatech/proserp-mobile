// Port of live-repo production/batches/form/otherExpenses/OtherExpensesItemForm.jsx: the form
// of the Other expenses tab that adds an expense by hand ("Manually Add Expenses"), and the
// editor a row opens. An Expenses-group ledger, the currency (the base currency at first) with
// its exchange rate, quantity, rate, the amount they make, and remarks.

import { yupResolver } from '@hookform/resolvers/yup';
import React, { useImperativeHandle } from 'react';
import { type Resolver, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { IconButton } from 'react-native-paper';
import * as yup from 'yup';
import type {
  BatchLedgerExpense,
  MfgCurrency,
  MfgLedger,
} from '../../../../../api/modules/manufacturing/types';
import type { Currency } from '../../../../../api/modules/masters/types';
import LedgerSelect from '../../../../../components/form/LedgerSelect';
import { dictionary, format } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { useCurrencies } from '../../../../masters/currencies/currencyQueries';
import type { LineFormHandle } from '../batchForm';
import LineFormActions from '../fields/LineFormActions';
import NumberField from '../fields/NumberField';
import PickerField from '../fields/PickerField';
import TextValueField from '../fields/TextValueField';

const t = dictionary.manufacturing.batches;
const v = t.validation;

// Web LedgerSelect allowedGroups.
const EXPENSE_GROUPS = ['Expenses'];

type ExpenseValues = {
  ledger_id: number | null;
  ledger: MfgLedger | null;
  currency_id: number | null;
  currency: MfgCurrency | null;
  exchange_rate: number | null;
  quantity: number | null;
  rate: number | null;
  remarks: string;
};

const expenseSchema = yup.object({
  currency_id: yup
    .number()
    .nullable()
    .positive(v.currencyRequired)
    .required(v.currencyRequired)
    .typeError(v.currencyRequired),
  exchange_rate: yup
    .number()
    .nullable()
    .positive(v.exchangeRateRequired)
    .required(v.exchangeRateRequired)
    .typeError(v.exchangeRateRequired),
  ledger_id: yup
    .number()
    .nullable()
    .required(v.expenseNameRequired)
    .typeError(v.expenseNameRequired),
  quantity: yup
    .number()
    .nullable()
    .positive(v.quantityRequired)
    .required(v.quantityRequired)
    .typeError(v.quantityRequired),
  rate: yup
    .number()
    .nullable()
    .positive(v.rateRequired)
    .required(v.rateRequired)
    .typeError(v.rateRequired),
});

const expenseResolver = yupResolver(expenseSchema) as unknown as Resolver<ExpenseValues>;

/** A currency of the list as a line carries it. */
const toLineCurrency = (currency: Currency): MfgCurrency => ({
  ...currency,
  id: Number(currency.id),
});

/** Web CurrencySelector's label. */
const currencyLabel = (currency: Currency) => `${currency.name_plural} (${currency.symbol})`;

// Web defaultValues: a row's own values, or the base currency (id 1, exchange rate 1).
function initialValues(item: BatchLedgerExpense | undefined, currencies: Currency[]) {
  const baseCurrency = currencies.find((currency) => currency.is_base === 1);
  return {
    ledger_id: item?.ledger_id ?? null,
    ledger: item?.ledger ?? null,
    currency_id: item?.currency_id ? item.currency_id : 1,
    currency: item ? (item.currency ?? null) : baseCurrency ? toLineCurrency(baseCurrency) : null,
    exchange_rate: item?.exchange_rate ? item.exchange_rate : 1,
    quantity: item?.quantity ?? null,
    rate: item?.rate ?? null,
    remarks: item?.remarks ?? '',
  } satisfies ExpenseValues;
}

const sameValues = (a: ExpenseValues, b: ExpenseValues) =>
  (a.ledger_id ?? null) === (b.ledger_id ?? null) &&
  (a.currency_id ?? null) === (b.currency_id ?? null) &&
  (a.exchange_rate ?? null) === (b.exchange_rate ?? null) &&
  (a.quantity ?? null) === (b.quantity ?? null) &&
  (a.rate ?? null) === (b.rate ?? null) &&
  (a.remarks ?? '') === (b.remarks ?? '');

type Props = {
  item?: BatchLedgerExpense;
  /** The row's position; -1 for the "Add" form. */
  index: number;
  onSave: (line: BatchLedgerExpense, index: number) => void;
  onCloseEdit?: () => void;
  ref?: React.Ref<LineFormHandle>;
};

export default function OtherExpensesItemForm({ item, index, onSave, onCloseEdit, ref }: Props) {
  const { palette } = useAppTheme();
  const currencies = useCurrencies();

  // ---------- Form ----------
  const defaults = initialValues(item, currencies);
  const { control, handleSubmit, setValue, getValues, reset, clearErrors, formState } =
    useForm<ExpenseValues>({ defaultValues: defaults, resolver: expenseResolver });
  const errors = formState.errors;
  const [ledgerId, currencyId, exchangeRate, quantity, rate, remarks] = useWatch({
    control,
    name: ['ledger_id', 'currency_id', 'exchange_rate', 'quantity', 'rate', 'remarks'],
  });

  // Web calculateAmount: the typed figures, else the row's own.
  const amount = (quantity || item?.quantity || 0) * (rate || item?.rate || 0);

  // ---------- Save (web updateItems) ----------
  const save = (values: ExpenseValues) => {
    const listed = currencies.find((currency) => Number(currency.id) === values.currency_id);
    // WEB-QUIRK: the line is rebuilt from the form values, so an edited row loses its id and the
    // journal it was picked from (web sends only what its form holds).
    onSave(
      {
        ledger_id: values.ledger_id ?? 0,
        ledger: values.ledger,
        quantity: values.quantity ?? 0,
        rate: values.rate ?? 0,
        remarks: values.remarks,
        currency_id: values.currency_id ?? 0,
        currency: values.currency ?? (listed ? toLineCurrency(listed) : null),
        exchange_rate: values.exchange_rate ?? 0,
      },
      index
    );
    if (item) {
      onCloseEdit?.();
      return;
    }
    reset(initialValues(undefined, currencies));
  };

  useImperativeHandle(ref, () => ({
    submit: async () => {
      let saved = false;
      await handleSubmit((values) => {
        save(values);
        saved = true;
      })();
      return saved;
    },
    isDirty: () => !sameValues(getValues(), defaults),
  }));

  // Web setValue(…, { shouldValidate: true, shouldDirty: true }).
  const change = { shouldDirty: true, shouldValidate: true } as const;
  const currencyOptions = currencies.map((currency) => ({
    value: String(currency.id),
    label: currencyLabel(currency),
  }));

  return (
    <View style={[styles.form, { borderColor: palette.divider }]}>
      <View style={styles.row}>
        <View style={styles.grow}>
          <LedgerSelect
            label={t.labels.expense}
            allowedGroups={EXPENSE_GROUPS}
            value={ledgerId}
            error={errors.ledger_id?.message}
            onChange={(ledger) => {
              setValue('ledger', ledger);
              setValue('ledger_id', ledger ? ledger.id : null, change);
            }}
          />
        </View>
        {ledgerId ? (
          <IconButton
            icon="close-circle-outline"
            size={22}
            iconColor={palette.textSecondary}
            accessibilityLabel={format(t.mobile.clearField, { field: t.labels.expense })}
            style={styles.clear}
            onPress={() => {
              setValue('ledger', null);
              setValue('ledger_id', null, change);
            }}
          />
        ) : null}
      </View>

      <PickerField
        label={dictionary.tooltips.currency}
        options={currencyOptions}
        value={currencyId ? String(currencyId) : ''}
        error={errors.currency_id?.message}
        clearable
        onChange={(option) => {
          const picked = option
            ? currencies.find((currency) => String(currency.id) === option.value)
            : undefined;
          setValue('currency_id', picked ? Number(picked.id) : null, change);
          setValue('currency', picked ? toLineCurrency(picked) : null);
          clearErrors('exchange_rate');
          setValue('exchange_rate', picked?.exchangeRate ? picked.exchangeRate : 1);
        }}
      />

      {/* WEB-QUIRK: web treats currency id 1 as the base currency and asks for a rate otherwise. */}
      {currencyId && currencyId > 1 ? (
        <NumberField
          label={t.labels.exchangeRate}
          value={exchangeRate}
          error={errors.exchange_rate?.message}
          onChange={(next) => setValue('exchange_rate', next, change)}
        />
      ) : null}

      <NumberField
        label={t.labels.quantity}
        value={quantity}
        error={errors.quantity?.message}
        onChange={(next) => setValue('quantity', next, change)}
      />

      <NumberField
        label={t.labels.rate}
        value={rate}
        error={errors.rate?.message}
        onChange={(next) => setValue('rate', next, change)}
      />

      <NumberField label={t.labels.amount} value={amount} readOnly />

      <TextValueField
        label={t.labels.remarks}
        value={remarks}
        onChange={(text) => setValue('remarks', text, { shouldDirty: true })}
      />

      <LineFormActions
        editing={!!item}
        onSubmit={() => void handleSubmit(save)()}
        onCloseEdit={onCloseEdit}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 8, borderWidth: 1, borderRadius: 10, padding: 10 },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  grow: { flex: 1 },
  clear: { marginTop: 22, marginRight: -4, width: 44, height: 44 },
});
