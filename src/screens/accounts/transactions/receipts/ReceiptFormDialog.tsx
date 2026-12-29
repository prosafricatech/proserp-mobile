import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useRef, useState } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, Dialog, Divider, HelperText, IconButton, Portal, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage } from '../../../../api/client';
import type { LedgerOption } from '../../../../api/modules/accounts/ledgers/services';
import { recurringTransactionsApi } from '../../../../api/modules/accounts/recurringTransactions/services';
import { receiptsApi } from '../../../../api/modules/accounts/transactions/receipts/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { applyServerErrors } from '../../../../auth/serverErrors';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import AmountField from '../../../../components/form/AmountField';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../../components/form/CostCenterMultiSelect';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import LedgerSelect, { useLedgerSelectOptions } from '../../../../components/form/LedgerSelect';
import { SelectInput, type SelectOption } from '../../../../components/form/SelectField';
import TextField from '../../../../components/form/TextField';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { useCurrencies } from '../../../masters/currencies/currencyQueries';
import QuickAddLedger from '../../ledgers/forms/QuickAddLedger';
import { ClosingNotice, RecurringAlert } from '../../recurringTransactions/recurringInputs';
import {
  buildScheduleBody,
  emptyScheduleForm,
  isScheduleFormComplete,
  type ScheduleForm,
} from '../../recurringTransactions/recurringUtils';
import ScheduleModeSection from '../../recurringTransactions/ScheduleModeSection';
import ReconciledCostCentersForm from '../ReconciledCostCentersForm';
import TransactionItemForm, {
  type TransactionItem,
  type TransactionItemFormHandle,
} from '../TransactionItemForm';
import TransactionItemRow from '../TransactionItemRow';
import { useInvalidateReceipt, type Receipt } from './receiptQueries';

const t = dictionary.accounts.forms.receipts.form;
const v = t.errors.validation;
const x = dictionary.accountsExtra.receiptsTransfers;
const tips = dictionary.tooltips;

// Web LedgerSelect allowedGroups of the receiving account.
const RECEIVING_GROUPS = ['Current Assets', 'Current Liabilities'];

type ReceiptFormValues = {
  id?: number;
  debit_ledger_id: number;
  // The currency of the receiving account (or of a line's ledger): while set, the currency and
  // the exchange rate are locked to it.
  form_ledger_currency_id?: number;
  reference?: string | null;
  narration: string;
  currency_id: number | null;
  // AmountField keeps the typed text; the schema turns it into a number.
  exchange_rate: number | string;
  cost_centers: CostCenterOption[];
  transactionDate: string;
  items: TransactionItem[];
};

// Fields a rejected save may name. Web only shows the reference one (under its field).
const SERVER_FIELDS = [
  'reference',
  'narration',
  'debit_ledger_id',
  'currency_id',
  'exchange_rate',
  'transactionDate',
  'cost_centers',
] as const;

// Web validationSchema.
const receiptSchema = (haveAllCostCenters: boolean) =>
  yup.object({
    narration: yup.string().typeError(v.narrationRequired).required(v.narrationRequired),
    debit_ledger_id: yup
      .number()
      .required(v.receivingAccountRequired)
      .positive(v.receivingAccountRequired)
      .typeError(v.receivingAccountRequired),
    currency_id: yup
      .number()
      .positive(v.currencyRequired)
      .required(v.currencyRequired)
      .typeError(v.currencyRequired),
    exchange_rate: yup
      .number()
      .positive(v.exchangeRateRequired)
      .required(v.exchangeRateRequired)
      .typeError(v.exchangeRateRequired),
    transactionDate: yup.string().required(v.dateRequired).typeError(v.dateRequired),
    items: yup.array().of(
      yup.object().shape({
        credit_ledger_id: yup.number().required(v.receiveFromRequired),
        description: yup.string().required(v.descriptionRequired),
        amount: yup.number().required(v.amountRequired).positive(v.amountPositive),
      })
    ),
    cost_centers: yup
      .array()
      .test(
        'cost-center-required',
        v.costCenterRequired,
        (value) => haveAllCostCenters || (!!value && value.length > 0)
      ),
  });

const ledgerCurrencyId = (ledgers: LedgerOption[], ledgerId?: number) =>
  ledgerId ? ledgers.find((ledger) => ledger.id === ledgerId)?.currency?.id : undefined;

