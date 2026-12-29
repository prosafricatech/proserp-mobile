import React, { useImperativeHandle, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, HelperText, IconButton, TextInput } from 'react-native-paper';
import * as yup from 'yup';
import type { LedgerOption } from '../../../api/modules/accounts/ledgers/services';
import { useAuth } from '../../../auth/AuthProvider';
import { formatCommaSeparatedValue } from '../../../components/form/AmountField';
import LedgerSelect, { useLedgerSelectOptions } from '../../../components/form/LedgerSelect';
import BillPicker, { type BillOption } from '../../../components/form/pickers/BillPicker';
import InvoicePicker, { type InvoiceOption } from '../../../components/form/pickers/InvoicePicker';
import PickerField from '../../../components/form/pickers/PickerField';
import PurchaseOrderPicker, {
  type PurchaseOrderOption,
} from '../../../components/form/pickers/PurchaseOrderPicker';
import { dictionary, format } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import QuickAddLedger from '../ledgers/forms/QuickAddLedger';

// Port of live-repo accounts/transactions/TransactionItemForm.tsx: the line form shared by
// payments, receipts and transfers. A payment line can link to the Purchase Order or Bill it
// settles, a receipt line to the Customer Invoice. The same form adds a line (the add form above
// the list) and, inside TransactionItemRow, edits one.
// Web's "Add and Submit" handshake is replaced by a handle. On web the main form raises the
// submitItemForm flag, every mounted line form answers it from an effect, and the add form calls
// submitMainForm after adding its line. Here the payment, receipt or transfer form asks each open
// line form whether it holds input (isDirty), has those forms apply their lines (submit), then
// saves the document itself.

const t = dictionary.accounts.forms.transactions.itemForm;
const v = t.errors.validation;
const tips = dictionary.tooltips;

export type ItemRelatableType = 'purchase' | 'bill' | 'invoice';

type Relatable = PurchaseOrderOption | BillOption | InvoiceOption;

export type TransactionItem = {
  debit_ledger_id?: number;
  debitLedgerName?: string;
  item_form_ledger_currency_id?: number;
  credit_ledger_id?: number;
  creditLedgerName?: string;
  amount: number;
  description: string;
  relatable_type?: ItemRelatableType | null;
  relatable_id?: number | null;
  // 'fuel_voucher_invoice' when the linked invoice is a Fuel Voucher invoice.
  relatable_kind?: string | null;
  relatable?: Relatable | null;
  relatableNo?: string;
};

// Web setItems, always given an update of the current lines: one "Add and Submit" press can apply
// the add form and row edits before the document form re-renders.
export type SetTransactionItems = (
  update: (current: TransactionItem[]) => TransactionItem[]
) => void;

// What the payment, receipt and transfer forms need from an open line form (the add form, or a
// row being edited) for the unsaved-line warning and "Add and Submit".
// Deviation (user decision, 2026-12-23): web's line forms all write one isDirty flag from their
// dirtyFields, so a row editor that opens clears it and a row edit finished with Done leaves it
// set. Its submitItemForm effect makes an untouched add form fail with "required" errors, and a
// row edit alone never submits the document. Mobile asks each open form for its own state, and
// the document form applies only the forms that hold input.
export type TransactionItemFormHandle = {
  // Validates and applies the line (adds it, or replaces the edited one); false when it is
  // invalid or its ledger currency does not match the document's.
  submit: () => boolean;
  // The form holds input that is not on the list (web dirtyFields).
  isDirty: () => boolean;
};

export type TransactionItemFormProps = {
  ref?: React.Ref<TransactionItemFormHandle>;
  setClearFormKey: React.Dispatch<React.SetStateAction<number>>;
  isReceipt?: boolean;
  isPayment?: boolean;
  isTransfer?: boolean;
  selectedCurrencyId: number;
  onLedgerCurrencyDetected?: (currencyId?: number) => void;
  index?: number;
  setShowForm?: React.Dispatch<React.SetStateAction<boolean>>;
  item?: TransactionItem;
  items?: TransactionItem[];
  setItems: SetTransactionItems;
  defaultAmount?: number;
  // The document's selected cost centers narrow the invoice link picker (Receipts).
  costCenterIds?: number[];
};

const PAYMENT_DEBIT_GROUPS = ['Assets', 'Expenses', 'Liabilities', 'Capital'];
// WEB-QUIRK: web passes "Cash and cash equivalents" in lower case; kept as is.
const TRANSFER_DEBIT_GROUPS = ['Cash and cash equivalents', 'Current Assets'];
const RECEIPT_CREDIT_GROUPS = [
  'Accounts Receivable',
  'Accounts Payable',
  'Capital',
  'Current Assets',
  'Liabilities',
];

type FieldName = 'description' | 'amount';
type FieldErrors = Partial<Record<FieldName, string>>;

