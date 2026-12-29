import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import dayjs from 'dayjs';
import React, { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Button,
  Dialog,
  Divider,
  HelperText,
  IconButton,
  Portal,
  Text,
  TextInput,
} from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../api/client';
import type { LedgerOption } from '../../../../api/modules/accounts/ledgers/services';
import { recurringTransactionsApi } from '../../../../api/modules/accounts/recurringTransactions/services';
import { paymentsApi } from '../../../../api/modules/accounts/transactions/payments/services';
import type { TransactionMessage } from '../../../../api/modules/accounts/transactions/types';
import { useAuth } from '../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import { formatCommaSeparatedValue } from '../../../../components/form/AmountField';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../../components/form/CostCenterMultiSelect';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import LedgerSelect, { useLedgerSelectOptions } from '../../../../components/form/LedgerSelect';
import { SelectInput } from '../../../../components/form/SelectField';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { purchaseBillKeys } from '../../../procurement/grns/grnQueries';
import { useCurrencies } from '../../../masters/currencies/currencyQueries';
import QuickAddLedger from '../../ledgers/forms/QuickAddLedger';
import { recurringKeys } from '../../recurringTransactions/recurringQueries';
import {
  buildScheduleBody,
  emptyScheduleForm,
  isScheduleFormComplete,
  type ScheduleForm,
} from '../../recurringTransactions/recurringUtils';
import ScheduleModeSection from '../../recurringTransactions/ScheduleModeSection';
import ReconciledCostCentersForm from '../ReconciledCostCentersForm';
import TransactionItemForm, {
  type SetTransactionItems,
  type TransactionItem,
  type TransactionItemFormHandle,
} from '../TransactionItemForm';
import TransactionItemRow from '../TransactionItemRow';
import { onePerType, transactionKeys, useTransactionDateBounds } from '../transactionHelpers';
import type { PaymentDetails } from './paymentTypes';

// Port of live-repo accounts/transactions/payments/PaymentFormDialogContent.tsx as a whole
// dialog: new, edit and duplicate payments. Pay From (credit) and the lines' payee (debit)
// ledgers lock the payment currency to their own; once a line is added the currency is locked.
// With the schedule switched on, submitting creates a recurring schedule instead. A reconciled
// payment opens ReconciledCostCentersForm instead (cost centers only).

const t = dictionary.accounts.forms.payments.form;
const v = t.errors.validation;
const extra = dictionary.accountsExtra.transactions;
const tips = dictionary.tooltips;

const PAY_FROM_GROUPS = [
  'Current Assets',
  'Current Liabilities',
  'Cash and Cash Equivalents',
  'Banks',
  'Accounts Payable',
  'Accounts Receivable',
];

const BACKDATE_PERMISSIONS = [
  PERMISSIONS.ACCOUNTS_TRANSACTIONS_BACKDATE,
  PERMISSIONS.PAYMENTS_BACKDATE,
];
const POSTDATE_PERMISSIONS = [
  PERMISSIONS.ACCOUNTS_TRANSACTIONS_POSTDATE,
  PERMISSIONS.PAYMENTS_POSTDATE,
];

type FieldName =
  | 'transactionDate'
  | 'credit_ledger_id'
  | 'reference'
  | 'currency_id'
  | 'exchange_rate'
  | 'cost_centers'
  | 'narration'
  | 'items';
type FormErrors = Partial<Record<FieldName, string>>;

// Web setValue(..., { shouldValidate: true }) validates these as soon as they change; the rest
// (narration, items) wait for the first submit.
const VALIDATED_ON_CHANGE: FieldName[] = [
  'transactionDate',
  'credit_ledger_id',
  'currency_id',
  'exchange_rate',
  'cost_centers',
];

type FormValues = {
  transactionDate: string;
  credit_ledger_id?: number;
  currency_id: number;
  exchange_rate: number | null;
  cost_centers: CostCenterOption[];
  narration: string;
  items: TransactionItem[];
};

export type PaymentFormDialogProps = {
  onClose: () => void;
  payment?: PaymentDetails;
  isDuplicate?: boolean;
  // The success message for the caller's snackbar (web enqueueSnackbar).
  onNotice?: (message: string) => void;
};

