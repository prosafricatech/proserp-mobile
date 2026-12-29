import { yupResolver } from '@hookform/resolvers/yup';
import React, { useImperativeHandle, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton } from 'react-native-paper';
import * as yup from 'yup';
import type { LedgerOption } from '../../../../../../../api/modules/accounts/ledgers/services';
import type { Currency } from '../../../../../../../api/modules/masters/types';
import { useAuth } from '../../../../../../../auth/AuthProvider';
import AmountField from '../../../../../../../components/form/AmountField';
import LedgerSelect, {
  useLedgerSelectOptions,
} from '../../../../../../../components/form/LedgerSelect';
import { SelectInput } from '../../../../../../../components/form/SelectField';
import TextField from '../../../../../../../components/form/TextField';
import { MODULES } from '../../../../../../../constants/modules';
import { PERMISSIONS } from '../../../../../../../constants/permissions';
import { dictionary } from '../../../../../../../i18n';
import { useAppTheme } from '../../../../../../../theme/ThemeProvider';
import QuickAddLedger from '../../../../../../accounts/ledgers/forms/QuickAddLedger';
import {
  unitLabel,
  useAllMeasurementUnits,
} from '../../../../../../procurement/products/productsShared';
import { useCurrencies } from '../../../../../../masters/currencies/currencyQueries';
import BoundTaskFields from '../BoundTaskFields';
import {
  amountText,
  baseCurrencyOf,
  currencySelectOptions,
  type BoundTo,
  type BudgetCostCenter,
  type LedgerLine,
  type TaskOption,
} from '../budgetItemTypes';

const i = dictionary.accountsExtra.budgetForm.items;
const m = dictionary.accountsExtra.budgetForm.mobile;
const tips = dictionary.tooltips;
const e = i.errors;

const EXPENSE_GROUPS = ['Expenses'];

// Web: every field is required and positive; the quantity must be whole when the picked unit
// does not allow fractions.
const schema = yup.object({
  ledger_id: yup.number().required(e.expenseRequired).typeError(e.expenseRequired),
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
    .typeError(e.quantityRequired)
    .test('whole-unit', e.wholeUnit, function (value) {
      return (
        this.parent.measurement_unit?.allows_fractional !== false ||
        !value ||
        Number.isInteger(value)
      );
    }),
  measurement_unit_id: yup.number().required(e.unitRequired).typeError(e.unitRequired),
});

type FormValues = {
  type: 'ledger';
  ledger_id: number | null;
  ledger: LedgerLine['ledger'];
  currency_id: number;
  currency: LedgerLine['currency'];
  exchange_rate: string;
  rate: string;
  quantity: string;
  measurement_unit_id: number | null;
  measurement_unit: LedgerLine['measurement_unit'];
  description: string;
};

// Web defaultValues: the edited line, or a blank line in currency 1 (the base currency object
// when the currencies have loaded).
const lineDefaults = (line: LedgerLine | null | undefined, base?: Currency): FormValues => ({
  type: 'ledger',
  ledger_id: line?.ledger_id || line?.ledger?.id || null,
  ledger: line?.ledger || null,
  currency_id: line?.currency_id || Number(line?.currency?.id) || 1,
  currency: line?.currency || base,
  exchange_rate: amountText(line?.exchange_rate || 1),
  rate: amountText(line?.rate || ''),
  quantity: amountText(line?.quantity || ''),
  measurement_unit_id: line?.measurement_unit_id || Number(line?.measurement_unit?.id) || null,
  measurement_unit: line?.measurement_unit || null,
  description: line?.description || '',
});

// Web reset() after a line is added: blank, in the base currency.
const blankValues = (base?: Currency): FormValues => ({
  type: 'ledger',
  ledger_id: null,
  ledger: null,
  currency_id: base ? Number(base.id) : 1,
  currency: base ?? null,
  exchange_rate: '1',
  rate: '',
  quantity: '',
  measurement_unit_id: null,
  measurement_unit: null,
  description: '',
});

// What the budget form needs from an open expense form: web's submitItemForm flag ("Add &
// Submit" in the unsaved-item warning runs every open expense form).
export type LedgerItemFormHandle = {
  // Validates and applies the line (adds it, or replaces the edited one); false when invalid.
  submitFromWarning: () => Promise<boolean>;
  // The form holds values that are not on the list (web dirtyFields).
  isDirty: () => boolean;
};

type Props = {
  // The line a row edits (web ledgerItem); none for the add form.
  line?: LedgerLine | null;
  // The project's timeline tasks (web allTasks).
  tasks: TaskOption[];
  // Web selectedCostCenter: Bound To / Task show for a project cost center.
  costCenter?: BudgetCostCenter;
  // Adds the line (add form) or replaces the edited one (row).
  onSubmitLine: (line: LedgerLine) => void;
  // Web setShowForm(false): back to the row.
  onCloseEdit?: () => void;
  // The quick-added ledger's success message.
  onNotice: (message: string) => void;
  ref?: React.Ref<LedgerItemFormHandle>;
};

