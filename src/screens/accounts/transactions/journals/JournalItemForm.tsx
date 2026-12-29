import { yupResolver } from '@hookform/resolvers/yup';
import React, { useImperativeHandle, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton } from 'react-native-paper';
import * as yup from 'yup';
import type {
  CreatedLedger,
  LedgerOption,
} from '../../../../api/modules/accounts/ledgers/services';
import { formatCommaSeparatedValue } from '../../../../components/form/AmountField';
import { ledgerLabel } from '../../../../components/form/LedgerSelect';
import InvoicePicker, {
  type InvoiceOption,
} from '../../../../components/form/pickers/InvoicePicker';
import { SelectInput } from '../../../../components/form/SelectField';
import { dictionary, format } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import QuickAddLedger, { type QuickAddLedgerType } from '../../ledgers/forms/QuickAddLedger';
import { LabeledInput } from '../../recurringTransactions/recurringInputs';
import type { JournalLine } from './journalQueries';

const t = dictionary.accounts.forms.journals.itemForm;
const v = t.errors.validation;
const extra = dictionary.accountsExtra.journalsRecurring.journalForm;
const tips = dictionary.tooltips;

// What the debit and credit selects offer: the chart of accounts (web ungroupedLedgerOptions)
// plus web's "Diff. in Opening Balances" entry.
type LedgerChoice = Pick<LedgerOption, 'id' | 'name' | 'currency' | 'stakeholders'>;

type LineValues = {
  debit_ledger_id?: number | null;
  debit_ledger_currency_id?: number | null;
  credit_ledger_id?: number | null;
  credit_ledger_currency_id?: number | null;
  amount: number;
  description: string;
  relatable?: InvoiceOption | null;
};

const lineSchema = yup.object({
  debit_ledger_id: yup
    .number()
    .required(v.debitRequired)
    .positive(v.debitPositive)
    .typeError(v.debitRequired)
    .test('unique-ledgers', v.sameAccounts, function (value) {
      return value !== (this.parent as LineValues).credit_ledger_id;
    }),
  credit_ledger_id: yup
    .number()
    .required(v.creditRequired)
    .positive(v.creditPositive)
    .typeError(v.creditRequired)
    .test('unique-ledgers', v.sameAccounts, function (value) {
      return value !== (this.parent as LineValues).debit_ledger_id;
    }),
  description: yup.string().required(v.descriptionRequired).typeError(v.descriptionRequired),
  amount: yup
    .number()
    .required(v.amountRequired)
    .positive(v.amountPositive)
    .test('max-invoice-amount', v.amountExceedsInvoice, function (value) {
      const invoice = (this.parent as LineValues).relatable;
      // Nothing to cap against until an invoice is linked (or when only its number is known, on edit).
      if (!invoice?.id || value == null || invoice.unpaid_amount == null) return true;
      const maxAmount = Number(invoice.unpaid_amount);
      if (Number(value) <= maxAmount) return true;
      return this.createError({
        message: format(v.amountExceedsInvoice, { max: maxAmount.toLocaleString() }),
      });
    })
    .typeError(v.amountNumber),
});

// The fields web sets with shouldDirty, so the ones its dirtyFields can hold.
const DIRTY_FIELDS = [
  'debit_ledger_id',
  'credit_ledger_id',
  'description',
  'amount',
  'relatable',
] as const;

// What the voucher form needs from an open line form (the add form, or a row being edited) for
// the unsaved-line warning and "Add and Submit".
// Deviation (user decision, 2026-12-23): web's line forms all write one isDirty flag from their
// dirtyFields, so a row editor that opens clears it and a row edit finished with Done leaves it
// set. Its submitItemForm effect makes an untouched add form fail with "required" errors, and a
// row edit alone never submits the voucher. Mobile asks each open form for its own state, and the
// voucher form applies only the forms that hold input.
export type JournalItemFormHandle = {
  // Validates the line like its Add/Done button and applies it (adds it, or replaces the edited
  // row); false when it is invalid or could not be applied.
  submitFromWarning: () => Promise<boolean>;
  // The line holds values that were not added (web dirtyFields).
  isDirty: () => boolean;
};

type Props = {
  ref?: React.Ref<JournalItemFormHandle>;
  // Every ledger (web ungroupedLedgerOptions).
  ledgers: LedgerOption[];
  // The row being edited; none for the add form.
  item?: JournalLine;
  // Web updateItems: adds the line, or replaces the edited row.
  onSubmit: (line: JournalLine) => void;
  // Web setShowForm(false) on a row being edited.
  onCloseEdit?: () => void;
  selectedCurrencyId?: number;
  onLedgerCurrencyDetected?: (currencyId?: number) => void;
  // False for a recurring schedule, which can't point at one specific invoice.
  allowInvoiceLink?: boolean;
  // The voucher's selected cost centers narrow the invoice picker.
  costCenterIds?: number[];
  // QuickAddLedger's success message.
  onNotice: (message: string) => void;
};