export default function PaymentFormDialog({
  onClose,
  payment,
  isDuplicate = false,
  onNotice,
}: PaymentFormDialogProps) {
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;

  if (payment?.is_reconciled && !isDuplicate) {
    return (
      <ReconciledCostCentersForm
        voucherNo={payment.voucherNo}
        transactionDate={payment.transactionDate}
        narration={payment.narration}
        currentCostCenters={payment.cost_centers || []}
        onClose={onClose}
        onNotice={onNotice}
        updateCostCenters={async (costCenters) => {
          const result = await paymentsApi.updateCostCenters(payment.id, costCenters);
          // The voucher and the linked bills show the cost centers too.
          void queryClient.invalidateQueries({ queryKey: paymentDetailsPrefix(organizationId) });
          void queryClient.invalidateQueries({ queryKey: purchaseBillKeys.all(organizationId) });
          return result;
        }}
      />
    );
  }

  return (
    <PaymentForm
      onClose={onClose}
      payment={payment}
      isDuplicate={isDuplicate}
      onNotice={onNotice}
    />
  );
}

// Every cached payment voucher (['accounts', organizationId, 'payment', id]).
const paymentDetailsPrefix = (organizationId: number | string | undefined) =>
  transactionKeys.payment(organizationId, 0).slice(0, 3);

// Web getInitialItems: a saved line keeps its ledger currency, or takes its ledger's.
function initialItems(payment: PaymentDetails | undefined, ledgers: LedgerOption[]) {
  if (!payment?.items) return [];
  return payment.items.map<TransactionItem>((item) => ({
    debit_ledger_id: item.debit_ledger_id,
    debitLedgerName: item.debitLedgerName,
    credit_ledger_id: item.credit_ledger_id ?? undefined,
    item_form_ledger_currency_id: itemLedgerCurrency(item, ledgers),
    amount: Number(item.amount),
    description: item.description ?? '',
    relatable_type: item.relatable_type ?? null,
    relatable_id: item.relatable_id ?? null,
    relatable_kind: item.relatable_kind ?? null,
    relatableNo: item.relatableNo,
  }));
}

function itemLedgerCurrency(
  item: {
    item_form_ledger_currency_id?: number;
    debit_ledger_id?: number;
    credit_ledger_id?: number | null;
  },
  ledgers: LedgerOption[]
) {
  const ledgerCurrency = (id?: number | null) =>
    id ? ledgers.find((ledger) => ledger.id === id)?.currency?.id : undefined;
  return (
    item.item_form_ledger_currency_id ||
    ledgerCurrency(item.debit_ledger_id) ||
    ledgerCurrency(item.credit_ledger_id)
  );
}

