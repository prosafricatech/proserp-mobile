import { useMutation } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';
import { Button, Dialog, IconButton, Portal, SegmentedButtons, Text } from 'react-native-paper';
import { getErrorMessage, getFieldErrors } from '../../../../api/client';
import type { Currency, Stakeholder } from '../../../../api/modules/masters/types';
import {
  purchaseOrdersApi,
  type PurchaseOrder,
} from '../../../../api/modules/procurement/purchaseOrders/services';
import { useAuth } from '../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import type { CostCenterOption } from '../../../../components/form/CostCenterMultiSelect';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { useInvalidateReceipts } from '../../grns/grnQueries';
import { useCurrencies } from '../../../masters/currencies/currencyQueries';
import { useProductOptions } from '../../shared/useProcurementOptions';
import { useStakeholderLedgers } from '../purchaseOrderQueries';
import PurchaseOrderAdditionalCostsTab from './PurchaseOrderAdditionalCostsTab';
import PurchaseOrderAdditionalCostsTabRow from './PurchaseOrderAdditionalCostsTabRow';
import type {
  OrderCost,
  OrderErrorKey,
  OrderErrors,
  OrderHeader,
  OrderItem,
  OrderLineFormHandle,
} from './purchaseOrderFormTypes';
import PurchaseOrderItemForm, { type LastPriceContext } from './PurchaseOrderItemForm';
import PurchaseOrderItemRow from './PurchaseOrderItemRow';
import PurchaseOrderPaymentAndReceive from './PurchaseOrderPaymentAndReceive';
import PurchaseOrderSummary from './PurchaseOrderSummary';
import PurchaseOrderTopInformation from './PurchaseOrderTopInformation';

const forms = dictionary.procurement.forms.purchases;
const t = forms.orderDialog;
const validation = t.errors.validation;
const itemValidation = forms.itemForm.errors.validation;
const extra = dictionary.procurementExtra.purchases;

type Tab = 'items' | 'additionalCosts' | 'termsAndRemarks';
const TABS: Tab[] = ['items', 'additionalCosts', 'termsAndRemarks'];

// Server validation errors that have a field on this form.
const SERVER_FIELDS: OrderErrorKey[] = [
  'order_date',
  'currency_id',
  'cost_centers',
  'exchange_rate',
  'credit_ledger_id',
  'store_id',
  'stakeholder_ledger_id',
];
// Errors shown above the tabs, so a failed submit scrolls back up to them.
const TOP_FIELDS: OrderErrorKey[] = [
  'order_date',
  'currency_id',
  'cost_centers',
  'exchange_rate',
  'stakeholder_ledger_id',
];

