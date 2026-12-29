import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Button,
  Checkbox,
  Icon,
  IconButton,
  Portal,
  SegmentedButtons,
  Snackbar,
  Text,
  TextInput,
} from 'react-native-paper';
import type { OrderGrn } from '../../../api/modules/procurement/grns/services';
import {
  purchaseBillErrorMessage,
  purchaseBillsApi,
  type BillableOrder,
  type PurchaseBill,
  type PurchaseBillPayload,
} from '../../../api/modules/procurement/purchaseBills/services';
import type { PurchaseOrder } from '../../../api/modules/procurement/purchaseOrders/services';
import { useAuth } from '../../../auth/AuthProvider';
import FullScreenDialog from '../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../components/common/ScreenState';
import DateTimeInput from '../../../components/form/DateTimeInput';
import NumberInput from '../../../components/form/NumberInput';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { billableOrderKey, grnKeys, purchaseBillKeys, useLedgerSelectOptions } from './grnQueries';
import AppliesToSelect from './purchaseBills/AppliesToSelect';

const t = dictionary.procurement.forms.grns.purchaseBillForm;
const ve = t.errors.validation;
const extra = dictionary.procurementExtra.grns;
const tips = dictionary.tooltips;

// Web LedgerSelect allowedGroups of an item's Debit Ledger.
const DEBIT_LEDGER_GROUPS = [
  'Direct Expenses',
  'Indirect Expenses',
  'Current Assets',
  'Current Liabilities',
];

// toLocaleString(undefined, { minimumFractionDigits: 2 }) as web prints these amounts.
const amountText = (value: number) =>
  Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2 });

type BillGrn = Pick<OrderGrn, 'id' | 'grnNo'> &
  Partial<Pick<OrderGrn, 'unbilled_amount' | 'vat_exempt_amount'>>;
type BillOrder = Pick<PurchaseOrder, 'id' | 'orderNo'>;

type Props = {
  // Exactly one of grn / order, as on web; when editing, the bill's own source.
  grn?: BillGrn;
  order?: BillOrder;
  // The bill to edit (purchaseBillsApi.details).
  existingBill?: PurchaseBill;
  onClose: () => void;
  // Shows the success message in the opener; without it the form shows it itself.
  onNotice?: (message: string) => void;
};

type BillItemRow = {
  purchase_order_item_id: number;
  product_name?: string;
  remaining_amount: number;
  amount: number | null;
  debit_ledger_id: number | null;
  vat_exempted: boolean;
};

type BillCostRow = {
  purchase_order_additional_cost_id: number;
  ledger_name?: string;
  remaining_amount: number;
  amount: number | null;
  vat_exempted: boolean;
};

type AdjustmentRow = {
  key: number;
  complement_ledger_id: number | null;
  type: 'addition' | 'deduction';
  description: string;
  amount: number | null;
  percentage: number | null;
  purchase_order_item_ids: number[];
};

// Port of live-repo procurement/grns/PurchaseBillFormDialog.jsx: creates (or, with
// existingBill, edits) a Purchase Bill against a GRN or directly against a Purchase Order.
// A direct-order bill first loads the order's billable items and additional costs.
export function PurchaseBillFormDialog({ grn, order, existingBill, onClose, onNotice }: Props) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  // The order details the form started from (null for a GRN bill, which needs none).
  const [loaded, setLoaded] = useState<BillableOrder | null | undefined>(order ? undefined : null);

  const billableQuery = useQuery({
    queryKey: billableOrderKey(organizationId, order?.id ?? 0),
    queryFn: () => purchaseBillsApi.billableOrder(order?.id ?? 0),
    enabled: !!order,
  });
  if (
    loaded === undefined &&
    billableQuery.data &&
    !(billableQuery.isFetching && !billableQuery.isFetchedAfterMount)
  ) {
    setLoaded(billableQuery.data);
  }

  const documentNo = grn ? grn.grnNo : (order?.orderNo ?? '');
  const title = existingBill
    ? format(t.titles.edit, { invoiceNo: existingBill.invoiceNo, documentNo })
    : format(t.titles.create, { documentNo });

  const finish = (message: string) => {
    if (onNotice) {
      if (message) onNotice(message);
      onClose();
    } else if (message) {
      setDoneMessage(message);
    } else {
      onClose();
    }
  };

  if (doneMessage !== null) {
    return (
      <Portal>
        <Snackbar visible onDismiss={onClose} duration={4000}>
          {doneMessage}
        </Snackbar>
      </Portal>
    );
  }

  if (loaded !== undefined) {
    return (
      <BillForm
        title={title}
        grn={grn}
        order={order}
        existingBill={existingBill}
        orderDetails={loaded}
        onClose={onClose}
        onDone={finish}
      />
    );
  }

  return (
    <FullScreenDialog
      title={title}
      closeLabel={t.buttons.cancel}
      onDismiss={onClose}
      loading={!billableQuery.isError}
      footer={
        <Button mode="text" onPress={onClose}>
          {t.buttons.cancel}
        </Button>
      }
    >
      {billableQuery.isError ? (
        <ErrorState error={billableQuery.error} onRetry={() => void billableQuery.refetch()} />
      ) : null}
    </FullScreenDialog>
  );
}