function PaymentForm({ onClose, payment, isDuplicate, onNotice }: PaymentFormDialogProps) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const userCostCenters: CostCenterOption[] = authOrganization?.costCenters ?? [];
  const haveAllCostCenters = checkOrganizationPermission(PERMISSIONS.COST_CENTERS_ALL);
  const isEdit = !!payment && !isDuplicate;

  const currencies = useCurrencies();
  const { ledgers } = useLedgerSelectOptions();
  const { minDate, maxDate } = useTransactionDateBounds(BACKDATE_PERMISSIONS, POSTDATE_PERMISSIONS);

  // ---- Form state (web defaultValues) ----

  const [transactionDate, setTransactionDate] = useState(() =>
    isEdit ? payment.transactionDate : dayjs().toISOString()
  );
  const [creditLedgerId, setCreditLedgerId] = useState(payment?.credit_ledger_id);
  const [formLedgerCurrencyId, setFormLedgerCurrencyId] = useState<number | undefined>();
  const [reference, setReference] = useState(payment?.reference ?? '');
  const [currencyId, setCurrencyId] = useState<number>(payment?.currency?.id || 1);
  const [exchangeRateText, setExchangeRateText] = useState(String(payment?.exchange_rate || 1));
  const [costCenters, setCostCenters] = useState<CostCenterOption[]>(
    () => payment?.cost_centers || (userCostCenters.length === 1 ? userCostCenters : [])
  );
  const [narration, setNarration] = useState(payment?.narration ?? '');
  const [items, setItems] = useState<TransactionItem[]>(() => initialItems(payment, ledgers));

  // Re-keying the add form clears it. The warning asks about a line left in a line form.
  const [clearFormKey, setClearFormKey] = useState(0);
  const [showWarning, setShowWarning] = useState(false);

  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [scheduleForm, setScheduleForm] = useState<ScheduleForm>(() => emptyScheduleForm(''));

  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [addedLedger, setAddedLedger] = useState<LedgerOption | null>(null);

  const [submitted, setSubmitted] = useState(false);
  const [touched, setTouched] = useState<FieldName[]>([]);
  const [serverErrors, setServerErrors] = useState<FormErrors>({});
  const [notice, setNotice] = useState('');

  const hasItems = items.length > 0;
  const exchangeRate = exchangeRateText.trim() === '' ? null : Number(exchangeRateText);
  const totalAmount = items.reduce((total, item) => total + Number(item.amount || 0), 0);

  // ---- Validation ----

  const schema = yup.object({
    narration: yup.string().required(v.narrationRequired),
    credit_ledger_id: yup
      .number()
      .typeError(v.creditLedgerRequired)
      .required(v.creditLedgerRequired)
      .positive(v.creditLedgerRequired),
    currency_id: yup
      .number()
      .typeError(v.currencyRequired)
      .required(v.currencyRequired)
      .positive(v.currencyRequired),
    exchange_rate: yup
      .number()
      .typeError(v.exchangeRateRequired)
      .required(v.exchangeRateRequired)
      .positive(v.exchangeRateRequired),
    transactionDate: yup.string().required(v.paymentDateRequired),
    items: yup.array().min(1, v.itemsRequired).required(v.itemsRequired),
    cost_centers: yup
      .array()
      .test(
        'cost-center-required',
        v.costCenterRequired,
        (value) => haveAllCostCenters || (!!value && value.length > 0)
      ),
  });

  const formValues = (lines: TransactionItem[] = items): FormValues => ({
    transactionDate,
    credit_ledger_id: creditLedgerId,
    currency_id: currencyId,
    exchange_rate: exchangeRate,
    cost_centers: costCenters,
    narration,
    items: lines,
  });

  const validate = (values: FormValues): FormErrors => {
    try {
      schema.validateSync(values, { abortEarly: false });
      return {};
    } catch (error) {
      if (!(error instanceof yup.ValidationError)) throw error;
      const errors: FormErrors = {};
      for (const issue of error.inner) {
        const field = issue.path as FieldName | undefined;
        if (field && !errors[field]) errors[field] = issue.message;
      }
      return errors;
    }
  };

  const clientErrors = validate(formValues());
  const fieldError = (field: FieldName) =>
    ((submitted || touched.includes(field)) && clientErrors[field]) || serverErrors[field];

  const touch = (field: FieldName) => {
    setServerErrors((current) => ({ ...current, [field]: undefined }));
    if (VALIDATED_ON_CHANGE.includes(field) && !touched.includes(field)) {
      setTouched((current) => [...current, field]);
    }
  };

  // ---- Currency lock ----

  const exchangeRateFor = (id: number) =>
    currencies.find((currency) => Number(currency.id) === id)?.exchangeRate || 1;

  // Web applyCurrencyLock: a picked ledger with its own currency locks the payment to it. Once a
  // line exists, a ledger in another currency leaves the payment currency alone, so the item
  // form's currency check reports the mismatch instead.
  const applyCurrencyLock = (lockId?: number) => {
    if (!lockId) {
      setFormLedgerCurrencyId(undefined);
      return;
    }
    setFormLedgerCurrencyId(lockId);
    if (items.length > 0 && Number(lockId) !== Number(currencyId)) return;
    setCurrencyId(lockId);
    setExchangeRateText(String(exchangeRateFor(lockId)));
    touch('currency_id');
  };

  const changeCreditLedger = (ledger: LedgerOption | null) => {
    applyCurrencyLock(ledger?.currency?.id);
    setCreditLedgerId(ledger ? ledger.id : 0);
    touch('credit_ledger_id');
  };

  const changeCurrency = (id: number) => {
    setCurrencyId(id);
    setExchangeRateText(String(exchangeRateFor(id)));
    setServerErrors((current) => ({ ...current, exchange_rate: undefined }));
    touch('currency_id');
  };

  const changeExchangeRate = (text: string) => {
    const raw = text.replace(/,/g, '');
    if (raw !== '' && !/^\d*\.?\d*$/.test(raw)) return;
    setExchangeRateText(raw);
    touch('exchange_rate');
  };

  // ---- Mutation ----

  const mutation = useMutation({
    mutationFn: (body: ReturnType<typeof buildPayload>): Promise<TransactionMessage> =>
      scheduleEnabled
        ? recurringTransactionsApi.create(buildScheduleBody('payment', body, scheduleForm))
        : isEdit
          ? paymentsApi.update({ ...body, id: payment.id })
          : paymentsApi.add(body),
    onSuccess: (data) => {
      if (data?.message) onNotice?.(data.message);
      void queryClient.invalidateQueries({ queryKey: transactionKeys.all(organizationId) });
      if (scheduleEnabled) {
        void queryClient.invalidateQueries({ queryKey: recurringKeys.all(organizationId) });
      } else {
        void queryClient.invalidateQueries({ queryKey: paymentDetailsPrefix(organizationId) });
        // Supplier bills show the payments linked to them.
        void queryClient.invalidateQueries({ queryKey: purchaseBillKeys.all(organizationId) });
      }
      onClose();
    },
    onError: (error) => {
      if (isAxiosError(error) && error.response?.status === 400) {
        setServerErrors(getFieldErrors(error) as FormErrors);
      }
      setNotice(getErrorMessage(error));
    },
  });

  // Web handleSubmitForm: the form values with each line reduced to what the backend reads.
  const buildPayload = (lines: TransactionItem[]) => ({
    credit_ledger_id: creditLedgerId,
    form_ledger_currency_id: formLedgerCurrencyId,
    // WEB-QUIRK: web's Reference field overrides react-hook-form's onChange (to clear the server
    // error), so the typed text never reaches the form values: the payment is saved with the
    // reference it was opened with (none for a new payment). Kept for parity.
    reference: payment?.reference ?? undefined,
    narration,
    currency_id: currencyId,
    exchange_rate: exchangeRate,
    cost_centers: costCenters.map((costCenter) => ({ ...costCenter, id: Number(costCenter.id) })),
    transactionDate,
    items: lines.map((item) => ({
      debit_ledger_id: item.debit_ledger_id,
      item_form_ledger_currency_id: itemLedgerCurrency(item, ledgers),
      amount: item.amount,
      description: item.description,
      relatable_type: item.relatable_type || undefined,
      relatable_id: item.relatable_id || undefined,
    })),
  });

  // Validates the form with these lines and saves it. Returns false when it is invalid.
  const save = (lines: TransactionItem[]) => {
    setSubmitted(true);
    if (Object.keys(validate(formValues(lines))).length > 0) return false;
    mutation.mutate(buildPayload(lines));
    return true;
  };

  // ---- Line forms ----

  // The open line forms: the add form (-1) and the rows being edited (by index).
  const lineForms = useRef(new Map<number, TransactionItemFormHandle>());
  const trackLineForm = (index: number, form: TransactionItemFormHandle | null) => {
    if (form) lineForms.current.set(index, form);
    else lineForms.current.delete(index);
  };
  // A line form holds input that is not on the list (web isDirty).
  const hasUnsavedLine = () => [...lineForms.current.values()].some((form) => form.isDirty());

  // While "Add and Submit" runs, every line change is also recorded here, because the payment is
  // saved in the same press, before React re-renders with the new list.
  const pendingItems = useRef<TransactionItem[] | null>(null);
  const updateItems: SetTransactionItems = (update) => {
    if (pendingItems.current) pendingItems.current = update(pendingItems.current);
    setItems(update);
  };

  // Applies the line forms that hold input and returns the updated lines; null when one of them
  // is invalid. The add form goes first and the run stops at the first invalid form: applying a
  // row re-keys the add form, which would wipe the add form's input and errors if it had failed.
  const applyLineForms = () => {
    pendingItems.current = items;
    try {
      const forms = [...lineForms.current].sort(([a], [b]) => a - b);
      for (const [, form] of forms) {
        if (form.isDirty() && !form.submit()) return null;
      }
      return pendingItems.current;
    } finally {
      pendingItems.current = null;
    }
  };

  // ---- Submit ----

  // Web onSubmit: a line form holding a line that is not on the list asks first.
  // Deviation (user decision, 2026-12-23): web reads one isDirty flag that every line form sets.
  // A row editor that opens clears it, so a typed line is dropped unasked, and a row edit finished
  // with Done leaves it set, so the next Submit asks about nothing. Mobile asks each open form.
  const submit = () => {
    setSubmitted(true);
    if (Object.keys(clientErrors).length > 0) return;
    if (hasUnsavedLine()) {
      setShowWarning(true);
      return;
    }
    save(items);
  };

  const submitWithoutAdd = () => {
    save(items);
    setShowWarning(false);
    setClearFormKey((key) => key + 1);
  };

  // Web raises submitItemForm: every open line form applies its line, and the add form's line
  // then posts the form values as they are.
  // Deviation (user decision, 2026-12-23): web posts the lines it held before that add (its form
  // copy is updated by an effect), an untouched add form fails with "required" errors, and a row
  // edit alone never saves. Mobile applies the line forms that hold input and, when they are all
  // valid, saves the payment once with the updated lines, through Submit's checks and payload.
  // Nothing here waits: the payment is sent before this press returns.
  const addAndSubmit = () => {
    setShowWarning(false);
    const lines = applyLineForms();
    if (lines) save(lines);
  };

  // ---- Render ----

  const title = isDuplicate
    ? format(t.title.duplicate, { voucherNo: payment?.voucherNo ?? '' })
    : payment
      ? format(t.title.edit, { voucherNo: payment.voucherNo ?? '' })
      : t.title.new;
  const scheduleIncomplete = scheduleEnabled && !isScheduleFormComplete(scheduleForm);

  return (
    <FullScreenDialog
      title={title}
      closeLabel={t.buttons.cancel}
      onDismiss={onClose}
      dismissable={!mutation.isPending}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      footer={
        <>
          <Button onPress={onClose} disabled={mutation.isPending}>
            {t.buttons.cancel}
          </Button>
          <Button
            mode="contained"
            loading={mutation.isPending}
            disabled={scheduleIncomplete || mutation.isPending}
            onPress={submit}
          >
            {scheduleEnabled ? t.buttons.createSchedule : t.buttons.submit}
          </Button>
        </>
      }
    >
      {/* The payment date is the schedule's business while scheduling. */}
      <View
        pointerEvents={scheduleEnabled ? 'none' : 'auto'}
        accessibilityState={{ disabled: scheduleEnabled }}
        style={scheduleEnabled ? styles.disabled : undefined}
      >
        <DateTimeInput
          label={t.labels.paymentDate}
          value={transactionDate}
          minDate={minDate}
          maxDate={maxDate}
          error={fieldError('transactionDate')}
          onChange={(value) => {
            setTransactionDate(value ?? '');
            touch('transactionDate');
          }}
        />
      </View>

      <View style={styles.row}>
        <View style={styles.flex}>
          <LedgerSelect
            label={t.labels.payFromCredit}
            value={creditLedgerId || null}
            onChange={changeCreditLedger}
            addedLedger={addedLedger}
            allowedGroups={PAY_FROM_GROUPS}
            error={fieldError('credit_ledger_id')}
          />
        </View>
        <IconButton
          icon="plus"
          mode="outlined"
          style={styles.sideButton}
          accessibilityLabel={tips.addNewCredit}
          onPress={() => setQuickAddOpen(true)}
        />
      </View>

      <View>
        <TextInput
          mode="outlined"
          dense
          label={t.labels.reference}
          value={reference}
          outlineStyle={styles.outline}
          outlineColor={palette.divider}
          style={{ backgroundColor: palette.paper }}
          onChangeText={(text) => {
            setReference(text);
            setServerErrors({});
          }}
        />
        {serverErrors.reference ? (
          <HelperText type="error" visible>
            {serverErrors.reference}
          </HelperText>
        ) : null}
      </View>

      <View>
        <SelectInput
          label={extra.paymentForm.currency}
          icon="cash-multiple"
          options={currencies.map((currency) => ({
            value: String(currency.id),
            label: `${currency.name_plural} (${currency.symbol})`,
          }))}
          value={String(currencyId)}
          disabled={!!formLedgerCurrencyId || hasItems}
          error={fieldError('currency_id')}
          onChange={(option) => changeCurrency(Number(option.value))}
        />
        {hasItems ? (
          <HelperText type="info" visible style={styles.helper}>
            {t.tooltips.currencyLocked}
          </HelperText>
        ) : null}
      </View>

      {Number(currencyId) > 1 ? (
        <View>
          <TextInput
            mode="outlined"
            dense
            label={t.labels.exchangeRate}
            value={formatCommaSeparatedValue(exchangeRateText)}
            keyboardType="decimal-pad"
            disabled={!!formLedgerCurrencyId}
            error={!!fieldError('exchange_rate')}
            outlineStyle={styles.outline}
            outlineColor={palette.divider}
            style={{ backgroundColor: palette.paper }}
            onChangeText={changeExchangeRate}
          />
          {fieldError('exchange_rate') ? (
            <HelperText type="error" visible>
              {fieldError('exchange_rate')}
            </HelperText>
          ) : null}
        </View>
      ) : null}

      <View>
        <CostCenterMultiSelect
          label={t.labels.costCenters}
          value={costCenters}
          onChange={(value) => {
            setCostCenters(onePerType(value));
            touch('cost_centers');
          }}
        />
        {fieldError('cost_centers') ? (
          <HelperText type="error" visible>
            {fieldError('cost_centers')}
          </HelperText>
        ) : null}
      </View>

      <TransactionItemForm
        key={clearFormKey}
        ref={(form) => trackLineForm(-1, form)}
        setClearFormKey={setClearFormKey}
        items={items}
        setItems={updateItems}
        isPayment
        selectedCurrencyId={currencyId}
        onLedgerCurrencyDetected={applyCurrencyLock}
      />
      {fieldError('items') && items.length < 1 ? (
        <View style={[styles.alert, { backgroundColor: `${palette.error}1A` }]}>
          <Text style={{ color: palette.error }}>{fieldError('items')}</Text>
        </View>
      ) : null}

      <View>
        {items.map((item, index) => (
          <TransactionItemRow
            key={index}
            formRef={(form) => trackLineForm(index, form)}
            setClearFormKey={setClearFormKey}
            // WEB-QUIRK: web checks an edited line against the ledger-locked currency
            // (form_ledger_currency_id, unset until a ledger with a currency is picked), not the
            // payment currency.
            selectedCurrencyId={formLedgerCurrencyId as number}
            index={index}
            item={item}
            items={items}
            setItems={updateItems}
            isPayment
          />
        ))}
        <Divider />
        <Text variant="titleMedium" style={[styles.total, { color: palette.textPrimary }]}>
          {totalAmount.toLocaleString()}
        </Text>
      </View>

      <View>
        <TextInput
          mode="outlined"
          label={t.labels.narration}
          value={narration}
          multiline
          numberOfLines={2}
          error={!!fieldError('narration')}
          outlineStyle={styles.outline}
          outlineColor={palette.divider}
          style={{ backgroundColor: palette.paper }}
          onChangeText={(text) => {
            setNarration(text);
            touch('narration');
          }}
        />
        {fieldError('narration') ? (
          <HelperText type="error" visible>
            {fieldError('narration')}
          </HelperText>
        ) : null}
      </View>

      <ScheduleModeSection
        hidden={isEdit}
        enabled={scheduleEnabled}
        onEnabledChange={setScheduleEnabled}
        form={scheduleForm}
        setForm={setScheduleForm}
        narration={narration}
      />

      {quickAddOpen ? (
        <QuickAddLedger
          ledgerType="credit"
          onClose={() => setQuickAddOpen(false)}
          onAdded={(ledger) => {
            // Web LedgerSelect hands the new ledger to onChange (it has no currency yet).
            setAddedLedger(ledger);
            changeCreditLedger(ledger);
          }}
        />
      ) : null}

      <Portal>
        <Dialog visible={showWarning} onDismiss={() => setShowWarning(false)}>
          <View style={styles.warningTitle}>
            <Dialog.Title style={styles.flex}>{t.dialogs.unsavedChanges.title}</Dialog.Title>
            <IconButton
              icon="close-circle-outline"
              iconColor={palette.primary}
              accessibilityLabel={tips.close}
              onPress={() => setShowWarning(false)}
            />
          </View>
          <Dialog.Content>
            <Text>{t.dialogs.unsavedChanges.message}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={addAndSubmit}>{t.dialogs.unsavedChanges.addAndSubmit}</Button>
            <Button textColor={palette.secondary} onPress={submitWithoutAdd}>
              {t.dialogs.unsavedChanges.submitWithoutAdd}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  sideButton: { marginTop: 25 },
  outline: { borderRadius: 10 },
  disabled: { opacity: 0.5 },
  helper: { paddingHorizontal: 0 },
  alert: { borderRadius: 8, padding: 12 },
  total: { fontFamily: fonts.bold, textAlign: 'right', paddingVertical: 8 },
  warningTitle: { flexDirection: 'row', alignItems: 'center', paddingRight: 8 },
});