type Props = {
  // GET /purchase_orders/{id}/edit when editing; omitted for a new order.
  order?: PurchaseOrder | null;
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo procurement/purchases/purchaseOrderForm/PurchaseOrderDialogForm.jsx: top
// information, order summary and the Items / Additional Costs / Terms & Remarks tabs.
export default function PurchaseOrderDialogForm({ order = null, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const invalidateReceipts = useInvalidateReceipts();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const costCenters = (authOrganization?.costCenters ?? []) as CostCenterOption[];
  const canInstantPay = checkOrganizationPermission(PERMISSIONS.PURCHASES_INSTANT_PAY);
  const canInstantReceive = checkOrganizationPermission(PERMISSIONS.PURCHASES_INSTANT_RECEIVE);
  const scrollRef = useRef<KeyboardAwareScrollViewRef>(null);

  // ---------- state ----------
  const [header, setHeader] = useState<OrderHeader>(() => ({
    order_date: (order ? dayjs(order.order_date) : dayjs()).toISOString(),
    stakeholder_id: order
      ? order.stakeholder_id !== undefined
        ? order.stakeholder_id
        : order.stakeholder?.id
          ? Number(order.stakeholder.id)
          : null
      : null,
    reference: order?.reference ?? null,
    date_required: order?.date_required ?? null,
    currency_id: order?.currency_id ? order.currency_id : 1,
    exchange_rate: order?.exchange_rate ? order.exchange_rate : 1,
    cost_centers: order?.cost_centers
      ? order.cost_centers
      : costCenters.length === 1
        ? costCenters
        : [],
    terms_of_payment: order?.terms_of_payment ?? null,
    remarks: order?.remarks ?? null,
    instant_pay: order ? !!order.instant_pay && canInstantPay : canInstantPay,
    instant_receive: order ? !!order.instant_receive && canInstantReceive : false,
    credit_ledger_id:
      order && order.instant_pay && canInstantPay ? (order.credit_ledger?.id ?? null) : null,
    store_id:
      order && !!order.instant_receive && canInstantReceive ? (order.store?.id ?? null) : null,
  }));
  const [items, setItems] = useState<OrderItem[]>(() => order?.purchase_order_items ?? []);
  const [additionalCosts, setAdditionalCosts] = useState<OrderCost[]>(() =>
    (order?.additional_costs ?? []).map((cost) => ({ ...cost, ledger_name: cost.ledger?.name }))
  );
  const [addedStakeholder, setAddedStakeholder] = useState<Stakeholder | null>(null);
  const [checked, setChecked] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>('items');
  // The open line and cost forms (add forms and row editors) with the tab each one is on.
  const lineForms = useRef(new Map<string, { tab: Tab; form: OrderLineFormHandle }>());
  // While "Add and Submit" runs, every line and cost change is also recorded here, because the
  // order is saved in the same press, before React re-renders with the new lists.
  const pending = useRef<{ items: OrderItem[]; costs: OrderCost[] } | null>(null);
  const [showWarning, setShowWarning] = useState(false);
  const [clearFormKey, setClearFormKey] = useState(0);
  const [errors, setErrors] = useState<OrderErrors>({});
  const [notice, setNotice] = useState('');

  // ---------- queries ----------
  const productsQuery = useProductOptions();
  const currencies = useCurrencies();
  const stakeholderLedgersQuery = useStakeholderLedgers(header.stakeholder_id);

  // ---------- derived values ----------
  const stakeholderLedgers = header.stakeholder_id ? (stakeholderLedgersQuery.data ?? []) : [];
  // Web always selects the supplier's first ledger as the payable account.
  const supplierLedger = stakeholderLedgers[0] ?? null;
  const stakeholderLedgerId = supplierLedger?.id ?? null;
  const lockedCurrencyId = supplierLedger?.currency_id || supplierLedger?.currency?.id || null;
  const exchangeRateOf = (currencyId: number) =>
    currencies.find((currency) => Number(currency.id) === currencyId)?.exchangeRate || 1;
  // WEB-QUIRK: a supplier account with a currency also replaces a saved exchange rate with
  // that currency's current rate.
  const currencyId = lockedCurrencyId ?? header.currency_id;
  const exchangeRate = lockedCurrencyId ? exchangeRateOf(lockedCurrencyId) : header.exchange_rate;

  // PurchaseOrderPaymentAndReceive: the store picker appears once an Inventory product is ordered.
  const needsStore = (lines: OrderItem[]) =>
    lines.some(
      (item) =>
        productsQuery.data?.find((product) => product.id === item.product?.id)?.type === 'Inventory'
    );
  const displayStoreSelector = needsStore(items);
  // WEB-QUIRK: an existing cash purchase is recognised by its supplier name, and must stay
  // instantly paid.
  const isCashPurchase = order?.stakeholder?.name === 'Cash Purchase';
  const instantPay = canInstantPay && (header.instant_pay || isCashPurchase);
  // Without a supplier, instant receive follows whether there is anything to store.
  const instantReceiveFor = (storeNeeded: boolean) =>
    canInstantReceive && (header.stakeholder_id ? header.instant_receive : storeNeeded);
  const instantReceive = instantReceiveFor(displayStoreSelector);
  // Web sets this error as soon as a store is needed, before any submit.
  const storeError =
    instantReceive && displayStoreSelector && !header.store_id
      ? validation.store.required
      : errors.store_id;

  const totalAmount = items.reduce((total, item) => total + item.rate * item.quantity, 0);
  const vatableAmount = items.reduce(
    (total, item) => total + item.quantity * item.rate * item.vat_percentage * 0.01,
    0
  );
  const additionalCostsAmount = additionalCosts.reduce(
    (total, cost) => total + (parseFloat(String(cost.amount ?? '')) || 0),
    0
  );

  const lastPriceContext: LastPriceContext = {
    stakeholder_id: header.stakeholder_id || null,
    currency_id: currencyId,
    date: header.order_date,
  };

  // ---------- mutation ----------
  const saveMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      order
        ? purchaseOrdersApi.update({ ...payload, id: order.id })
        : purchaseOrdersApi.add(payload),
    onSuccess: (data) => {
      // Web invalidates purchaseOrders; an instantly received order also has a GRN and moved
      // stock, so the receipt queries refresh with it.
      invalidateReceipts();
      onNotice(data?.message || extra.messages.saved);
      onClose();
    },
    onError: (error) => {
      const fieldErrors = getFieldErrors(error);
      const mapped: OrderErrors = {};
      SERVER_FIELDS.forEach((field) => {
        if (fieldErrors[field]) mapped[field] = fieldErrors[field];
      });
      if (Object.keys(mapped).length) setErrors((current) => ({ ...current, ...mapped }));
      setNotice(getErrorMessage(error));
    },
  });

  // ---------- validation and submit ----------
  // Checks the order with these lines (the store rules follow the lines' products).
  const validate = (lines: OrderItem[]): OrderErrors => {
    const storeNeeded = needsStore(lines);
    const receive = instantReceiveFor(storeNeeded);
    const next: OrderErrors = {};
    if (!header.order_date) next.order_date = validation.orderDate.required;
    if (!(currencyId > 0)) next.currency_id = validation.currency.required;
    if (header.cost_centers.length < 1) next.cost_centers = validation.costCenters.min;
    if (!(Number(exchangeRate) > 0)) next.exchange_rate = validation.exchangeRate.required;
    if (instantPay && !(Number(header.credit_ledger_id) > 0)) {
      next.credit_ledger_id = validation.creditLedger.required;
    }
    if (receive && storeNeeded && !(Number(header.store_id) > 0)) {
      next.store_id = validation.store.required;
    }
    if (instantPay && !!header.stakeholder_id && !receive && !(Number(stakeholderLedgerId) > 0)) {
      next.stakeholder_ledger_id = validation.supplierLedger.required;
    }
    if (lines.length < 1) {
      next.items = validation.items.min;
    } else {
      // Web validates every line too, without showing where; mobile names the first problem.
      for (const item of lines) {
        if (!(Number(item.product?.id ?? item.product_id) > 0)) {
          next.items = itemValidation.product.required;
        } else if (!(Number(item.quantity) > 0)) {
          next.items = itemValidation.quantity.required;
        } else if (!(Number(item.rate) > 0)) {
          next.items = itemValidation.price.required;
        }
        if (next.items) break;
      }
    }
    return next;
  };

  const payload = (lines: OrderItem[], costs: OrderCost[]) => ({
    id: order ? order.id : null,
    displayStoreSelector: needsStore(lines),
    order_date: header.order_date,
    stakeholder_id: header.stakeholder_id,
    currency_id: currencyId,
    exchange_rate: exchangeRate,
    vat_registered: !!organization?.settings?.vat_registered,
    reference: header.reference,
    stakeholder_ledger_id: stakeholderLedgerId,
    date_required: header.date_required,
    instant_pay: instantPay,
    instant_receive: instantReceiveFor(needsStore(lines)),
    credit_ledger_id: header.credit_ledger_id,
    store_id: header.store_id,
    cost_centers: header.cost_centers,
    items: lines.map((item) => ({
      product_id: item.product?.id ? item.product.id : item.product_id,
      quantity: item.quantity,
      measurement_unit_id: item.measurement_unit_id,
      rate: item.rate,
      store_id: item.store_id,
      vat_percentage: item.vat_percentage,
      amount: item.amount,
      item_vat: item.item_vat,
    })),
    terms_of_payment: header.terms_of_payment,
    remarks: header.remarks,
    additional_costs: costs.map((cost) => ({
      ledger_id: cost.ledger_id,
      amount: cost.amount,
      vat_exempted: !!cost.vat_exempted,
    })),
    // Only sent once a supplier was picked; undefined values are left out of the JSON.
    tin: header.tin,
    vrn: header.vrn,
    instant_invoice: header.instant_invoice,
  });

  // `skipLineCheck`: "Submit without add" sends the order even with a line left in a form.
  const submit = (skipLineCheck = false, lines = items, costs = additionalCosts) => {
    const next = validate(lines);
    setErrors(next);
    if (Object.keys(next).length) {
      if (TOP_FIELDS.some((field) => next[field])) {
        scrollRef.current?.scrollTo({ y: 0, animated: true });
      }
      return;
    }
    if (!skipLineCheck && hasUnsavedLine()) {
      setShowWarning(true);
      return;
    }
    saveMutation.mutate(payload(lines, costs));
  };

  // ---------- lines and costs ----------
  // A line or cost form holds input that was not added (web isDirty). Each form knows its own,
  // so the warning still shows after a tab change or another line was added.
  const hasUnsavedLine = () => [...lineForms.current.values()].some(({ form }) => form.isDirty());
  const trackLineForm = (key: string, tab: Tab, form: OrderLineFormHandle | null) => {
    if (form) lineForms.current.set(key, { tab, form });
    else lineForms.current.delete(key);
  };
  const updateItems = (update: (current: OrderItem[]) => OrderItem[]) => {
    if (pending.current)
      pending.current = { ...pending.current, items: update(pending.current.items) };
    setItems(update);
  };
  const updateCosts = (update: (current: OrderCost[]) => OrderCost[]) => {
    if (pending.current)
      pending.current = { ...pending.current, costs: update(pending.current.costs) };
    setAdditionalCosts(update);
  };

  // Web sets submitItemForm, but its line and cost forms are not mounted on the Terms tab where
  // Submit lives, so "Add and Submit" only closed the dialog.
  // Deviation (user decision, 2026-12-23): the forms stay mounted on every tab, so mobile adds
  // the lines and costs that were typed, then submits the order with them. A form with errors
  // opens its tab and nothing is sent.
  const addAndSubmit = () => {
    setShowWarning(false);
    pending.current = { items, costs: additionalCosts };
    let failedTab: Tab | null = null;
    for (const { tab, form } of [...lineForms.current.values()]) {
      if (form.isDirty() && !form.submit()) failedTab = failedTab ?? tab;
    }
    const next = pending.current;
    pending.current = null;
    if (failedTab) {
      setActiveTab(failedTab);
      return;
    }
    submit(true, next.items, next.costs);
  };

  // ---------- header changes ----------
  const changeHeader = (patch: Partial<OrderHeader>) => {
    setHeader((current) => ({ ...current, ...patch }));
    // A changed field is validated again on submit.
    setErrors((current) => {
      const next = { ...current };
      (Object.keys(patch) as OrderErrorKey[]).forEach((key) => delete next[key]);
      return next;
    });
  };

  const changeCurrency = (currency: Currency) =>
    changeHeader({ currency_id: Number(currency.id), exchange_rate: currency.exchangeRate || 1 });

  // The currency a supplier account fixed stays on the form when the supplier changes.
  const lockedCurrency = () =>
    lockedCurrencyId ? { currency_id: currencyId, exchange_rate: exchangeRate } : {};

  const changeStakeholder = (stakeholder: Stakeholder | null) => {
    const id = stakeholder?.id ? Number(stakeholder.id) : null;
    changeHeader({
      ...lockedCurrency(),
      stakeholder_id: id,
      tin: stakeholder?.tin,
      vrn: stakeholder?.vrn,
      instant_pay: !id ? canInstantPay : false,
      instant_receive: !id ? canInstantReceive : false,
      ...(!id ? { instant_invoice: false as const } : {}),
    });
    setErrors((current) => ({ ...current, stakeholder_ledger_id: undefined }));
  };

  const addStakeholder = (stakeholder: Stakeholder) => {
    setAddedStakeholder(stakeholder);
    // WEB-QUIRK: a quick-added supplier keeps the instant pay / receive choices of the
    // previous selection (web only sets stakeholder_id, tin and vrn).
    changeHeader({
      ...lockedCurrency(),
      stakeholder_id: Number(stakeholder.id),
      tin: stakeholder.tin,
      vrn: stakeholder.vrn,
    });
  };

  // ---------- tabs ----------
  // Web mounts a fresh line / cost form on those tabs, which drops what was typed there. Mobile
  // keeps them mounted (hidden), so a typed line is still there for "Add and Submit".
  const goToTab = (tab: Tab) => setActiveTab(tab);
  const tabIndex = TABS.indexOf(activeTab);

  // ---------- render ----------
  return (
    <>
      <FullScreenDialog
        title={order ? format(t.titles.edit, { orderNo: order.orderNo }) : t.titles.new}
        closeLabel={t.buttons.cancel}
        onDismiss={onClose}
        scrollRef={scrollRef}
        notice={notice}
        onNoticeDismiss={() => setNotice('')}
        footer={
          <>
            <Button onPress={onClose} disabled={saveMutation.isPending}>
              {t.buttons.cancel}
            </Button>
            {tabIndex > 0 ? (
              <Button mode="outlined" onPress={() => goToTab(TABS[tabIndex - 1])}>
                {t.buttons.prev}
              </Button>
            ) : null}
            {tabIndex < TABS.length - 1 ? (
              <Button mode="outlined" onPress={() => goToTab(TABS[tabIndex + 1])}>
                {t.buttons.next}
              </Button>
            ) : (
              <Button
                mode="contained"
                loading={saveMutation.isPending}
                disabled={saveMutation.isPending}
                onPress={() => submit()}
              >
                {t.buttons.submit}
              </Button>
            )}
          </>
        }
      >
        <PurchaseOrderTopInformation
          order={order}
          header={header}
          errors={errors}
          currencyId={currencyId}
          exchangeRate={exchangeRate}
          currencyLocked={!!lockedCurrencyId}
          addedStakeholder={addedStakeholder}
          onChange={changeHeader}
          onCurrencyChange={changeCurrency}
          onStakeholderChange={changeStakeholder}
          onStakeholderAdded={addStakeholder}
          onNotice={setNotice}
        />

        <PurchaseOrderSummary
          totalAmount={totalAmount}
          vatableAmount={vatableAmount}
          additionalCostsAmount={additionalCostsAmount}
          checked={checked}
          onCheckedChange={setChecked}
        />

        <SegmentedButtons
          value={activeTab}
          onValueChange={(value) => goToTab(value as Tab)}
          buttons={[
            { value: 'items', label: t.tabs.items },
            { value: 'additionalCosts', label: t.tabs.additionalCosts },
            { value: 'termsAndRemarks', label: t.tabs.termsAndRemarks },
          ]}
        />

        {errors.items ? (
          <View style={[styles.alert, { borderColor: palette.error }]}>
            <Text style={{ color: palette.error }}>{errors.items}</Text>
          </View>
        ) : null}

        {/* The Items and Additional Costs tabs stay mounted (hidden when another tab is open), so
            a line or cost typed but not added is kept for "Add and Submit". */}
        <View style={activeTab === 'items' ? styles.tabPane : styles.hidden}>
          <PurchaseOrderItemForm
            key={clearFormKey}
            ref={(form) => trackLineForm('item-add', 'items', form)}
            checked={checked}
            lastPriceContext={lastPriceContext}
            onNotice={setNotice}
            onSubmit={(item) => {
              updateItems((current) => [...current, item]);
              setErrors((current) => ({ ...current, items: undefined }));
            }}
          />
          {items.map((item, index) => (
            <PurchaseOrderItemRow
              // Web keys the rows by position.
              key={index}
              formRef={(form) => trackLineForm(`item-row-${index}`, 'items', form)}
              item={item}
              index={index}
              checked={checked}
              lastPriceContext={lastPriceContext}
              onNotice={setNotice}
              onReplace={(position, edited) => {
                updateItems((current) =>
                  current.map((line, i) => (i === position ? edited : line))
                );
                // Web re-keys the add form after a row edit (its VAT starts at 0 again).
                setClearFormKey((key) => key + 1);
              }}
              onRemove={(position) =>
                updateItems((current) => current.filter((_, i) => i !== position))
              }
            />
          ))}
        </View>

        <View style={activeTab === 'additionalCosts' ? styles.tabPane : styles.hidden}>
          <PurchaseOrderAdditionalCostsTab
            ref={(form) => trackLineForm('cost-add', 'additionalCosts', form)}
            onSubmit={(cost) => updateCosts((current) => [...current, cost])}
          />
          {additionalCosts.map((cost, index) => (
            <PurchaseOrderAdditionalCostsTabRow
              key={index}
              formRef={(form) => trackLineForm(`cost-row-${index}`, 'additionalCosts', form)}
              additionalCost={cost}
              index={index}
              onReplace={(position, edited) =>
                updateCosts((current) => current.map((line, i) => (i === position ? edited : line)))
              }
              onRemove={(position) =>
                updateCosts((current) => current.filter((_, i) => i !== position))
              }
            />
          ))}
        </View>

        {activeTab === 'termsAndRemarks' ? (
          <PurchaseOrderPaymentAndReceive
            order={order}
            termsOfPayment={header.terms_of_payment}
            remarks={header.remarks}
            onTermsOfPaymentChange={(terms_of_payment) => changeHeader({ terms_of_payment })}
            onRemarksChange={(remarks) => changeHeader({ remarks })}
            stakeholderId={header.stakeholder_id}
            canInstantPay={canInstantPay}
            canInstantReceive={canInstantReceive}
            instantPay={instantPay}
            instantReceive={instantReceive}
            onInstantPayChange={(instant_pay) => changeHeader({ instant_pay })}
            onInstantReceiveChange={(instant_receive) => changeHeader({ instant_receive })}
            displayStoreSelector={displayStoreSelector}
            creditLedgerId={header.credit_ledger_id}
            storeId={header.store_id}
            onCreditLedgerChange={(credit_ledger_id) => changeHeader({ credit_ledger_id })}
            onStoreChange={(store_id) => changeHeader({ store_id })}
            creditLedgerError={errors.credit_ledger_id}
            storeError={storeError}
          />
        ) : null}
      </FullScreenDialog>

      {/* Web's "Unsaved Changes" dialog: a line or cost form still holds values. */}
      <Portal>
        <Dialog visible={showWarning} onDismiss={() => setShowWarning(false)}>
          <View style={styles.warningTitle}>
            <Text variant="titleLarge" style={styles.flex}>
              {t.titles.unsavedChanges}
            </Text>
            <IconButton
              icon="close-circle-outline"
              iconColor={palette.primary}
              accessibilityLabel={dictionary.tooltips.close}
              onPress={() => setShowWarning(false)}
            />
          </View>
          <Dialog.Content>
            <Text>{t.messages.lastItemNotAdded}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={addAndSubmit}>{t.buttons.addAndSubmit}</Button>
            <Button
              textColor={palette.secondary}
              onPress={() => {
                submit(true);
                setShowWarning(false);
                setClearFormKey((key) => key + 1);
              }}
            >
              {t.buttons.submitWithoutAdd}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // FullScreenDialog's content gap, for the tab panes' own children.
  tabPane: { gap: 12 },
  hidden: { display: 'none' },
  alert: { borderWidth: 1, borderRadius: 10, padding: 12 },
  warningTitle: { flexDirection: 'row', alignItems: 'center', paddingLeft: 24, paddingRight: 8 },
});