type ValidatedValues = {
  description: string;
  amount: number;
  relatable: Relatable | null;
};

// WEB-QUIRK: web requires the debit (payments, transfers) and credit (receipts) ledgers only
// through `$isPaymentOrTransfer` / `$isReceipt` yup context that its useForm never passes, so a
// line can be added without its ledger and the same-ledger test never runs. Kept: the backend
// validates the lines when the document is submitted.
const itemSchema = yup.object({
  description: yup.string().required(v.descriptionRequired),
  amount: yup
    .number()
    .typeError(v.amountRequired)
    .required(v.amountRequired)
    .positive(v.amountPositive)
    .test('max-amount', v.amountExceedsRelatable, function (value) {
      const relatable = (this.parent as ValidatedValues).relatable;
      if (!relatable?.id || value == null) return true;

      // Invoices (receipts) have no "approved" concept: cap against what is still unpaid.
      const maxAmount = Number(relatable.unapproved_amount ?? relatable.unpaid_amount ?? 0);
      if (Number(value) <= maxAmount) return true;

      const max = maxAmount.toLocaleString();
      return this.createError({
        message: relatable.capped_by_purchase_order
          ? format(v.amountExceedsCapped, {
              max,
              purchaseOrderNo: String(relatable.purchase_order_no),
            })
          : format(v.amountExceedsMax, { max }),
      });
    }),
});

// Web reset target: an existing line keeps its link; a saved line only carries
// {relatable_id, relatableNo}, so the picker gets a stub it can resolve.
// WEB-QUIRK: the stub has no amounts, so editing a saved linked line fails the max-amount test
// (max 0) until the link is picked again, like web.
function initialRelatable(item?: TransactionItem): Relatable | null {
  if (item?.relatable) return item.relatable;
  if (item?.relatable_id && item.relatableNo) {
    return {
      id: item.relatable_id,
      orderNo: item.relatableNo,
      invoiceNo: item.relatableNo,
      kind: (item.relatable_kind ?? undefined) as InvoiceOption['kind'],
    };
  }
  return null;
}

const parseAmount = (text: string) => Number(text.replace(/,/g, '') || 0);

