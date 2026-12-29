import { yupResolver } from '@hookform/resolvers/yup';
import React, { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton } from 'react-native-paper';
import * as yup from 'yup';
import type { LedgerOption } from '../../../../../../../api/modules/accounts/ledgers/services';
import type { Currency } from '../../../../../../../api/modules/masters/types';
import AmountField from '../../../../../../../components/form/AmountField';
import LedgerSelect, {
  useLedgerSelectOptions,
} from '../../../../../../../components/form/LedgerSelect';
import { SelectInput } from '../../../../../../../components/form/SelectField';
import TextField from '../../../../../../../components/form/TextField';
import { dictionary } from '../../../../../../../i18n';
import { useAppTheme } from '../../../../../../../theme/ThemeProvider';
import { useCurrencies } from '../../../../../../masters/currencies/currencyQueries';
import BoundTaskFields from '../BoundTaskFields';
import {
  amountText,
  baseCurrencyOf,
  currencySelectOptions,
  type BoundTo,
  type SubcontractLine,
  type TaskOption,
} from '../budgetItemTypes';

const i = dictionary.accountsExtra.budgetForm.items;
const m = dictionary.accountsExtra.budgetForm.mobile;
const tips = dictionary.tooltips;
const e = i.errors;

const EXPENSE_GROUPS = ['Expenses'];

// Web gives positive() and required() no message here, so web shows yup's English defaults
// ("quantity must be a positive number"); mobile shows the field's own message for them.
const schema = yup.object({
  bound_to: yup.string().required(e.boundToRequired),
  project_task_id: yup
    .number()
    .nullable()
    .when('bound_to', {
      is: (value: string) => value === 'Task',
      then: (field) => field.required(e.selectTaskRequired).typeError(e.selectTaskRequired),
      otherwise: (field) => field.nullable(),
    }),
  expense_ledger_id: yup.number().required(e.expenseRequired).typeError(e.expenseRequired),
  currency_id: yup
    .number()
    .positive(e.currencyRequired)
    .required(e.currencyRequired)
    .typeError(e.currencyRequired),
  exchange_rate: yup
    .number()
    .positive(e.exchangeRateRequired)
    .required(e.exchangeRateRequired)
    .typeError(e.exchangeRateRequired),
  rate: yup.number().positive(e.rateRequired).required(e.rateRequired).typeError(e.rateRequired),
  quantity: yup
    .number()
    .positive(e.quantityRequired)
    .required(e.quantityRequired)
    .typeError(e.quantityRequired),
});

type FormValues = {
  type: 'subcontract_task';
  bound_to: BoundTo;
  expense_ledger: SubcontractLine['expense_ledger'];
  currency_id: number | null;
  exchange_rate: string;
  quantity: string;
  rate: string;
  project_task: TaskOption | null;
  project_task_id: number | null;
  expense_ledger_id: number | null;
  currency: SubcontractLine['currency'];
  description: string;
};

// Web shows a zero quantity or rate as a blank field.
const blankZero = (value?: number) => (value ? String(value) : '');

// Web formDefaultValues: the edited line, or a blank line in the base currency.
const lineDefaults = (line: SubcontractLine | null | undefined, base?: Currency): FormValues => ({
  type: 'subcontract_task',
  bound_to: line && line.project_task ? 'Task' : '',
  expense_ledger: line?.expense_ledger || null,
  currency_id: line?.currency_id ?? (base ? Number(base.id) : null),
  exchange_rate: amountText(line?.exchange_rate ?? 1),
  quantity: blankZero(line?.quantity),
  rate: blankZero(line?.rate),
  project_task: line?.project_task || null,
  project_task_id: line?.project_task_id || line?.project_task?.id || null,
  expense_ledger_id: line?.expense_ledger_id ?? null,
  currency: line?.currency ?? base,
  description: line?.description ?? '',
});

const blankValues = (base?: Currency): FormValues => ({
  type: 'subcontract_task',
  bound_to: '',
  expense_ledger: null,
  currency_id: base ? Number(base.id) : 1,
  exchange_rate: '1',
  quantity: '',
  rate: '',
  project_task: null,
  project_task_id: null,
  expense_ledger_id: null,
  currency: base ?? null,
  description: '',
});

type Props = {
  // The line a row edits (web subContractItem); none for the add form.
  line?: SubcontractLine | null;
  tasks: TaskOption[];
  onSubmitLine: (line: SubcontractLine) => void;
  onCloseEdit?: () => void;
};

