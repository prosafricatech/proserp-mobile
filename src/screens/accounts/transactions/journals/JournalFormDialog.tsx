import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import dayjs from 'dayjs';
import React, { useMemo, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, Dialog, Divider, HelperText, IconButton, Portal, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../api/client';
import type { LedgerOption } from '../../../../api/modules/accounts/ledgers/services';
import { recurringTransactionsApi } from '../../../../api/modules/accounts/recurringTransactions/services';
import { journalsApi } from '../../../../api/modules/accounts/transactions/journals/services';
import type { Currency } from '../../../../api/modules/masters/types';
import { useAuth } from '../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import { formatCommaSeparatedValue } from '../../../../components/form/AmountField';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../../components/form/CostCenterMultiSelect';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { useLedgerSelectOptions } from '../../../../components/form/LedgerSelect';
import { SelectInput } from '../../../../components/form/SelectField';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { useCurrenciesQuery } from '../../../masters/currencies/currencyQueries';
import {
  ClosingNotice,
  LabeledInput,
  RecurringAlert,
} from '../../recurringTransactions/recurringInputs';
import { recurringKeys } from '../../recurringTransactions/recurringQueries';
import {
  buildScheduleBody,
  emptyScheduleForm,
  isScheduleFormComplete,
  type ScheduleForm,
} from '../../recurringTransactions/recurringUtils';
import ScheduleModeSection from '../../recurringTransactions/ScheduleModeSection';
import ReconciledCostCentersForm from '../ReconciledCostCentersForm';
import { onePerType, transactionKeys, useTransactionDateBounds } from '../transactionHelpers';
import JournalItemForm, { type JournalItemFormHandle } from './JournalItemForm';
import JournalItemRow from './JournalItemRow';
import type { JournalDetails, JournalLine } from './journalQueries';

const f = dictionary.accounts.forms.journals.form;
const v = f.errors.validation;
const extra = dictionary.accountsExtra.journalsRecurring.journalForm;
const tips = dictionary.tooltips;

const NO_CURRENCIES: Currency[] = [];

export type JournalFormDialogProps = {
  onClose: () => void;
  // The voucher to edit or duplicate (GET /accounts/journal_vouchers/{id}).
  journal?: JournalDetails | null;
  isDuplicate?: boolean;
  isEdit?: boolean;
  // The caller is still fetching the voucher (web shows skeletons meanwhile).
  loading?: boolean;
  // Web's success snackbar, shown by the caller once the dialog has closed. Without it the dialog
  // shows the message itself before it closes.
  onNotice?: (message: string) => void;
};

type FormValues = {
  id?: number;
  reference?: string | null;
  narration: string;
  currency_id: number | null;
  // The typed text while editing; a number once validated.
  exchange_rate: number | string;
  cost_centers: CostCenterOption[];
  transactionDate: string;
  items: JournalLine[];
};

// A line as the backend receives it.
type PayloadLine = Pick<
  JournalLine,
  | 'debit_ledger_id'
  | 'debit_ledger_currency_id'
  | 'credit_ledger_id'
  | 'credit_ledger_currency_id'
  | 'amount'
  | 'description'
  | 'relatable_type'
  | 'relatable_id'
>;
type JournalBody = Omit<FormValues, 'items'> & { items: PayloadLine[] };

const formTitle = ({
  journal,
  isDuplicate,
  isEdit,
}: Pick<JournalFormDialogProps, 'journal' | 'isDuplicate' | 'isEdit'>) =>
  isDuplicate
    ? format(f.title.duplicate, { voucherNo: journal?.voucherNo ?? '' })
    : isEdit
      ? format(f.title.edit, { voucherNo: journal?.voucherNo ?? '' })
      : f.title.new;

// The first line with a foreign-currency ledger decides the voucher's currency (web items effect).
const detectForeignCurrency = (lines: JournalLine[]) =>
  lines.find((line) => line.debit_ledger_currency_id || line.credit_ledger_currency_id)
    ?.debit_ledger_currency_id ||
  lines.find((line) => line.credit_ledger_currency_id)?.credit_ledger_currency_id;

// Port of live-repo accounts/transactions/journals/JournalFormDialogContent.tsx as a whole dialog:
// new, edit and duplicate journal vouchers. A reconciled voucher only has its cost centers edited
// (ReconciledCostCentersForm). With the schedule switched on, the form creates a recurring schedule
// instead of posting the voucher.
export default function JournalFormDialog(props: JournalFormDialogProps) {
  const { journal, isDuplicate = false, loading = false, onClose, onNotice } = props;

  if (!loading && journal?.is_reconciled && !isDuplicate) {
    return (
      <ReconciledCostCentersForm
        voucherNo={journal.voucherNo}
        transactionDate={journal.transaction_date}
        narration={journal.narration}
        currentCostCenters={journal.cost_centers || []}
        onClose={onClose}
        updateCostCenters={(costCenters) => journalsApi.updateCostCenters(journal.id, costCenters)}
        onNotice={onNotice}
      />
    );
  }

  return <JournalFormLoader {...props} />;
}

// Web reads the ledgers and currencies from app-wide providers that are already loaded. The form
// waits for both, so the currency lock of an existing voucher is worked out from them once.
function JournalFormLoader(props: JournalFormDialogProps) {
  const { ledgers, isLoading: ledgersLoading } = useLedgerSelectOptions();
  // The currency list every form shares (currencyKeys.options), with its loading state.
  const currenciesQuery = useCurrenciesQuery();

  if (props.loading || ledgersLoading || currenciesQuery.isPending) {
    return (
      <FullScreenDialog
        title={props.loading ? '' : formTitle(props)}
        closeLabel={f.buttons.cancel}
        onDismiss={props.onClose}
        loading
      />
    );
  }

  return (
    <JournalForm {...props} ledgers={ledgers} currencies={currenciesQuery.data ?? NO_CURRENCIES} />
  );
}

type JournalFormProps = JournalFormDialogProps & {
  ledgers: LedgerOption[];
  currencies: Currency[];
};

function JournalForm({
  journal = null,
  isDuplicate = false,
  isEdit = false,
  onClose,
  onNotice,
  ledgers,
  currencies,
}: JournalFormProps) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const organizationCostCenters = authOrganization?.costCenters ?? [];
  const queryClient = useQueryClient();
  const haveAllCostCenters = checkOrganizationPermission(PERMISSIONS.COST_CENTERS_ALL);
  const { minDate, maxDate } = useTransactionDateBounds(
    [PERMISSIONS.ACCOUNTS_TRANSACTIONS_BACKDATE, PERMISSIONS.JOURNAL_VOUCHERS_BACKDATE],
    [PERMISSIONS.ACCOUNTS_TRANSACTIONS_POSTDATE, PERMISSIONS.JOURNAL_VOUCHERS_POSTDATE]
  );

  const [notice, setNotice] = useState('');
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  const [serverError, setServerError] = useState<Record<string, string> | null>(null);
  const [showWarning, setShowWarning] = useState(false);
  const [clearFormKey, setClearFormKey] = useState(0);
  const [scheduleMode, setScheduleMode] = useState(false);
  const [scheduleForm, setScheduleForm] = useState<ScheduleForm>(() => emptyScheduleForm(''));

  const rateOf = (currencyId?: number) =>
    (currencyId &&
      currencies.find((currency) => Number(currency.id) === currencyId)?.exchangeRate) ||
    1;

  // ---- Initial lines (web getInitialItems) and the currency lock they set ----

  const [initial] = useState(() => {
    const ledgerCurrencyId = (ledgerId?: number) =>
      ledgerId ? ledgers.find((ledger) => ledger.id === ledgerId)?.currency?.id : undefined;
    const items: JournalLine[] = (journal?.items ?? []).map((item) => ({
      ...item,
      // A duplicate is a fresh voucher: carrying the invoice link over would count the same
      // invoice as settled twice.
      ...(isDuplicate ? { relatable_type: null, relatable_id: null, relatableNo: undefined } : {}),
      debit_ledger_currency_id:
        item.debit_ledger_currency_id || ledgerCurrencyId(item.debit_ledger_id),
      credit_ledger_currency_id:
        item.credit_ledger_currency_id || ledgerCurrencyId(item.credit_ledger_id),
    }));
    return { items, lockedCurrencyId: detectForeignCurrency(items) ?? null };
  });
  const [lockedCurrencyId, setLockedCurrencyId] = useState<number | null>(initial.lockedCurrencyId);

  // ---- Form ----

  const schema = useMemo(
    () =>
      yup.object({
        narration: yup.string().required(v.narrationRequired).typeError(v.narrationRequired),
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
        transactionDate: yup.string().required(v.dateRequired),
        items: yup.array().min(1, v.itemsRequired).required(v.itemsRequired),
        cost_centers: yup
          .array()
          .test(
            'cost-center-required',
            v.costCenterRequired,
            (value) => haveAllCostCenters || (!!value && value.length > 0)
          ),
      }),
    [haveAllCostCenters]
  );

  const {
    handleSubmit,
    setError,
    setValue,
    getValues,
    clearErrors,
    control,
    formState: { errors, isSubmitted },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    defaultValues: {
      // WEB-QUIRK: a duplicate also sends the original voucher's id to the add endpoint.
      id: journal?.id,
      reference: journal?.reference,
      narration: journal?.narration || '',
      // WEB-QUIRK: when a line uses a foreign-currency ledger, the voucher is locked to that
      // currency and its saved exchange rate is replaced by the currency's current rate.
      currency_id: initial.lockedCurrencyId ?? journal?.currency_id ?? journal?.currency?.id ?? 1,
      exchange_rate: initial.lockedCurrencyId
        ? rateOf(initial.lockedCurrencyId)
        : journal?.exchange_rate || 1,
      cost_centers:
        journal?.cost_centers ||
        (organizationCostCenters.length === 1 ? organizationCostCenters : []),
      transactionDate: (isEdit && journal?.transaction_date
        ? dayjs(journal.transaction_date)
        : dayjs()
      ).toISOString(),
      items: initial.items,
    },
  });

  const [items, currencyId, exchangeRate, costCenters, narration, reference, transactionDate] =
    useWatch({
      control,
      name: [
        'items',
        'currency_id',
        'exchange_rate',
        'cost_centers',
        'narration',
        'reference',
        'transactionDate',
      ],
    });
  const costCenterIds = costCenters?.map((costCenter) => Number(costCenter.id));
  const selectedCurrencyId = currencyId || undefined;

  const currencyOptions = useMemo(
    () =>
      currencies.map((currency) => ({
        value: String(currency.id),
        label: `${currency.name_plural} (${currency.symbol})`,
      })),
    [currencies]
  );

  // ---- Currency lock (web applyJournalCurrencyLock) ----

  const applyCurrencyLock = (lockId?: number) => {
    if (!lockId) {
      setLockedCurrencyId(null);
      return;
    }
    setLockedCurrencyId(lockId);
    setValue('currency_id', lockId, { shouldDirty: true, shouldValidate: true });
    setValue('exchange_rate', rateOf(lockId), { shouldDirty: true, shouldValidate: true });
  };

  // Web keeps the lines in state and copies them into the form in an effect that also re-applies
  // the currency lock from the first foreign-currency line. Here each change starts from the
  // form's current lines (getValues is synchronous), so the add form and row edits that "Add and
  // Submit" applies in one press all land before the voucher is submitted.
  const updateItems = (update: (current: JournalLine[]) => JournalLine[]) => {
    const next = update(getValues('items'));
    setValue('items', next);
    const detected = detectForeignCurrency(next);
    if (detected) applyCurrencyLock(detected);
    else setLockedCurrencyId(null);
  };

  // ---- Lines ----

  const addLine = (line: JournalLine) => {
    updateItems((current) => [...current, line]);
    // Web re-keys the add form, which clears it.
    setClearFormKey((key) => key + 1);
  };

  const replaceLine = (index: number, line: JournalLine) => {
    updateItems((current) => current.map((existing, i) => (i === index ? line : existing)));
    // WEB-QUIRK: saving an edited row re-keys the add form too, clearing a line typed there.
    setClearFormKey((key) => key + 1);
  };

  const removeLine = (index: number) =>
    updateItems((current) => current.filter((_, i) => i !== index));

  // ---- Line forms ----

  // The open line forms: the add form (-1) and the rows being edited (by index).
  const lineForms = useRef(new Map<number, JournalItemFormHandle>());
  const trackLineForm = (index: number, form: JournalItemFormHandle | null) => {
    if (form) lineForms.current.set(index, form);
    else lineForms.current.delete(index);
  };
  // A line form holds values that were not added (web isDirty).
  const hasUnsavedLine = () => [...lineForms.current.values()].some((form) => form.isDirty());

  // Applies the line forms that hold input, one after the other; false when one of them is
  // invalid. The add form goes first and the run stops at the first invalid form: applying a row
  // re-keys the add form, which would wipe the add form's input and errors if it had failed. Each
  // form is looked up when its turn comes, so a re-render between two of them changes nothing.
  const applyLineForms = async () => {
    const keys = [...lineForms.current.keys()].sort((a, b) => a - b);
    for (const key of keys) {
      const form = lineForms.current.get(key);
      if (form?.isDirty() && !(await form.submitFromWarning())) return false;
    }
    return true;
  };

  // ---- Save (web addJournal / updateJournal) ----

  const finish = (message?: string) => {
    // Web only shows a snackbar when the backend sends a message.
    if (!message) onClose();
    else if (onNotice) {
      onNotice(message);
      onClose();
    } else setDoneMessage(message);
  };

  const save = useMutation({
    mutationFn: (body: JournalBody) => {
      // In schedule mode the same form saves a schedule instead of posting now.
      if (scheduleMode) {
        return recurringTransactionsApi.create(
          buildScheduleBody(
            'journal_voucher',
            {
              ...body,
              cost_centers: body.cost_centers.map((costCenter) => ({ id: Number(costCenter.id) })),
            },
            scheduleForm
          )
        );
      }
      return isEdit ? journalsApi.update({ ...body, id: Number(body.id) }) : journalsApi.add(body);
    },
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: transactionKeys.all(organizationId) });
      // Web refreshes only the transactions; the new schedule also shows in Recurring Transactions.
      if (scheduleMode) {
        void queryClient.invalidateQueries({ queryKey: recurringKeys.all(organizationId) });
      }
      finish(data?.message);
    },
    onError: (error) => {
      // Web shows the backend's reference error under the Reference field.
      if (isAxiosError(error) && error.response?.status === 400) {
        setServerError(getFieldErrors(error));
      }
      setNotice(getErrorMessage(error));
    },
  });

  // Web handleSubmitForm.
  const saveVoucher = (values: FormValues) => {
    const lines = values.items;
    const hasDifferentForeignCurrencies = lines.some(
      (line) =>
        !!line.debit_ledger_currency_id &&
        !!line.credit_ledger_currency_id &&
        line.debit_ledger_currency_id !== line.credit_ledger_currency_id
    );
    if (hasDifferentForeignCurrencies) {
      setError('currency_id', { type: 'manual', message: v.foreignCurrencies });
      return;
    }

    save.mutate({
      ...values,
      items: lines.map((line) => ({
        debit_ledger_id: line.debit_ledger_id,
        debit_ledger_currency_id: line.debit_ledger_currency_id,
        credit_ledger_id: line.credit_ledger_id,
        credit_ledger_currency_id: line.credit_ledger_currency_id,
        amount: line.amount,
        description: line.description,
        // Recurring schedules can't point at one specific invoice.
        ...(!scheduleMode && line.relatable_type && line.relatable_id
          ? { relatable_type: line.relatable_type, relatable_id: line.relatable_id }
          : {}),
      })),
    });
  };

  // Web onSubmit: at least one line; a line left in a line form first asks whether to add it.
  // "Add and Submit" has just applied those forms, so it skips that question (`skipLineCheck`).
  // Deviation (user decision, 2026-12-23): web reads one isDirty flag that every line form sets.
  // A row editor that opens clears it, so a typed line is dropped unasked, and a row edit finished
  // with Done leaves it set, so the next Submit asks about nothing. Mobile asks each open form.
  const submit = (skipLineCheck = false) =>
    handleSubmit((values) => {
      if (values.items.length === 0) {
        clearErrors('items');
        setError('items', { type: 'manual', message: v.itemsRequired });
        return;
      }
      if (!skipLineCheck && hasUnsavedLine()) {
        setShowWarning(true);
        return;
      }
      saveVoucher(values);
    })();

  // Web raises submitItemForm: every open line form applies its line, and the add form's line
  // then posts the form values as they are: no foreign currency check, lines not narrowed.
  // Deviation (user decision, 2026-12-23): web posts the lines it held before that add (its form
  // copy is updated by an effect), an untouched add form fails with "required" errors, and a row
  // edit alone never saves. Mobile applies the line forms that hold input and, when they are all
  // valid, saves the voucher once with the updated lines, through Submit's checks and payload.
  const addAndSubmitRunning = useRef(false);
  const addAndSubmit = async () => {
    // A second press while the first one runs does nothing.
    if (addAndSubmitRunning.current) return;
    addAndSubmitRunning.current = true;
    setShowWarning(false);
    try {
      if (await applyLineForms()) await submit(true);
    } finally {
      addAndSubmitRunning.current = false;
    }
  };

  // "Submit without add": the pending line is dropped.
  const submitWithoutAdd = () => {
    void handleSubmit(saveVoucher)();
    setShowWarning(false);
    setClearFormKey((key) => key + 1);
  };

  // ---- Field changes ----

  const changeCurrency = (value: string) => {
    const selected = currencies.find((currency) => String(currency.id) === value);
    setValue('currency_id', selected ? Number(selected.id) : null, {
      shouldDirty: true,
      shouldValidate: true,
    });
    clearErrors('exchange_rate');
    setValue('exchange_rate', selected?.exchangeRate ? selected.exchangeRate : 1);
  };

  const changeExchangeRate = (text: string) => {
    const raw = text.replace(/,/g, '');
    if (raw !== '' && !/^\d*\.?\d*$/.test(raw)) return;
    // Web: an emptied field becomes 0.
    setValue('exchange_rate', raw === '' ? 0 : raw, { shouldValidate: true, shouldDirty: true });
  };

  if (doneMessage !== null) return <ClosingNotice message={doneMessage} onClose={onClose} />;

  const totalAmount = items.reduce((total, item) => total + Number(item.amount || 0), 0);

  return (
    <>
      <FullScreenDialog
        title={formTitle({ journal, isDuplicate, isEdit })}
        closeLabel={f.buttons.cancel}
        onDismiss={onClose}
        dismissable={!save.isPending}
        notice={notice}
        onNoticeDismiss={() => setNotice('')}
        footer={
          <>
            <Button mode="outlined" onPress={onClose} disabled={save.isPending}>
              {f.buttons.cancel}
            </Button>
            <Button
              mode="contained"
              loading={save.isPending}
              disabled={save.isPending || (scheduleMode && !isScheduleFormComplete(scheduleForm))}
              onPress={() => void submit()}
            >
              {scheduleMode ? f.buttons.createSchedule : f.buttons.submit}
            </Button>
          </>
        }
      >
        {/* A schedule posts on its own dates, so the journal date is locked in schedule mode. */}
        <View
          pointerEvents={scheduleMode ? 'none' : 'auto'}
          accessibilityState={{ disabled: scheduleMode }}
          style={scheduleMode ? styles.disabled : undefined}
        >
          <DateTimeInput
            label={f.labels.date}
            value={transactionDate || null}
            minDate={minDate}
            maxDate={maxDate}
            error={errors.transactionDate?.message}
            onChange={(value) =>
              setValue('transactionDate', value ?? '', { shouldValidate: true, shouldDirty: true })
            }
          />
        </View>

        <View>
          <SelectInput
            label={extra.currency}
            options={currencyOptions}
            value={currencyId ? String(currencyId) : ''}
            error={errors.currency_id?.message}
            disabled={!!lockedCurrencyId}
            onChange={(option) => changeCurrency(option.value)}
          />
        </View>

        {/* WEB-QUIRK: any currency id above 1 is treated as a foreign currency. */}
        {Number(currencyId) > 1 ? (
          <LabeledInput
            label={f.labels.exchangeRate}
            value={formatCommaSeparatedValue(exchangeRate)}
            keyboardType="decimal-pad"
            disabled={!!lockedCurrencyId}
            error={errors.exchange_rate?.message}
            onChangeText={changeExchangeRate}
          />
        ) : null}

        <LabeledInput
          label={f.labels.reference}
          value={reference ?? ''}
          error={serverError?.reference}
          onChangeText={(text) => {
            setValue('reference', text);
            setServerError(null);
          }}
        />

        <View>
          <CostCenterMultiSelect
            label={f.labels.costCenters}
            value={costCenters ?? []}
            onChange={(next) =>
              setValue('cost_centers', onePerType(next), {
                shouldValidate: true,
                shouldDirty: true,
              })
            }
          />
          {errors.cost_centers?.message ? (
            <HelperText type="error" visible>
              {errors.cost_centers.message}
            </HelperText>
          ) : null}
        </View>

        {/* The add form and the added lines. */}
        <JournalItemForm
          key={clearFormKey}
          ref={(form) => trackLineForm(-1, form)}
          ledgers={ledgers}
          selectedCurrencyId={selectedCurrencyId}
          onLedgerCurrencyDetected={applyCurrencyLock}
          allowInvoiceLink={!scheduleMode}
          costCenterIds={costCenterIds}
          onSubmit={addLine}
          onNotice={setNotice}
        />

        {errors.items?.message && items.length < 1 ? (
          <RecurringAlert tone="error">{errors.items.message}</RecurringAlert>
        ) : null}

        {items.map((item, index) => (
          <JournalItemRow
            // Web keys the rows by position.
            key={index}
            formRef={(form) => trackLineForm(index, form)}
            item={item}
            index={index}
            ledgers={ledgers}
            selectedCurrencyId={selectedCurrencyId}
            allowInvoiceLink={!scheduleMode}
            costCenterIds={costCenterIds}
            onReplace={replaceLine}
            onRemove={removeLine}
            onNotice={setNotice}
          />
        ))}

        <Divider />
        <Text
          accessibilityLabel={`${tips.totalAmount}: ${totalAmount.toLocaleString()}`}
          style={[styles.total, { color: palette.textPrimary }]}
        >
          {totalAmount.toLocaleString()}
        </Text>

        <LabeledInput
          label={f.labels.narration}
          value={narration}
          multiline
          error={errors.narration?.message}
          onChangeText={(text) => setValue('narration', text, { shouldValidate: isSubmitted })}
        />

        <ScheduleModeSection
          hidden={isEdit}
          enabled={scheduleMode}
          onEnabledChange={setScheduleMode}
          form={scheduleForm}
          setForm={setScheduleForm}
          narration={narration}
        />
      </FullScreenDialog>

      {/* Web's "Unsaved Changes" dialog: a line form still holds values. */}
      <Portal>
        <Dialog visible={showWarning} onDismiss={() => setShowWarning(false)}>
          <View style={styles.warningTitle}>
            <Text variant="titleLarge" style={styles.flex}>
              {f.dialogs.unsavedChanges.title}
            </Text>
            <IconButton
              icon="close-circle-outline"
              iconColor={palette.primary}
              accessibilityLabel={tips.close}
              onPress={() => setShowWarning(false)}
            />
          </View>
          <Dialog.Content>
            <Text>{f.dialogs.unsavedChanges.message}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => void addAndSubmit()}>
              {f.dialogs.unsavedChanges.addAndSubmit}
            </Button>
            <Button textColor={palette.secondary} onPress={submitWithoutAdd}>
              {f.dialogs.unsavedChanges.submitWithoutAdd}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  disabled: { opacity: 0.5 },
  total: { fontFamily: fonts.bold, fontSize: 20, textAlign: 'right' },
  warningTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 24,
    paddingRight: 8,
    paddingTop: 8,
  },
});