export default function TransactionItemForm({
  ref,
  setClearFormKey,
  isReceipt = false,
  isPayment = false,
  isTransfer = false,
  selectedCurrencyId,
  onLedgerCurrencyDetected,
  index = -1,
  setShowForm,
  item,
  items = [],
  setItems,
  defaultAmount,
  costCenterIds,
}: TransactionItemFormProps) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const deferGrnBilling = !!authOrganization?.organization.settings?.defer_grn_billing;

  // Every ledger (web ungroupedLedgerOptions): resolves a saved line's ledgers and their
  // stakeholders for the Bill / Invoice pickers.
  const { ledgers: allLedgers } = useLedgerSelectOptions();

  // ---- Form state (web defaultValues) ----

  const initialAmount = item?.amount || (items.length === 0 ? defaultAmount : 0) || 0;

  const [debitLedgerId, setDebitLedgerId] = useState(item?.debit_ledger_id);
  const [creditLedgerId, setCreditLedgerId] = useState(item?.credit_ledger_id);
  const [pickedLedger, setPickedLedger] = useState<LedgerOption | null>(null);
  const [ledgerCurrencyId, setLedgerCurrencyId] = useState(item?.item_form_ledger_currency_id);
  const [relatableType, setRelatableType] = useState<ItemRelatableType | null>(
    item?.relatable_type ?? null
  );
  const [relatable, setRelatable] = useState<Relatable | null>(() => initialRelatable(item));
  const [description, setDescription] = useState(item?.description || '');
  const [amountText, setAmountText] = useState(initialAmount ? String(initialAmount) : '');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [currencyMustMatch, setCurrencyMustMatch] = useState(false);

  const [quickAdd, setQuickAdd] = useState<'debit' | 'credit' | null>(null);
  const [addedLedger, setAddedLedger] = useState<LedgerOption | null>(null);

  const findLedger = (id?: number) =>
    id === undefined
      ? null
      : pickedLedger?.id === id
        ? pickedLedger
        : (allLedgers.find((ledger) => ledger.id === id) ?? null);
  const debitLedger = findLedger(debitLedgerId);
  const creditLedger = findLedger(creditLedgerId);

  // A Purchase Order / Bill / Invoice is picked under the document's currency at that time. When
  // the currency changes while this pending line still holds a link, the link is stale: clear it
  // (adjust state while rendering instead of web's effect).
  const [seenCurrencyId, setSeenCurrencyId] = useState(selectedCurrencyId);
  if (seenCurrencyId !== selectedCurrencyId) {
    setSeenCurrencyId(selectedCurrencyId);
    if (seenCurrencyId !== undefined && selectedCurrencyId !== undefined) {
      setRelatableType(null);
      setRelatable(null);
    }
  }

  // The ledger currency must match the document currency; shown on the debit field (payments,
  // transfers) or the credit field (receipts).
  const currencyMismatch =
    (isPayment || isTransfer || isReceipt) &&
    !!selectedCurrencyId &&
    ledgerCurrencyId !== undefined &&
    selectedCurrencyId !== ledgerCurrencyId;
  const currencyError = currencyMismatch
    ? currencyMustMatch
      ? v.currencyMustMatch
      : v.currencyMismatch
    : undefined;

  // Web "Link To" options: payments link a Bill when the organization bills its orders before
  // paying them (defer_grn_billing), otherwise a Purchase Order; receipts link an Invoice.
  const relatableTypeOptions: { key: ItemRelatableType; label: string }[] = isReceipt
    ? [{ key: 'invoice', label: t.labels.invoice }]
    : deferGrnBilling
      ? [{ key: 'bill', label: t.labels.bill }]
      : [{ key: 'purchase', label: t.labels.purchaseOrder }];

  // ---- Validation ----

  const values = (next: Partial<ValidatedValues> = {}): ValidatedValues => ({
    description,
    amount: parseAmount(amountText),
    relatable,
    ...next,
  });

  // Web setValue(..., { shouldValidate: true }): a changed field is validated straight away.
  const validateField = (field: FieldName, next: ValidatedValues) => {
    let message: string | undefined;
    try {
      itemSchema.validateSyncAt(field, next);
    } catch (error) {
      if (error instanceof yup.ValidationError) message = error.message;
    }
    setErrors((current) => ({ ...current, [field]: message }));
  };

  const validateAll = () => {
    try {
      itemSchema.validateSync(values(), { abortEarly: false });
      setErrors({});
      return true;
    } catch (error) {
      if (!(error instanceof yup.ValidationError)) throw error;
      const next: FieldErrors = {};
      for (const issue of error.inner) {
        const field = issue.path as FieldName | undefined;
        if (field && !next[field]) next[field] = issue.message;
      }
      setErrors(next);
      return false;
    }
  };

  // Web dirtyFields: the fields it sets with shouldDirty (ledgers, description and amount) differ
  // from the line's. A row editor that has just opened holds nothing unsaved.
  const isDirty =
    debitLedgerId !== item?.debit_ledger_id ||
    creditLedgerId !== item?.credit_ledger_id ||
    description !== (item?.description || '') ||
    parseAmount(amountText) !== Number(initialAmount);

  // ---- Handlers ----

  const changeLedger = (side: 'debit' | 'credit', ledger: LedgerOption | null) => {
    const currencyId = ledger?.currency?.id;
    setLedgerCurrencyId(currencyId);
    setCurrencyMustMatch(false);
    onLedgerCurrencyDetected?.(currencyId);
    setPickedLedger(ledger);
    if (side === 'debit') setDebitLedgerId(ledger?.id);
    else setCreditLedgerId(ledger?.id);
  };

  const changeRelatableType = (key: string | null) => {
    setRelatableType((key as ItemRelatableType | null) ?? null);
    setRelatable(null);
  };

  const changeDescription = (text: string) => {
    setDescription(text);
    validateField('description', values({ description: text }));
  };

  const changeAmount = (text: string) => {
    const raw = text.replace(/,/g, '');
    if (raw !== '' && !/^\d*\.?\d*$/.test(raw)) return;
    setAmountText(raw);
    validateField('amount', values({ amount: parseAmount(raw) }));
  };

  const resetForm = () => {
    setDebitLedgerId(item?.debit_ledger_id);
    setCreditLedgerId(item?.credit_ledger_id);
    setLedgerCurrencyId(item?.item_form_ledger_currency_id);
    setRelatableType(item?.relatable_type ?? null);
    setRelatable(initialRelatable(item));
    setDescription(item?.description || '');
    setAmountText(initialAmount ? String(initialAmount) : '');
    setErrors({});
    setCurrencyMustMatch(false);
  };

  // Web updateItems. Returns false when the line was not saved.
  const updateItems = () => {
    if (currencyMismatch) {
      setCurrencyMustMatch(true);
      return false;
    }

    const linked = relatableType ? relatable : null;
    const newItem: TransactionItem = {
      debit_ledger_id: debitLedgerId,
      debitLedgerName: debitLedger?.name,
      item_form_ledger_currency_id: ledgerCurrencyId,
      credit_ledger_id: creditLedgerId,
      creditLedgerName: creditLedger?.name,
      amount: parseAmount(amountText),
      description,
      relatable_type: relatableType || null,
      relatable_id: linked?.id ?? null,
      relatable_kind: linked?.kind === 'fuel_voucher_invoice' ? 'fuel_voucher_invoice' : null,
      relatable: linked ?? null,
      relatableNo:
        (typeof linked?.orderNo === 'string' && linked.orderNo) ||
        (typeof linked?.invoiceNo === 'string' && linked.invoiceNo) ||
        undefined,
    };

    // Both changes start from the current lines, so a row edit and the add form applied in the
    // same "Add and Submit" press both land.
    if (index > -1) {
      setItems((current) => current.map((line, i) => (i === index ? newItem : line)));
    } else {
      setItems((current) => [...current, newItem]);
    }
    // Web re-keys the add form, which clears it. WEB-QUIRK: saving an edited row re-keys it too,
    // clearing a line typed there.
    setClearFormKey((key) => key + 1);

    resetForm();
    setShowForm?.(false);
    return true;
  };

  // Web handleSubmit(updateItems): the Add / Done button, and the document form's "Add and
  // Submit" through the handle. Returns false when the line was not saved.
  const submit = () => validateAll() && updateItems();

  useImperativeHandle(ref, () => ({ submit, isDirty: () => isDirty }));

  // ---- Render ----

  const ledgerField = (side: 'debit' | 'credit') => {
    const isDebit = side === 'debit';
    return (
      <View style={styles.row}>
        <View style={styles.flex}>
          <LedgerSelect
            label={
              isDebit ? (isPayment ? t.labels.payDebit : t.labels.toDebit) : t.labels.fromCredit
            }
            value={isDebit ? debitLedgerId : creditLedgerId}
            onChange={(ledger) => changeLedger(side, ledger)}
            addedLedger={addedLedger}
            allowedGroups={
              isDebit
                ? isPayment
                  ? PAYMENT_DEBIT_GROUPS
                  : TRANSFER_DEBIT_GROUPS
                : RECEIPT_CREDIT_GROUPS
            }
            error={currencyError}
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
      {isPayment || isTransfer ? ledgerField('debit') : null}
      {isReceipt ? ledgerField('credit') : null}

      {isPayment || isReceipt ? (
        <>
          <PickerField
            label={t.labels.linkTo}
            icon="link-variant"
            options={relatableTypeOptions}
            selectedKey={relatableType}
            selectedLabel={
              relatableTypeOptions.find((option) => option.key === relatableType)?.label ?? ''
            }
            onSelect={changeRelatableType}
          />

          {relatableType === 'purchase' ? (
            <PurchaseOrderPicker
              value={relatable as PurchaseOrderOption | null}
              ledgerId={debitLedgerId ?? null}
              currencyId={selectedCurrencyId ?? null}
              onChange={setRelatable}
            />
          ) : null}
          {relatableType === 'bill' ? (
            <BillPicker
              value={relatable as BillOption | null}
              stakeholder={debitLedger?.stakeholders?.[0] ?? null}
              currencyId={selectedCurrencyId ?? null}
              onChange={setRelatable}
            />
          ) : null}
          {relatableType === 'invoice' ? (
            <InvoicePicker
              value={relatable as InvoiceOption | null}
              stakeholder={creditLedger?.stakeholders?.[0] ?? null}
              currencyId={selectedCurrencyId ?? null}
              costCenterIds={costCenterIds}
              onChange={setRelatable}
            />
          ) : null}
        </>
      ) : null}

      <TextInput
        mode="outlined"
        dense
        label={t.labels.description}
        value={description}
        error={!!errors.description}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        style={{ backgroundColor: palette.paper }}
        onChangeText={changeDescription}
      />
      <FieldError message={errors.description} />

      <TextInput
        mode="outlined"
        dense
        label={t.labels.amount}
        value={formatCommaSeparatedValue(amountText)}
        keyboardType="decimal-pad"
        error={!!errors.amount}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        style={{ backgroundColor: palette.paper }}
        onChangeText={changeAmount}
      />
      <FieldError message={errors.amount} />

      <View style={styles.actions}>
        {item && setShowForm ? (
          <IconButton
            icon="close-box"
            iconColor={palette.success}
            accessibilityLabel={tips.closeEdit}
            onPress={() => setShowForm(false)}
          />
        ) : null}
        <Button mode="contained" icon={item ? 'check' : 'plus'} onPress={submit}>
          {item ? t.buttons.done : t.buttons.add}
        </Button>
      </View>

      {quickAdd ? (
        <QuickAddLedger
          ledgerType={quickAdd}
          onClose={() => setQuickAdd(null)}
          onAdded={(ledger) => {
            // Web LedgerSelect hands a quick-added ledger to onChange; it has no currency yet,
            // so the currency lock is released.
            setAddedLedger(ledger);
            changeLedger(quickAdd, ledger);
          }}
        />
      ) : null}
    </View>
  );
}

// The helper line under a field (web TextField helperText).
function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <HelperText type="error" visible>
      {message}
    </HelperText>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  sideButton: { marginTop: 25 },
  outline: { borderRadius: 10 },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
});