// Web nonInventoryItems / billableAdditionalCosts and the rows put in the form for them.
function billLines(orderDetails: BillableOrder | null, existingBill?: PurchaseBill) {
  // Editing: this bill's own amounts still count as billed on the order, so they are added
  // back to each remaining amount.
  const existingItemAmounts: Record<number, number> = {};
  const existingCostAmounts: Record<number, number> = {};
  for (const item of existingBill?.items ?? []) {
    if (item.purchase_order_item_id) {
      existingItemAmounts[item.purchase_order_item_id] = Number(item.amount) || 0;
    }
    if (item.purchase_order_additional_cost_id) {
      existingCostAmounts[item.purchase_order_additional_cost_id] = Number(item.amount) || 0;
    }
  }

  const orderItems = orderDetails?.purchase_order_items ?? [];
  // On an order mixing VAT and non-VAT lines, the 0% lines start ticked "No VAT".
  const orderHasVatLines = orderItems.some(
    (item) => Number(item.vat_percentage) > 0 && !item.vat_exempted
  );
  const items: BillItemRow[] = orderItems
    .filter((item) => item.product?.type !== 'Inventory')
    .map((item) => ({
      item,
      remaining: Number(item.remaining_amount) + (existingItemAmounts[item.id] || 0),
    }))
    .filter(({ remaining }) => remaining > 0)
    .map(({ item, remaining }) => ({
      purchase_order_item_id: item.id,
      product_name: item.product?.item_name || item.product?.name,
      remaining_amount: remaining,
      amount: existingItemAmounts[item.id] ?? remaining,
      // WEB-QUIRK: never prefilled, so editing a bill falls back to the default ledger unless
      // one is picked again.
      debit_ledger_id: null,
      // WEB-QUIRK: recomputed from the order, so an edited bill's own "No VAT" ticks are not
      // restored.
      vat_exempted:
        Boolean(item.vat_exempted) || (orderHasVatLines && !(Number(item.vat_percentage) > 0)),
    }));

  // Additional costs are billed here only while the order has no GRN.
  const costs: BillCostRow[] = orderDetails?.has_grn
    ? []
    : (orderDetails?.additional_costs ?? [])
        .map((cost) => ({
          cost,
          remaining: Number(cost.remaining_amount) + (existingCostAmounts[cost.id] || 0),
        }))
        .filter(({ remaining }) => remaining > 0)
        .map(({ cost, remaining }) => ({
          purchase_order_additional_cost_id: cost.id,
          ledger_name: cost.ledger?.name,
          remaining_amount: remaining,
          amount: existingCostAmounts[cost.id] ?? remaining,
          vat_exempted: Boolean(cost.vat_exempted),
        }));

  return { items, costs };
}

// Web yup amount rules: required, greater than 0 and, for bill lines, within the remaining.
function amountError(value: number | null, remaining?: number, maxMessage?: string) {
  if (value === null || Number.isNaN(value)) return ve.amount.required;
  if (!(value > 0)) return ve.amount.positive;
  if (remaining !== undefined && !(value <= remaining)) return maxMessage;
  return undefined;
}