// Web defaultValues. Each line gets its ledger's currency from the ledger options (web
// getInitialItems), so the line form can keep the currencies consistent.
const receiptDefaults = (
  receipt: Receipt | null,
  costCenters: CostCenterOption[],
  ledgers: LedgerOption[]
): ReceiptFormValues => ({
  id: receipt?.id,
  debit_ledger_id: receipt?.debit_ledger_id || 0,
  currency_id: receipt?.currency?.id || 1,
  exchange_rate: receipt?.exchange_rate || 1,
  cost_centers: receipt?.cost_centers || (costCenters.length === 1 ? costCenters : []),
  reference: receipt?.reference,
  narration: receipt?.narration || '',
  transactionDate: (receipt ? dayjs(receipt.transactionDate) : dayjs()).toISOString(),
  items: (receipt?.items ?? []).map((item) => ({
    ...item,
    item_form_ledger_currency_id:
      item.item_form_ledger_currency_id || ledgerCurrencyId(ledgers, item.credit_ledger_id),
  })),
});

export type ReceiptFormDialogProps = {
  onClose: () => void;
  // The receipt being edited (GET /accounts/receipts/{id}); a new receipt without it.
  receipt?: Receipt | null;
  // Web's success snackbar, shown by the opener because this dialog closes. Without it the
  // dialog shows the message itself before it closes.
  onNotice?: (message: string) => void;
};

// Port of live-repo accounts/transactions/receipts/ReceiptFormDialogContent.tsx as a whole
// dialog. A reconciled receipt only lets its cost centers change (ReconciledCostCentersForm).
export default function ReceiptFormDialog({
  onClose,
  receipt = null,
  onNotice,
}: ReceiptFormDialogProps) {
  const { ledgers, isLoading: ledgersLoading } = useLedgerSelectOptions();

  if (receipt?.is_reconciled) {
    return (
      <ReconciledCostCentersForm
        voucherNo={receipt.voucherNo}
        transactionDate={receipt.transactionDate}
        narration={receipt.narration ?? undefined}
        currentCostCenters={receipt.cost_centers ?? []}
        onClose={onClose}
        updateCostCenters={(costCenters) => receiptsApi.updateCostCenters(receipt.id, costCenters)}
      />
    );
  }

  // The lines of an edited receipt read their ledger currencies from the ledger options.
  if (receipt && ledgersLoading) {
    return (
      <FullScreenDialog
        title={format(t.title.edit, { voucherNo: receipt.voucherNo ?? '' })}
        closeLabel={t.buttons.cancel}
        onDismiss={onClose}
        loading
      />
    );
  }

  return <ReceiptForm receipt={receipt} ledgers={ledgers} onClose={onClose} onNotice={onNotice} />;
}

type ReceiptFormProps = {
  receipt: Receipt | null;
  ledgers: LedgerOption[];
  onClose: () => void;
  onNotice?: (message: string) => void;
};