// Port of live-repo accounts/transactions/journals/JournalItemForm.tsx: one journal line (debit,
// credit, description, amount and, when the credited ledger belongs to a customer, the invoice it
// settles), with quick-add buttons for new debit and credit ledgers.
export default function JournalItemForm({
  ref,
  ledgers,
  item,
  onSubmit,
  onCloseEdit,
  selectedCurrencyId,
  onLedgerCurrencyDetected,
  allowInvoiceLink = true,
  costCenterIds,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const [quickAdd, setQuickAdd] = useState<QuickAddLedgerType | null>(null);
  const [addedLedger, setAddedLedger] = useState<LedgerChoice | null>(null);

  // ---- Options ----

  // Web puts "Diff. in Opening Balances" (ledger 1) first. A quick-added ledger is offered until
  // the ledger list reloads.
  const options = useMemo(() => {
    const list: LedgerChoice[] = [
      { id: 1, name: t.labels.diffOpeningBalances },
      ...ledgers.filter((ledger) => ledger.id !== 1),
    ];
    return addedLedger && !list.some((ledger) => ledger.id === addedLedger.id)
      ? [...list, addedLedger]
      : list;
  }, [ledgers, addedLedger]);
  const selectOptions = useMemo(
    () => options.map((ledger) => ({ value: String(ledger.id), label: ledgerLabel(ledger) })),
    [options]
  );

  // ---- Form (web defaultValues) ----

  const {
    setValue,
    handleSubmit,
    control,
    getFieldState,
    formState: { errors },
  } = useForm<LineValues>({
    resolver: yupResolver(lineSchema) as never,
    defaultValues: {
      debit_ledger_id: item?.debit_ledger_id,
      debit_ledger_currency_id: item?.debit_ledger_currency_id,
      credit_ledger_id: item?.credit_ledger_id,
      credit_ledger_currency_id: item?.credit_ledger_currency_id,
      amount: item?.amount || 0,
      description: item?.description || '',
      relatable:
        item?.relatable ??
        (item?.relatable_id && item?.relatableNo
          ? { id: item.relatable_id, invoiceNo: item.relatableNo }
          : null),
    },
  });
  // The typed amount, so "12." survives while the form holds the number.
  const [amountText, setAmountText] = useState(item?.amount ? String(item.amount) : '');

  const [debitLedgerId, creditLedgerId, debitCurrencyId, creditCurrencyId, description, relatable] =
    useWatch({
      control,
      name: [
        'debit_ledger_id',
        'credit_ledger_id',
        'debit_ledger_currency_id',
        'credit_ledger_currency_id',
        'description',
        'relatable',
      ],
    });

  const creditLedger = options.find((ledger) => ledger.id === creditLedgerId);
  const invoiceStakeholder = allowInvoiceLink ? creditLedger?.stakeholders?.[0] : undefined;

  // ---- Ledger currency checks ----

  // Web sets these messages on the ledger fields from an effect whenever a ledger's currency
  // differs from the voucher's; here they are derived and shown in place of the field's errors.
  const currencyCode = (currencyId?: number | null) =>
    options.find((ledger) => ledger.currency?.id === currencyId)?.currency?.code || '';
  const mismatchMessage = (template: string, currencyId?: number | null) =>
    selectedCurrencyId &&
    currencyId !== undefined &&
    currencyId !== null &&
    selectedCurrencyId !== currencyId
      ? format(template, { code: currencyCode(currencyId) })
      : undefined;
  const debitMismatch = mismatchMessage(extra.debitCurrencyMismatch, debitCurrencyId);
  const creditMismatch = mismatchMessage(extra.creditCurrencyMismatch, creditCurrencyId);

  // ---- Handlers ----

  const changeLedger = (side: QuickAddLedgerType, value: string) => {
    const ledger = options.find((option) => String(option.id) === value) ?? null;
    if (side === 'debit') {
      setValue('debit_ledger_id', ledger?.id || null, { shouldValidate: true, shouldDirty: true });
      setValue('debit_ledger_currency_id', ledger?.currency?.id || null);
    } else {
      setValue('credit_ledger_id', ledger?.id || null, { shouldValidate: true, shouldDirty: true });
      setValue('credit_ledger_currency_id', ledger?.currency?.id || null);
      // An invoice link only makes sense for the customer being credited.
      setValue('relatable', null);
    }
    onLedgerCurrencyDetected?.(ledger?.currency?.id);
  };

  const changeDescription = (text: string) => {
    setValue('description', text || '', { shouldValidate: true, shouldDirty: true });
  };

  const changeAmount = (text: string) => {
    const raw = text.replace(/,/g, '');
    if (raw !== '' && !/^\d*\.?\d*$/.test(raw)) return;
    setAmountText(raw);
    // Web sanitizedNumber: parseFloat, so an emptied field is NaN ("Amount must be a number").
    setValue('amount', parseFloat(raw), { shouldValidate: true, shouldDirty: true });
  };

  const changeInvoice = (invoice: InvoiceOption | null) => {
    setValue('relatable', invoice, { shouldValidate: true, shouldDirty: true });
  };

  // Web's addedLedger effect selects the new ledger, without validating or marking it dirty.
  const selectAddedLedger = (side: QuickAddLedgerType, ledger: CreatedLedger) => {
    const currency = (ledger as CreatedLedger & Pick<LedgerOption, 'currency'>).currency ?? null;
    setAddedLedger({ id: ledger.id, name: ledger.name, currency });
    if (side === 'debit') {
      setValue('debit_ledger_id', ledger.id);
      setValue('debit_ledger_currency_id', currency?.id);
    } else {
      setValue('credit_ledger_id', ledger.id);
      setValue('credit_ledger_currency_id', currency?.id);
    }
  };

  // ---- Save (web updateItems) ----

  const toLine = (values: LineValues): JournalLine | null => {
    // Web checks the ledger currencies again; the mismatch message stays on the field.
    if (debitMismatch || creditMismatch) return null;

    // WEB-QUIRK: a Fuel Voucher invoice picked here is linked as an 'invoice' with its id, like web.
    const invoice = allowInvoiceLink && values.relatable?.id ? values.relatable : null;
    return {
      debit_ledger_id: values.debit_ledger_id || undefined,
      debit_ledger_currency_id: values.debit_ledger_currency_id || undefined,
      credit_ledger_id: values.credit_ledger_id || undefined,
      credit_ledger_currency_id: values.credit_ledger_currency_id || undefined,
      amount: values.amount,
      description: values.description,
      ...(invoice
        ? {
            relatable_type: 'invoice' as const,
            relatable_id: invoice.id,
            relatable: invoice,
            relatableNo: invoice.invoiceNo,
          }
        : {}),
    };
  };

  // Web handleSubmit(updateItems) without the update: the line, or null when it is invalid (or
  // the check itself fails, so a caller never waits forever).
  const validate = () =>
    new Promise<JournalLine | null>((resolve) => {
      handleSubmit(
        (values) => resolve(toLine(values)),
        () => resolve(null)
      )().catch(() => resolve(null));
    });

  const save = async () => {
    const line = await validate();
    if (line) onSubmit(line);
  };

  useImperativeHandle(ref, () => ({
    submitFromWarning: async () => {
      const line = await validate();
      if (!line) return false;
      try {
        onSubmit(line);
        return true;
      } catch {
        return false;
      }
    },
    // Web: Object.keys(dirtyFields).length > 0, read when asked.
    isDirty: () => DIRTY_FIELDS.some((name) => getFieldState(name).isDirty),
  }));

  // ---- Render ----

  const ledgerField = (side: QuickAddLedgerType) => {
    const isDebit = side === 'debit';
    const ledgerId = isDebit ? debitLedgerId : creditLedgerId;
    const error = isDebit
      ? (debitMismatch ?? errors.debit_ledger_id?.message)
      : (creditMismatch ?? errors.credit_ledger_id?.message);

    return (
      <View style={styles.row}>
        <View style={styles.flex}>
          <SelectInput
            label={isDebit ? t.labels.debit : t.labels.credit}
            options={selectOptions}
            value={ledgerId ? String(ledgerId) : ''}
            error={error}
            onChange={(option) => changeLedger(side, option.value)}
          />
        </View>
        <IconButton
          icon="plus"
          mode="outlined"
          style={styles.sideButton}
          accessibilityLabel={isDebit ? tips.addNewDebit : tips.addNewCredit}
          onPress={() => setQuickAdd(side)}
        />
      </View>
    );
  };

  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      {ledgerField('debit')}
      {ledgerField('credit')}

      <LabeledInput
        label={t.labels.description}
        value={description}
        error={errors.description?.message}
        onChangeText={changeDescription}
      />

      <LabeledInput
        label={t.labels.amount}
        value={formatCommaSeparatedValue(amountText)}
        keyboardType="decimal-pad"
        error={errors.amount?.message}
        onChangeText={changeAmount}
      />

      {/* Settling a customer's invoice (e.g. withholding tax they withheld): the credited
          customer's invoices can be picked here so it counts as paid. */}
      {invoiceStakeholder ? (
        <InvoicePicker
          label={t.labels.linkToInvoice}
          value={relatable ?? null}
          stakeholder={invoiceStakeholder}
          currencyId={selectedCurrencyId ?? null}
          costCenterIds={costCenterIds}
          onChange={changeInvoice}
        />
      ) : null}

      <View style={styles.actions}>
        <Button mode="contained" icon={item ? 'check' : 'plus'} onPress={() => void save()}>
          {item ? t.buttons.done : t.buttons.add}
        </Button>
        {item && onCloseEdit ? (
          <IconButton
            icon="close-box"
            iconColor={palette.success}
            accessibilityLabel={tips.closeEdit}
            onPress={onCloseEdit}
          />
        ) : null}
      </View>

      {quickAdd ? (
        <QuickAddLedger
          ledgerType={quickAdd}
          onClose={() => setQuickAdd(null)}
          onAdded={(ledger) => selectAddedLedger(quickAdd, ledger)}
          onNotice={onNotice}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 8 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  sideButton: { marginTop: 25 },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
  },
});