// Web SectionHeader: icon, title and an info hint (a tooltip on web, tapped open here).
function SectionHeader({ icon, title, hint }: { icon: string; title: string; hint?: string }) {
  const { palette } = useAppTheme();
  const [showHint, setShowHint] = useState(false);
  return (
    <View>
      <View style={styles.sectionHeader}>
        <Icon source={icon} size={18} color={palette.textSecondary} />
        <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>{title}</Text>
        {hint ? (
          <IconButton
            icon="information-outline"
            size={16}
            iconColor={palette.textSecondary}
            accessibilityLabel={hint}
            onPress={() => setShowHint((open) => !open)}
            style={styles.hintButton}
          />
        ) : null}
      </View>
      {hint && showHint ? (
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

function BillForm({
  title,
  grn,
  order,
  existingBill,
  orderDetails,
  onClose,
  onDone,
}: {
  title: string;
  grn?: BillGrn;
  order?: BillOrder;
  existingBill?: PurchaseBill;
  orderDetails: BillableOrder | null;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const orgVatPercentage = Number(authOrganization?.organization.settings?.vat_percentage) || 0;

  // ---- Form values (web useForm defaultValues) ----
  const [transactionDate, setTransactionDate] = useState<string | null>(() =>
    existingBill ? dayjs(existingBill.transaction_date).toISOString() : dayjs().toISOString()
  );
  const [dueDate, setDueDate] = useState<string | null>(existingBill?.due_date || null);
  const [internalReference, setInternalReference] = useState(
    existingBill?.internal_reference || ''
  );
  const [supplierReference, setSupplierReference] = useState(
    existingBill?.supplier_reference || ''
  );
  const [narration, setNarration] = useState(existingBill?.narration || '');
  const [vatPercentage, setVatPercentage] = useState<number | null>(() => {
    const initial = existingBill ? existingBill.vat_percentage : orgVatPercentage;
    return initial ? Number(initial) : null;
  });
  const [{ items: initialItems, costs: initialCosts }] = useState(() =>
    billLines(orderDetails, existingBill)
  );
  const [items, setItems] = useState(initialItems);
  const [costs, setCosts] = useState(initialCosts);
  const [adjustments, setAdjustments] = useState<AdjustmentRow[]>(() =>
    (existingBill?.adjustments ?? []).map((adjustment, index) => ({
      key: index,
      complement_ledger_id:
        adjustment.complement_ledger?.id ?? adjustment.complement_ledger_id ?? null,
      type: adjustment.type,
      description: adjustment.description ?? '',
      amount: adjustment.amount,
      percentage: null,
      purchase_order_item_ids: adjustment.purchase_order_items?.map((item) => item.id) || [],
    }))
  );
  const [nextKey, setNextKey] = useState(existingBill?.adjustments?.length ?? 0);
  const [submitted, setSubmitted] = useState(false);
  const [notice, setNotice] = useState('');

  const debitLedgerOptions = useLedgerSelectOptions(DEBIT_LEDGER_GROUPS);
  const adjustmentLedgerOptions = useLedgerSelectOptions();

  // ---- Amounts (web baseAmount, vatExemptAmount, netPayable) ----
  const vatPercent = Number(vatPercentage) || 0;
  // A GRN bill bills the GRN's whole unbilled amount; a direct-order bill the amounts
  // entered per item / additional cost. WEB-QUIRK: when editing a GRN bill, its source has
  // no unbilled_amount, so the base (and every % adjustment) is 0, as on web.
  const baseAmount = grn
    ? Number(grn.unbilled_amount) || 0
    : items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0) +
      costs.reduce((sum, cost) => sum + (Number(cost.amount) || 0), 0);
  const vatExemptAmount = grn
    ? Number(grn.vat_exempt_amount) || 0
    : items.reduce((sum, item) => sum + (item.vat_exempted ? Number(item.amount) || 0 : 0), 0) +
      costs.reduce((sum, cost) => sum + (cost.vat_exempted ? Number(cost.amount) || 0 : 0), 0);
  const adjustmentsTotal = adjustments.reduce((sum, adjustment) => {
    const amount = Number(adjustment.amount) || 0;
    return sum + (adjustment.type === 'deduction' ? -amount : amount);
  }, 0);
  const netPayable =
    baseAmount + ((baseAmount - vatExemptAmount) * vatPercent) / 100 + adjustmentsTotal;

  // ---- Validation (web yup schema) ----
  const fieldErrors = {
    transaction_date: transactionDate ? undefined : ve.billDate.required,
    internal_reference: internalReference.length > 20 ? ve.maxChars : undefined,
    supplier_reference: supplierReference.length > 20 ? ve.maxChars : undefined,
    vat_percentage:
      vatPercentage === null
        ? undefined
        : vatPercentage < 0
          ? ve.vat.min
          : vatPercentage > 100
            ? ve.vat.max
            : undefined,
  };
  const itemErrors = items.map((item) =>
    amountError(item.amount, item.remaining_amount, ve.amount.maxRemainingItem)
  );
  const costErrors = costs.map((cost) =>
    amountError(cost.amount, cost.remaining_amount, ve.amount.maxRemainingCost)
  );
  const adjustmentErrors = adjustments.map((adjustment) => ({
    complement_ledger_id: adjustment.complement_ledger_id === null ? ve.ledger.required : undefined,
    description: adjustment.description ? undefined : ve.description.required,
    amount: amountError(adjustment.amount),
  }));
  const shown = (error?: string) => (submitted ? error : undefined);

  // ---- Adjustments ----
  const updateAdjustment = (key: number, patch: Partial<AdjustmentRow>) =>
    setAdjustments((list) =>
      list.map((adjustment) => (adjustment.key === key ? { ...adjustment, ...patch } : adjustment))
    );

  // Web recalcAdjustmentAmount: the amount follows the percentage, taken of the selected
  // items' subtotal or of the whole bill. WEB-QUIRK: the items' subtotal uses the amounts the
  // form opened with (web field array values), not later edits.
  const percentageAmount = (
    adjustment: AdjustmentRow,
    percentage: number | null,
    itemIds: number[]
  ) => {
    if (percentage === null || Number.isNaN(Number(percentage))) return adjustment.amount;
    const base =
      itemIds.length > 0
        ? initialItems
            .filter((item) => itemIds.includes(item.purchase_order_item_id))
            .reduce((sum, item) => sum + Number(item.amount || 0), 0)
        : baseAmount;
    return Math.round(((base * Number(percentage)) / 100) * 100) / 100;
  };

  const addAdjustment = () => {
    setAdjustments((list) => [
      ...list,
      {
        key: nextKey,
        type: 'deduction',
        complement_ledger_id: null,
        amount: null,
        description: '',
        percentage: null,
        purchase_order_item_ids: [],
      },
    ]);
    setNextKey((key) => key + 1);
  };

  // ---- Submit ----
  const saveBill = useMutation({
    mutationFn: (payload: PurchaseBillPayload) =>
      existingBill
        ? purchaseBillsApi.update(existingBill.id, payload)
        : grn
          ? purchaseBillsApi.createForGrn(grn.id, payload)
          : purchaseBillsApi.createForOrder(order?.id ?? 0, payload),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: [...grnKeys.all(organizationId), 'order'] });
      void queryClient.invalidateQueries({
        queryKey: ['procurement', organizationId, 'purchaseOrders'],
      });
      void queryClient.invalidateQueries({ queryKey: purchaseBillKeys.all(organizationId) });
      onDone(data?.message ?? '');
    },
    onError: (error) =>
      setNotice(
        purchaseBillErrorMessage(
          error,
          existingBill ? t.messages.saveFailedUpdate : t.messages.saveFailedCreate
        )
      ),
  });

  const submit = () => {
    setSubmitted(true);
    const firstError = [
      ...Object.values(fieldErrors),
      ...itemErrors,
      ...costErrors,
      ...adjustmentErrors.flatMap((errors) => Object.values(errors)),
    ].find(Boolean);
    if (firstError) {
      setNotice(firstError);
      return;
    }
    saveBill.mutate({
      internal_reference: internalReference,
      supplier_reference: supplierReference,
      narration,
      transaction_date: transactionDate ?? '',
      due_date: dueDate,
      // WEB-QUIRK: web sends `vat_percentage || undefined`, so a 0% VAT is not sent at all.
      vat_percentage: vatPercentage || undefined,
      adjustments: adjustments.map((adjustment) => ({
        complement_ledger_id: adjustment.complement_ledger_id ?? 0,
        type: adjustment.type,
        description: adjustment.description,
        amount: adjustment.amount ?? 0,
        purchase_order_item_ids:
          adjustment.purchase_order_item_ids.length > 0
            ? adjustment.purchase_order_item_ids
            : undefined,
      })),
      items: items
        .filter((item) => Number(item.amount) > 0)
        .map((item) => ({
          purchase_order_item_id: item.purchase_order_item_id,
          amount: item.amount ?? 0,
          debit_ledger_id: item.debit_ledger_id || undefined,
          vat_exempted: Boolean(item.vat_exempted),
        })),
      additional_costs: costs
        .filter((cost) => Number(cost.amount) > 0)
        .map((cost) => ({
          purchase_order_additional_cost_id: cost.purchase_order_additional_cost_id,
          amount: cost.amount ?? 0,
        })),
    });
  };

  // ---- Render ----
  const itemOptions = initialItems.map((item) => ({
    id: item.purchase_order_item_id,
    label: item.product_name ?? '',
  }));
  const vatHelper =
    vatExemptAmount > 0
      ? format(t.messages.vatHelperExcluding, { amount: amountText(vatExemptAmount) })
      : t.messages.vatHelper;
  const inputStyle = { backgroundColor: palette.paper };
  const cardStyle = [styles.card, { borderColor: palette.divider }];

  return (
    <FullScreenDialog
      title={title}
      closeLabel={t.buttons.cancel}
      onDismiss={onClose}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      footer={
        <>
          <Button mode="text" onPress={onClose}>
            {t.buttons.cancel}
          </Button>
          <Button
            mode="contained"
            loading={saveBill.isPending}
            disabled={saveBill.isPending}
            onPress={submit}
          >
            {existingBill ? t.buttons.updateBill : t.buttons.createBill}
          </Button>
        </>
      }
    >
      {/* ---- Bill Details ---- */}
      <SectionHeader icon="receipt-text-outline" title={t.sections.billDetails} />
      <DateTimeInput
        label={t.labels.billDate}
        value={transactionDate}
        error={shown(fieldErrors.transaction_date)}
        onChange={setTransactionDate}
      />
      <DateTimeInput
        label={t.labels.dueDate}
        value={dueDate}
        minDate={transactionDate}
        onChange={setDueDate}
      />
      <View style={styles.row}>
        <View style={styles.flex}>
          <TextInput
            mode="outlined"
            dense
            label={t.labels.internalRef}
            value={internalReference}
            maxLength={20}
            error={!!shown(fieldErrors.internal_reference)}
            onChangeText={setInternalReference}
            outlineStyle={styles.outline}
            outlineColor={palette.divider}
            style={inputStyle}
          />
          {shown(fieldErrors.internal_reference) ? (
            <Text style={[styles.error, { color: palette.error }]}>
              {fieldErrors.internal_reference}
            </Text>
          ) : null}
        </View>
        <View style={styles.flex}>
          <TextInput
            mode="outlined"
            dense
            label={t.labels.supplierRef}
            value={supplierReference}
            maxLength={20}
            error={!!shown(fieldErrors.supplier_reference)}
            onChangeText={setSupplierReference}
            outlineStyle={styles.outline}
            outlineColor={palette.divider}
            style={inputStyle}
          />
          {shown(fieldErrors.supplier_reference) ? (
            <Text style={[styles.error, { color: palette.error }]}>
              {fieldErrors.supplier_reference}
            </Text>
          ) : null}
        </View>
      </View>
      <TextInput
        mode="outlined"
        dense
        multiline
        label={t.labels.narration}
        value={narration}
        onChangeText={setNarration}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        style={inputStyle}
      />

      {/* ---- Amount summary ---- */}
      <View
        style={[
          styles.summary,
          { backgroundColor: palette.background, borderColor: palette.divider },
        ]}
      >
        <SectionHeader
          icon="cash-multiple"
          title={grn ? t.labels.goodsServicesAmount : t.labels.itemsTotal}
          hint={tips.movesOutOfUnbilledGoods}
        />
        <Text style={[styles.amount, { color: palette.textPrimary }]}>
          {amountText(baseAmount)}
        </Text>
        <View style={styles.row}>
          <NumberInput
            label={t.labels.vatPercent}
            value={vatPercentage}
            error={shown(fieldErrors.vat_percentage)}
            onChange={setVatPercentage}
          />
        </View>
        {!shown(fieldErrors.vat_percentage) ? (
          <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
            {vatHelper}
          </Text>
        ) : null}
      </View>

      {/* ---- Items to Bill (direct-order bills) ---- */}
      {items.length > 0 ? (
        <>
          <SectionHeader
            icon="wallet-outline"
            title={t.sections.itemsToBill}
            hint={t.hints.itemsToBill}
          />
          {items.map((item, index) => (
            <View key={item.purchase_order_item_id} style={cardStyle}>
              <Text style={[styles.name, { color: palette.textPrimary }]}>{item.product_name}</Text>
              <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                {t.labels.remaining} {amountText(item.remaining_amount)}
              </Text>
              <View style={styles.row}>
                <NumberInput
                  label={t.labels.amountToBill}
                  value={item.amount}
                  error={shown(itemErrors[index])}
                  onChange={(amount) =>
                    setItems((list) =>
                      list.map((row, i) => (i === index ? { ...row, amount } : row))
                    )
                  }
                />
              </View>
              <View style={styles.selectRow}>
                <View style={styles.flex}>
                  <SelectInput
                    label={t.labels.debitLedger}
                    options={debitLedgerOptions}
                    value={item.debit_ledger_id ? String(item.debit_ledger_id) : ''}
                    onChange={(option) =>
                      setItems((list) =>
                        list.map((row, i) =>
                          i === index ? { ...row, debit_ledger_id: Number(option.value) } : row
                        )
                      )
                    }
                  />
                </View>
                {item.debit_ledger_id ? (
                  <IconButton
                    icon="close"
                    accessibilityLabel={extra.billForm.clear}
                    onPress={() =>
                      setItems((list) =>
                        list.map((row, i) =>
                          i === index ? { ...row, debit_ledger_id: null } : row
                        )
                      )
                    }
                    style={styles.clear}
                  />
                ) : null}
              </View>
              <Checkbox.Item
                label={t.labels.noVatOnLine}
                status={item.vat_exempted ? 'checked' : 'unchecked'}
                position="leading"
                style={styles.checkbox}
                labelStyle={styles.checkboxLabel}
                onPress={() =>
                  setItems((list) =>
                    list.map((row, i) =>
                      i === index ? { ...row, vat_exempted: !row.vat_exempted } : row
                    )
                  )
                }
              />
            </View>
          ))}
        </>
      ) : null}

      {/* ---- Additional Costs to Bill (direct-order bills without a GRN) ---- */}
      {costs.length > 0 ? (
        <>
          <SectionHeader
            icon="truck-outline"
            title={t.sections.additionalCostsToBill}
            hint={t.hints.additionalCostsToBill}
          />
          {costs.map((cost, index) => (
            <View key={cost.purchase_order_additional_cost_id} style={cardStyle}>
              <Text style={[styles.name, { color: palette.textPrimary }]}>
                {cost.ledger_name}
                {cost.vat_exempted ? (
                  <Text
                    variant="bodySmall"
                    style={{ color: palette.textSecondary }}
                    accessibilityLabel={tips.thisCostIsExcludedFromVat}
                  >
                    {` ${t.labels.vatExemptParen}`}
                  </Text>
                ) : null}
              </Text>
              <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                {t.labels.remaining} {amountText(cost.remaining_amount)}
              </Text>
              <View style={styles.row}>
                <NumberInput
                  label={t.labels.amountToBill}
                  value={cost.amount}
                  error={shown(costErrors[index])}
                  onChange={(amount) =>
                    setCosts((list) =>
                      list.map((row, i) => (i === index ? { ...row, amount } : row))
                    )
                  }
                />
              </View>
            </View>
          ))}
        </>
      ) : null}

      {/* ---- Adjustments ---- */}
      <SectionHeader
        icon="playlist-check"
        title={t.sections.adjustments}
        hint={t.hints.adjustments}
      />
      {adjustments.map((adjustment, index) => {
        const errors = adjustmentErrors[index];
        return (
          <View key={adjustment.key} style={cardStyle}>
            <SelectInput
              label={t.labels.ledger}
              options={adjustmentLedgerOptions}
              value={adjustment.complement_ledger_id ? String(adjustment.complement_ledger_id) : ''}
              error={shown(errors.complement_ledger_id)}
              onChange={(option) =>
                updateAdjustment(adjustment.key, { complement_ledger_id: Number(option.value) })
              }
            />
            <Text style={[styles.label, { color: palette.textSecondary }]}>{t.labels.type}</Text>
            <SegmentedButtons
              value={adjustment.type}
              onValueChange={(type) =>
                updateAdjustment(adjustment.key, { type: type as AdjustmentRow['type'] })
              }
              buttons={[
                { value: 'addition', label: t.options.addition },
                { value: 'deduction', label: t.options.subtraction },
              ]}
            />
            <View style={styles.row}>
              <NumberInput
                label={extra.billForm.percent}
                suffix={extra.billForm.percent}
                value={adjustment.percentage}
                onChange={(percentage) =>
                  updateAdjustment(adjustment.key, {
                    percentage,
                    amount: percentageAmount(
                      adjustment,
                      percentage,
                      adjustment.purchase_order_item_ids
                    ),
                  })
                }
              />
            </View>
            {items.length > 0 ? (
              <AppliesToSelect
                label={t.labels.appliesTo}
                closeLabel={t.buttons.cancel}
                options={itemOptions}
                value={adjustment.purchase_order_item_ids}
                onChange={(ids) =>
                  updateAdjustment(adjustment.key, {
                    purchase_order_item_ids: ids,
                    amount: percentageAmount(adjustment, adjustment.percentage, ids),
                  })
                }
              />
            ) : null}
            <View>
              <TextInput
                mode="outlined"
                dense
                label={t.labels.description}
                value={adjustment.description}
                error={!!shown(errors.description)}
                onChangeText={(description) => updateAdjustment(adjustment.key, { description })}
                outlineStyle={styles.outline}
                outlineColor={palette.divider}
                style={inputStyle}
              />
              {shown(errors.description) ? (
                <Text style={[styles.error, { color: palette.error }]}>{errors.description}</Text>
              ) : null}
            </View>
            <View style={styles.amountRow}>
              <NumberInput
                label={t.labels.amount}
                value={adjustment.amount}
                error={shown(errors.amount)}
                onChange={(amount) => updateAdjustment(adjustment.key, { amount })}
              />
              <IconButton
                icon="delete-outline"
                iconColor={palette.error}
                accessibilityLabel={tips.removeAdjustment}
                onPress={() =>
                  setAdjustments((list) => list.filter((row) => row.key !== adjustment.key))
                }
              />
            </View>
          </View>
        );
      })}
      <View style={styles.start}>
        <Button mode="text" compact icon="plus" onPress={addAdjustment}>
          {t.buttons.addAdjustment}
        </Button>
      </View>

      {/* ---- Net Payable ---- */}
      <View
        style={[
          styles.netPayable,
          { backgroundColor: palette.background, borderColor: palette.primary },
        ]}
      >
        <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
          {t.labels.netPayableToSupplier}
        </Text>
        <Text style={[styles.netAmount, { color: palette.primary }]}>{amountText(netPayable)}</Text>
      </View>
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: 8 },
  selectRow: { flexDirection: 'row', alignItems: 'flex-start' },
  amountRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  start: { flexDirection: 'row' },
  outline: { borderRadius: 10 },
  error: { fontSize: 12, marginTop: 2, marginLeft: 4 },
  label: { fontFamily: fonts.medium, fontSize: 13 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 28 },
  sectionTitle: { fontFamily: fonts.semiBold, fontSize: 14 },
  hintButton: { margin: 0 },
  summary: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 6 },
  amount: { fontFamily: fonts.semiBold, fontSize: 20 },
  card: { borderWidth: 1, borderRadius: 10, padding: 10, gap: 8 },
  name: { fontFamily: fonts.medium },
  clear: { marginTop: 26 },
  checkbox: { paddingHorizontal: 0, paddingVertical: 2 },
  checkboxLabel: { textAlign: 'left' },
  netPayable: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
  },
  netAmount: { fontFamily: fonts.bold, fontSize: 20 },
});