// Port of live-repo projectManagement/projects/profile/budgets/budgetItems/tabs/SubContractTasksTab.jsx:
// the subcontract task line form (add, and edit inside a row).
export default function SubContractTasksTab({ line, tasks, onSubmitLine, onCloseEdit }: Props) {
  const { palette } = useAppTheme();
  const currencies = useCurrencies();
  const baseCurrency = baseCurrencyOf(currencies);
  // Web ungroupedLedgerOptions: every ledger, to name the picked one.
  const { ledgers: allLedgers } = useLedgerSelectOptions();

  const [boundTo, setBoundTo] = useState<BoundTo>(line && line.project_task ? 'Task' : '');
  const [selectedItemable, setSelectedItemable] = useState<TaskOption | null>(
    tasks.find((task) => task.id === line?.project_task_id) ?? null
  );

  // ---------- Form ----------
  const {
    control,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    mode: 'onChange',
    defaultValues: lineDefaults(line, baseCurrency),
  });
  const [ledgerId, currencyId] = useWatch({
    control,
    name: ['expense_ledger_id', 'currency_id'],
  });

  // ---------- Handlers ----------
  // Web updateItems: the line with its ledger and currency objects.
  const applyLine = (values: FormValues) => {
    onSubmitLine({
      type: 'subcontract_task',
      bound_to: values.bound_to,
      project_task: values.project_task,
      project_task_id: values.project_task_id,
      expense_ledger_id: values.expense_ledger_id,
      expense_ledger: allLedgers.find((ledger) => ledger.id === values.expense_ledger_id) || null,
      currency_id: Number(values.currency_id),
      currency:
        currencies.find((currency) => Number(currency.id) === Number(values.currency_id)) || null,
      exchange_rate: Number(values.exchange_rate),
      quantity: Number(values.quantity),
      rate: Number(values.rate),
      description: values.description,
    });
    reset(blankValues(baseCurrency));
    setBoundTo('');
    setSelectedItemable(null);
    onCloseEdit?.();
  };

  const submit = () => void handleSubmit(applyLine)();

  const selectBoundTo = (value: BoundTo) => {
    setSelectedItemable(null);
    setBoundTo(value);
    setValue('bound_to', value, { shouldValidate: true, shouldDirty: true });
    setValue('project_task', null, { shouldValidate: true, shouldDirty: true });
    setValue('project_task_id', null, { shouldValidate: true, shouldDirty: true });
  };

  const selectTask = (task: TaskOption | null) => {
    setSelectedItemable(task);
    setValue('project_task', task, { shouldValidate: true, shouldDirty: true });
    setValue('project_task_id', task?.id ?? null, { shouldValidate: true, shouldDirty: true });
  };

  const selectLedger = (ledger: LedgerOption | null) => {
    setValue('expense_ledger', ledger);
    setValue('expense_ledger_id', ledger?.id ?? null, { shouldValidate: true, shouldDirty: true });
  };

  const selectCurrency = (currency: Currency | undefined) => {
    setValue('currency', currency ?? null);
    setValue('currency_id', currency ? Number(currency.id) : 1, {
      shouldDirty: true,
      shouldValidate: true,
    });
    setValue('exchange_rate', amountText(currency?.exchangeRate ?? 1), { shouldDirty: true });
  };

  // ---------- Render ----------
  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <BoundTaskFields
        boundTo={boundTo}
        task={selectedItemable}
        tasks={tasks}
        taskLabel={i.labels.selectTask}
        boundToError={errors.bound_to?.message}
        taskError={errors.project_task_id?.message}
        onBoundToChange={selectBoundTo}
        onTaskChange={selectTask}
      />

      <LedgerSelect
        label={i.labels.expenseName}
        allowedGroups={EXPENSE_GROUPS}
        value={ledgerId}
        error={errors.expense_ledger_id?.message}
        onChange={selectLedger}
      />

      <SelectInput
        label={m.currency}
        options={currencySelectOptions(currencies)}
        value={currencyId === null ? '' : String(currencyId)}
        error={errors.currency_id?.message}
        onChange={(option) =>
          selectCurrency(currencies.find((currency) => String(currency.id) === option.value))
        }
      />
      {/* WEB-QUIRK: web shows the rate for any currency id above 1, not "non-base". */}
      {Number(currencyId) > 1 ? (
        <AmountField control={control} name="exchange_rate" label={i.labels.exchangeRate} />
      ) : null}

      <AmountField control={control} name="quantity" label={i.labels.quantity} />
      <AmountField control={control} name="rate" label={i.labels.rate} />
      <TextField
        control={control}
        name="description"
        label={i.labels.description}
        multiline
        numberOfLines={2}
      />

      <View style={styles.actions}>
        {line ? (
          <IconButton
            icon="close-box"
            iconColor={palette.success}
            accessibilityLabel={tips.closeEdit}
            onPress={onCloseEdit}
          />
        ) : null}
        <Button mode="contained" icon={line ? 'check' : 'plus'} onPress={submit}>
          {line ? i.buttons.done : i.buttons.add}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8 },
});