// Port of live-repo projectManagement/projects/profile/budgets/budgetItems/tabs/LedgerItemsTab.jsx:
// the expense line form, used to add a line and, inside a row, to edit one.
export default function LedgerItemsTab({
  line,
  tasks,
  costCenter,
  onSubmitLine,
  onCloseEdit,
  onNotice,
  ref,
}: Props) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission, organizationHasSubscribed } = useAuth();
  const currencies = useCurrencies();
  const baseCurrency = baseCurrencyOf(currencies);
  const { data: units = [] } = useAllMeasurementUnits();
  // Web ungroupedLedgerOptions: every ledger, to name the picked one.
  const { ledgers: allLedgers } = useLedgerSelectOptions();
  const canQuickAddLedger =
    organizationHasSubscribed(MODULES.ACCOUNTS_AND_FINANCE) &&
    checkOrganizationPermission(PERMISSIONS.ACCOUNTS_MASTERS_CREATE);

  const [boundTo, setBoundTo] = useState<BoundTo>(
    line?.selectedItemable ? 'Task' : line?.bound_to === 'ProjectTask' ? 'Task' : ''
  );
  const [selectedItemable, setSelectedItemable] = useState<TaskOption | null>(
    line?.selectedItemable ?? tasks.find((task) => task.id === line?.budget_itemable_id) ?? null
  );
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [recentlyAddedLedger, setRecentlyAddedLedger] = useState<LedgerOption | null>(null);

  // ---------- Form ----------
  const {
    control,
    handleSubmit,
    setValue,
    reset,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    // Web checks each field as it changes (setValue … shouldValidate).
    mode: 'onChange',
    defaultValues: lineDefaults(line, baseCurrency),
  });
  const [ledgerId, currencyId, unitId] = useWatch({
    control,
    name: ['ledger_id', 'currency_id', 'measurement_unit_id'],
  });

  // ---------- Handlers ----------
  // Web updateItems: the line as the form holds it, with the bound task and the ledger object.
  // WEB-QUIRK: an edited line is rebuilt from the form values, so it loses its id (and every
  // other key the backend sent); the budget is saved with the rebuilt line.
  const applyLine = (values: FormValues) => {
    onSubmitLine({
      type: 'ledger',
      ledger_id: values.ledger_id,
      ledger: values.ledger || allLedgers.find((ledger) => ledger.id === values.ledger_id),
      currency_id: Number(values.currency_id),
      currency: values.currency,
      exchange_rate: Number(values.exchange_rate),
      rate: Number(values.rate),
      quantity: Number(values.quantity),
      measurement_unit_id: values.measurement_unit_id,
      measurement_unit: values.measurement_unit,
      description: values.description,
      selectedItemable,
      budget_itemable_id: selectedItemable?.id || null,
      bound_to: boundTo === 'Task' ? 'ProjectTask' : null,
    });
    reset(blankValues(baseCurrency));
    setSelectedItemable(null);
    setRecentlyAddedLedger(null);
    setBoundTo('');
    onCloseEdit?.();
  };

  const submit = () => void handleSubmit(applyLine)();

  useImperativeHandle(ref, () => ({
    submitFromWarning: () =>
      new Promise<boolean>((resolve) => {
        void handleSubmit(
          (values) => {
            applyLine(values);
            resolve(true);
          },
          () => resolve(false)
        )();
      }),
    isDirty: () => isDirty,
  }));

  const selectLedger = (ledger: LedgerOption | null) => {
    setRecentlyAddedLedger(ledger);
    setValue('ledger_id', ledger ? ledger.id : null, { shouldValidate: true, shouldDirty: true });
    setValue('ledger', ledger);
  };

  // Web CurrencySelector onChange: the currency's current exchange rate comes with it.
  const selectCurrency = (currency: Currency | undefined) => {
    setValue('currency', currency ?? null);
    setValue('exchange_rate', currency ? amountText(currency.exchangeRate) : '1');
    setValue('currency_id', currency ? Number(currency.id) : 1, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  // ---------- Render ----------
  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <View style={styles.row}>
        <View style={styles.flex}>
          <LedgerSelect
            label={i.labels.expenseName}
            allowedGroups={EXPENSE_GROUPS}
            value={ledgerId}
            addedLedger={recentlyAddedLedger}
            error={errors.ledger_id?.message}
            onChange={selectLedger}
          />
        </View>
        {canQuickAddLedger ? (
          <IconButton
            icon="plus"
            mode="outlined"
            style={styles.sideButton}
            accessibilityLabel={tips.quickAddLedger}
            onPress={() => setQuickAddOpen(true)}
          />
        ) : null}
      </View>

      {costCenter?.cost_centerable_id ? (
        <BoundTaskFields
          boundTo={boundTo}
          task={selectedItemable}
          tasks={tasks}
          taskLabel={boundTo === 'Task' ? i.labels.selectTask : i.labels.select}
          onBoundToChange={(value) => {
            setSelectedItemable(null);
            setBoundTo(value);
          }}
          onTaskChange={setSelectedItemable}
        />
      ) : null}

      <SelectInput
        label={m.currency}
        options={currencySelectOptions(currencies)}
        value={String(currencyId)}
        error={errors.currency_id?.message}
        onChange={(option) =>
          selectCurrency(currencies.find((currency) => String(currency.id) === option.value))
        }
      />
      {/* WEB-QUIRK: web shows the rate for any currency id above 1, not "non-base". */}
      {Number(currencyId) > 1 ? (
        <AmountField control={control} name="exchange_rate" label={i.labels.exchangeRate} />
      ) : null}

      <SelectInput
        label={i.labels.unit}
        options={units.map((unit) => ({ value: String(unit.id), label: unitLabel(unit) }))}
        value={unitId ? String(unitId) : ''}
        error={errors.measurement_unit_id?.message}
        onChange={(option) => {
          const unit = units.find((candidate) => String(candidate.id) === option.value);
          setValue('measurement_unit_id', unit ? Number(unit.id) : null, {
            shouldDirty: true,
            shouldValidate: true,
          });
          setValue('measurement_unit', unit ?? null);
        }}
      />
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

      {quickAddOpen ? (
        <QuickAddLedger
          ledgerType="debit"
          heading={i.labels.quickAddLedger}
          onClose={() => setQuickAddOpen(false)}
          onNotice={onNotice}
          onAdded={selectLedger}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  flex: { flex: 1 },
  sideButton: { marginTop: 25 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8 },
});