function ReceiptForm({ receipt, ledgers, onClose, onNotice }: ReceiptFormProps) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const { receiptChanged } = useInvalidateReceipt();
  const currencies = useCurrencies();
  const costCenterChoices: CostCenterOption[] = authOrganization?.costCenters ?? [];
  const haveAllCostCenters = checkOrganizationPermission(PERMISSIONS.COST_CENTERS_ALL);

  // ---- Form state (web useState) ----
  const [showWarning, setShowWarning] = useState(false);
  const [clearFormKey, setClearFormKey] = useState(0);
  const [scheduleMode, setScheduleMode] = useState(false);
  const [scheduleForm, setScheduleForm] = useState<ScheduleForm>(() => emptyScheduleForm(''));
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [addedLedger, setAddedLedger] = useState<LedgerOption | null>(null);
  const [notice, setNotice] = useState('');
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  const [initialValues] = useState(() => receiptDefaults(receipt, costCenterChoices, ledgers));

  const {
    control,
    handleSubmit,
    setValue,
    getValues,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<ReceiptFormValues>({
    resolver: yupResolver(
      receiptSchema(haveAllCostCenters)
    ) as unknown as Resolver<ReceiptFormValues>,
    defaultValues: initialValues,
  });
  const [
    transactionDate,
    debitLedgerId,
    currencyId,
    formLedgerCurrencyId,
    costCenters,
    items,
    narration,
  ] = useWatch({
    control,
    name: [
      'transactionDate',
      'debit_ledger_id',
      'currency_id',
      'form_ledger_currency_id',
      'cost_centers',
      'items',
      'narration',
    ],
  });

  // ---- Save (web addReceipt / updateReceipt) ----
  const finish = (message?: string) => {
    if (message && !onNotice) {
      setDoneMessage(message);
      return;
    }
    if (message) onNotice?.(message);
    onClose();
  };

  const save = useMutation({
    mutationFn: (values: ReceiptFormValues) => {
      if (receipt) return receiptsApi.update({ ...values, id: receipt.id });
      // In schedule mode the same form saves a schedule instead of posting now.
      if (scheduleMode) {
        return recurringTransactionsApi.create(
          buildScheduleBody(
            'receipt',
            {
              ...values,
              cost_centers: values.cost_centers.map((costCenter) => ({
                id: Number(costCenter.id),
              })),
            },
            scheduleForm
          )
        );
      }
      return receiptsApi.add(values);
    },
    onSuccess: (data) => {
      receiptChanged({ id: receipt?.id, scheduled: !receipt && scheduleMode });
      finish(data?.message);
    },
    onError: (error) => {
      applyServerErrors(error, setError, SERVER_FIELDS);
      setNotice(getErrorMessage(error));
    },
  });

  // ---- Currency (web applyCurrencyLock) ----
  const exchangeRateOf = (id?: number) =>
    currencies.find((currency) => Number(currency.id) === id)?.exchangeRate || 1;

  // A ledger with its own currency locks the receipt to that currency and its rate; a ledger
  // without one unlocks the selector and leaves the chosen currency as it is.
  const applyCurrencyLock = (id?: number) => {
    if (!id) {
      setValue('form_ledger_currency_id', undefined, { shouldValidate: true });
      return;
    }
    setValue('form_ledger_currency_id', id, { shouldValidate: true, shouldDirty: true });
    setValue('currency_id', id, { shouldValidate: true, shouldDirty: true });
    setValue('exchange_rate', exchangeRateOf(id), { shouldValidate: true, shouldDirty: true });
  };

  const currencyOptions: SelectOption[] = currencies.map((currency) => ({
    value: String(currency.id),
    label: `${currency.name_plural} (${currency.symbol})`,
  }));

  // Web CurrencySelector onChange: the currency's own rate replaces the typed one.
  const changeCurrency = (option: SelectOption) => {
    const currency = currencies.find((item) => String(item.id) === option.value);
    setValue('currency_id', currency ? Number(currency.id) : null, {
      shouldDirty: true,
      shouldValidate: true,
    });
    clearErrors('exchange_rate');
    setValue('exchange_rate', currency?.exchangeRate ? currency.exchangeRate : 1);
  };

  // ---- Receiving account ----
  const changeReceivingAccount = (ledger: LedgerOption | null) => {
    applyCurrencyLock(ledger?.currency?.id);
    setValue('debit_ledger_id', ledger ? ledger.id : 0, {
      shouldValidate: true,
      shouldDirty: true,
    });
  };

  // Web shows the selected account from all ledgers (an edited receipt's account may sit outside
  // the allowed groups) and a quick-added one before the options reload.
  const selectedLedger =
    ledgers.find((ledger) => ledger.id === debitLedgerId) ??
    (addedLedger?.id === debitLedgerId ? addedLedger : null);

  // ---- Lines ----
  // Web keeps the lines in useState and copies them into the form in an effect. Here the form
  // holds them (setValue and getValues are synchronous), so the lines that "Add and Submit"
  // applies are already in the form values when the receipt is submitted in the same press.
  const setItems: React.Dispatch<React.SetStateAction<TransactionItem[]>> = (update) => {
    const current = getValues('items');
    setValue('items', typeof update === 'function' ? update(current) : update);
  };

  const total = items.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const costCenterIds = costCenters.map((costCenter) => Number(costCenter.id));

  // ---- Line forms ----
  // The open line forms: the add form (-1) and the rows being edited (by index).
  const lineForms = useRef(new Map<number, TransactionItemFormHandle>());
  const trackLineForm = (index: number, form: TransactionItemFormHandle | null) => {
    if (form) lineForms.current.set(index, form);
    else lineForms.current.delete(index);
  };
  // A line form holds input that is not on the list (web isDirty).
  const hasUnsavedLine = () => [...lineForms.current.values()].some((form) => form.isDirty());

  // Applies the line forms that hold input; false when one of them is invalid. The add form goes
  // first and the run stops at the first invalid form: applying a row re-keys the add form, which
  // would wipe the add form's input and errors if it had failed.
  const applyLineForms = () => {
    const forms = [...lineForms.current].sort(([a], [b]) => a - b);
    for (const [, form] of forms) {
      if (form.isDirty() && !form.submit()) return false;
    }
    return true;
  };

  // ---- Submit ----
  // Web handleSubmitForm: only the line fields the backend reads are sent.
  const submitForm = (values: ReceiptFormValues) =>
    save.mutate({
      ...values,
      items: values.items.map((item) => ({
        credit_ledger_id: item.credit_ledger_id,
        item_form_ledger_currency_id: item.item_form_ledger_currency_id,
        amount: item.amount,
        description: item.description,
        relatable_type: item.relatable_type || undefined,
        relatable_id: item.relatable_id || undefined,
        relatable_kind: item.relatable_kind || undefined,
      })),
    });

  // Web onSubmit: at least one line; a line form holding a line that is not on the list asks
  // whether to add it first. "Add and Submit" has just applied those forms, so it skips that
  // question (`skipLineCheck`).
  // Deviation (user decision, 2026-12-23): web reads one isDirty flag that every line form sets.
  // A row editor that opens clears it, so a typed line is dropped unasked, and a row edit finished
  // with Done leaves it set, so the next Submit asks about nothing. Mobile asks each open form.
  const submit = (skipLineCheck = false) =>
    handleSubmit(async () => {
      if (getValues('items').length === 0) {
        clearErrors('items');
        setError('items', { type: 'manual', message: v.itemsRequired });
        return;
      }
      if (!skipLineCheck && hasUnsavedLine()) {
        setShowWarning(true);
      } else {
        await handleSubmit(submitForm)();
      }
    })();

  const submitWithoutAdd = () => {
    void handleSubmit(submitForm)();
    setShowWarning(false);
    setClearFormKey((key) => key + 1);
  };

  // Web raises submitItemForm: every open line form applies its line, and the add form's line
  // then posts the form values as they are, without narrowing the lines like submitForm.
  // Deviation (user decision, 2026-12-23): web posts the lines it held before that add (its form
  // copy is updated by an effect), an untouched add form fails with "required" errors, and a row
  // edit alone never saves. Mobile applies the line forms that hold input and, when they are all
  // valid, submits the receipt once with the updated lines, through Submit's checks and
  // submitForm's payload.
  const addAndSubmitRunning = useRef(false);
  const addAndSubmit = async () => {
    // A second press while the first one runs does nothing.
    if (addAndSubmitRunning.current) return;
    addAndSubmitRunning.current = true;
    setShowWarning(false);
    try {
      if (applyLineForms()) await submit(true);
    } finally {
      addAndSubmitRunning.current = false;
    }
  };

  // ---- Date limits (web DateTimePicker minDate / maxDate) ----
  const canBackdate = checkOrganizationPermission([
    PERMISSIONS.ACCOUNTS_TRANSACTIONS_BACKDATE,
    PERMISSIONS.RECEIPTS_BACKDATE,
  ]);
  const canPostdate = checkOrganizationPermission([
    PERMISSIONS.ACCOUNTS_TRANSACTIONS_POSTDATE,
    PERMISSIONS.RECEIPTS_POSTDATE,
  ]);
  const minDate = canBackdate
    ? authOrganization?.organization.recording_start_date
    : dayjs().startOf('day').toISOString();
  const maxDate = canPostdate
    ? dayjs().add(10, 'year').endOf('year').toISOString()
    : dayjs().endOf('day').toISOString();

  if (doneMessage !== null) return <ClosingNotice message={doneMessage} onClose={onClose} />;

  return (
    <>
      <FullScreenDialog
        title={receipt ? format(t.title.edit, { voucherNo: receipt.voucherNo ?? '' }) : t.title.new}
        closeLabel={t.buttons.cancel}
        onDismiss={onClose}
        dismissable={!save.isPending}
        notice={notice}
        onNoticeDismiss={() => setNotice('')}
        footer={
          <>
            <Button onPress={onClose} disabled={save.isPending}>
              {t.buttons.cancel}
            </Button>
            <Button
              mode="contained"
              loading={save.isPending}
              disabled={save.isPending || (scheduleMode && !isScheduleFormComplete(scheduleForm))}
              onPress={() => void submit()}
            >
              {scheduleMode ? t.buttons.createSchedule : t.buttons.submit}
            </Button>
          </>
        }
      >
        {/* Web disables the date while the form creates a schedule (the schedule has its own). */}
        <View
          pointerEvents={scheduleMode ? 'none' : 'auto'}
          accessibilityState={{ disabled: scheduleMode }}
          style={scheduleMode ? styles.disabled : undefined}
        >
          <DateTimeInput
            label={t.labels.date}
            value={transactionDate || null}
            minDate={minDate}
            maxDate={maxDate}
            error={errors.transactionDate?.message}
            onChange={(value) =>
              setValue('transactionDate', value ?? '', { shouldValidate: true, shouldDirty: true })
            }
          />
        </View>

        <View style={styles.row}>
          <View style={styles.flex}>
            <LedgerSelect
              label={t.labels.receivingAccountDebit}
              value={debitLedgerId || null}
              addedLedger={selectedLedger}
              allowedGroups={RECEIVING_GROUPS}
              error={errors.debit_ledger_id?.message}
              onChange={changeReceivingAccount}
            />
          </View>
          {/* WEB-QUIRK: web offers the quick add without checking AccountsMasters:Create. */}
          <IconButton
            icon="plus"
            mode="outlined"
            style={styles.sideButton}
            accessibilityLabel={tips.addNewDebit}
            onPress={() => setQuickAddOpen(true)}
          />
        </View>

        <TextField control={control} name="reference" label={t.labels.reference} />

        <SelectInput
          label={x.form.currency}
          options={currencyOptions}
          value={currencyId ? String(currencyId) : ''}
          error={errors.currency_id?.message}
          disabled={!!formLedgerCurrencyId}
          onChange={changeCurrency}
        />

        {Number(currencyId) > 1 ? (
          <AmountField
            control={control}
            name="exchange_rate"
            label={t.labels.exchangeRate}
            disabled={!!formLedgerCurrencyId}
          />
        ) : null}

        <View>
          <CostCenterMultiSelect
            label={t.labels.costCenters}
            value={costCenters}
            onChange={(value) =>
              setValue('cost_centers', value, { shouldValidate: true, shouldDirty: true })
            }
          />
          <HelperText type="error" visible={!!errors.cost_centers?.message}>
            {errors.cost_centers?.message}
          </HelperText>
        </View>

        <TransactionItemForm
          key={clearFormKey}
          ref={(form) => trackLineForm(-1, form)}
          setClearFormKey={setClearFormKey}
          items={items}
          setItems={setItems}
          isReceipt
          selectedCurrencyId={Number(currencyId)}
          onLedgerCurrencyDetected={applyCurrencyLock}
          costCenterIds={costCenterIds}
        />

        {errors.items?.message && items.length < 1 ? (
          <RecurringAlert tone="error">{errors.items.message}</RecurringAlert>
        ) : null}

        {items.map((item, index) => (
          <TransactionItemRow
            // Web keys the rows by position too.
            key={index}
            formRef={(form) => trackLineForm(index, form)}
            setClearFormKey={setClearFormKey}
            selectedCurrencyId={Number(currencyId)}
            index={index}
            item={item}
            items={items}
            setItems={setItems}
            isReceipt
            costCenterIds={costCenterIds}
          />
        ))}

        <Divider />
        <Text
          accessibilityLabel={`${x.form.total} ${total.toLocaleString('en-US')}`}
          style={[styles.total, { color: palette.textPrimary }]}
        >
          {total.toLocaleString('en-US')}
        </Text>

        <TextField
          control={control}
          name="narration"
          label={t.labels.narration}
          multiline
          numberOfLines={2}
        />

        <ScheduleModeSection
          hidden={!!receipt}
          enabled={scheduleMode}
          onEnabledChange={setScheduleMode}
          form={scheduleForm}
          setForm={setScheduleForm}
          narration={narration}
        />
      </FullScreenDialog>

      {/* Web "Unsaved Changes" dialog: a line form still holds a line that was not added. */}
      <Portal>
        <Dialog visible={showWarning} onDismiss={() => setShowWarning(false)}>
          <View style={styles.dialogTitleRow}>
            <Dialog.Title style={styles.flex}>{t.dialogs.unsavedChanges.title}</Dialog.Title>
            <IconButton
              icon="close-circle-outline"
              iconColor={palette.primary}
              accessibilityLabel={tips.close}
              onPress={() => setShowWarning(false)}
            />
          </View>
          <Dialog.Content>
            <Text style={{ color: palette.textPrimary }}>{t.dialogs.unsavedChanges.message}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => void addAndSubmit()}>
              {t.dialogs.unsavedChanges.addAndSubmit}
            </Button>
            <Button textColor={palette.secondary} onPress={submitWithoutAdd}>
              {t.dialogs.unsavedChanges.submitWithoutAdd}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      {quickAddOpen ? (
        <QuickAddLedger
          ledgerType="debit"
          onClose={() => setQuickAddOpen(false)}
          onNotice={setNotice}
          onAdded={(ledger) => {
            // Web LedgerSelect selects the added ledger through its onChange.
            setAddedLedger(ledger);
            changeReceivingAccount(ledger);
          }}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  flex: { flex: 1 },
  // Lines the side button up with the input (the field label sits above it).
  sideButton: { marginTop: 25 },
  disabled: { opacity: 0.5 },
  total: { fontFamily: fonts.semiBold, fontSize: 22, textAlign: 'right', paddingRight: 8 },
  dialogTitleRow: { flexDirection: 'row', alignItems: 'center', paddingRight: 8 },
});
