import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import {
  Appbar,
  Button,
  Card,
  Checkbox,
  Divider,
  HelperText,
  IconButton,
  Modal,
  Portal,
  SegmentedButtons,
  Text,
  TextInput,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getErrorMessage } from '../../../../api/client';
import { extractLedgers, ledgersApi } from '../../../../api/modules/accounts/ledgers/services';
import { stakeholdersApi } from '../../../../api/modules/masters/stakeholders/services';
import type { Stakeholder } from '../../../../api/modules/masters/types';
import type {
  ApprovedRequisition,
  ApprovedRequisitionDetails,
} from '../../../../api/modules/processApproval/approvedRequisitions/services';
import { requisitionsApi } from '../../../../api/modules/processApproval/requisitions/services';
import {
  purchaseOrdersApi,
  type PurchaseOrder,
} from '../../../../api/modules/procurement/purchaseOrders/services';
import { useAuth } from '../../../../auth/AuthProvider';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import NumberInput from '../../../../components/form/NumberInput';
import { SelectInput, type SelectOption } from '../../../../components/form/SelectField';
import { indentedStoreOptions, storeTreeOptions } from '../../../../components/form/storeTree';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import StakeholderQuickAdd from '../../../masters/stakeholders/StakeholderQuickAdd';
import { useStakeholderOptionsQuery } from '../../../masters/stakeholders/stakeholderQueries';

const t = dictionary.approvedRequisitions.purchases;

// PurchaseOrderPaymentAndReceive's LedgerSelect allowedGroups (matched exactly, like web).
const PAY_FROM_GROUPS = ['Cash and cash equivalents'];
const CASH_PURCHASE = 'cash-purchase';

type OrderLine = {
  // Position in the source list, so edits reach the right line when some are hidden.
  key: number;
  requisition_approval_product_item_id: number;
  product?: { id?: number; name?: string; unit_symbol?: string };
  product_id?: number;
  quantity: number;
  rate: number;
  entered_rate?: number;
  measurement_unit?: { id?: number; symbol?: string };
  unit_symbol?: string;
  vat_percentage?: number;
  unordered_quantity: number;
  vendors?: { id?: number }[];
  fulfillment_type: 'PURCHASE';
};

type CostLine = {
  id?: number;
  requisition_additional_cost_id?: number;
  credit_ledger_name?: string;
  name?: string;
  ledger?: { id?: number; name?: string };
  ledger_id?: number;
  reference?: string;
  currency_name?: string;
  currency?: { id?: number; name?: string; code?: string };
  currency_id?: number;
  exchange_rate?: number;
  amount?: number;
  approved_amount?: number;
  unordered_amount?: number;
  vat_exempted?: boolean;
};

type ErrorKey =
  | 'order_date'
  | 'currency_id'
  | 'cost_centers'
  | 'exchange_rate'
  | 'credit_ledger_id'
  | 'store_id'
  | 'stakeholder_ledger_id';

type Props = {
  approvedRequisition?: ApprovedRequisition;
  // New order: the approval's lines.
  approvedDetails?: ApprovedRequisitionDetails;
  // Editing: GET /purchase_orders/{id}/edit and the approval it belongs to.
  order?: PurchaseOrder | null;
  prevApprovedDetails?: ApprovedRequisitionDetails;
  onDismiss: () => void;
  onNotice: (message: string) => void;
};

const amountText = (value: number) =>
  value.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 });

const getBool = (value: unknown, fallback: boolean) => {
  if (typeof value === 'boolean') return value;
  if (value === undefined || value === null || typeof value === 'object') return fallback;
  if (typeof value === 'string') return value === 'true';
  return !!value;
};

// Port of live-repo approvedPurchase/form/ApprovedPurchaseForm.tsx with its
// ApprovedPurchaseTopInformation, ApprovedPurchaseItemForm, PurchaseOrderSummary and
// PurchaseOrderPaymentAndReceive parts.
export default function ApprovedPurchaseForm({
  approvedRequisition,
  approvedDetails,
  order = null,
  prevApprovedDetails,
  onDismiss,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const organizationId = organization?.id;
  const queryClient = useQueryClient();
  const optionsKey = (name: string) => ['processApproval', organizationId, 'formOptions', name];

  const canInstantPay = checkOrganizationPermission(PERMISSIONS.PURCHASES_INSTANT_PAY);
  const canInstantReceive = checkOrganizationPermission(PERMISSIONS.PURCHASES_INSTANT_RECEIVE);
  const canCreateStakeholder = checkOrganizationPermission(PERMISSIONS.STAKEHOLDERS_CREATE);
  // VAT Exempt only matters where purchase orders are billed before payment.
  const deferGrnBilling = !!organization?.settings?.defer_grn_billing;

  // ---------- fixed values ----------
  // WEB-QUIRK: order_date is held in a never-updated state, so "Date required" keeps the
  // first order date as its minimum even after the order date changes.
  const [initialOrderDate] = useState(() =>
    order?.order_date ? dayjs(order.order_date).toISOString() : dayjs().toISOString()
  );
  const currencyId = approvedDetails?.currency?.id || order?.currency_id || 1;
  const exchangeRate = approvedDetails?.currency?.exchangeRate || order?.exchange_rate || 1;
  const currencyName = approvedDetails?.currency?.name || order?.currency?.name || '';
  const costCenters = approvedRequisition
    ? [approvedRequisition.requisition.cost_center].filter(Boolean)
    : order?.cost_centers || [];
  const isCashPurchase = order?.stakeholder?.name === 'Cash Purchase';

  // ---------- items ----------
  const buildItems = (stakeholderId: number | null): OrderLine[] => {
    let source: OrderLine[] = [];
    if (order?.purchase_order_items) {
      source = order.purchase_order_items.map((orderItem, key) => {
        const prevItem = prevApprovedDetails?.items?.find(
          (prev) => prev.id === orderItem.requisition_approval_product_item_id
        );
        return {
          ...orderItem,
          key,
          requisition_approval_product_item_id: Number(
            orderItem.requisition_approval_product_item_id
          ),
          quantity: Number(orderItem.quantity) || 0,
          // A fully ordered line has nothing pending, so it falls back to its own quantity.
          unordered_quantity: prevItem
            ? orderItem.quantity + Number(prevItem.unordered_quantity ?? 0)
            : orderItem.quantity,
          fulfillment_type: 'PURCHASE',
        };
      });
    } else if (approvedDetails?.items) {
      source = approvedDetails.items
        .filter(
          (item) =>
            item.fulfillment_type === 'PURCHASE' || approvedDetails.process_type === 'PURCHASE'
        )
        .map((item, key) => ({
          ...item,
          key,
          product: item.product,
          quantity: Number(item.unordered_quantity) || 0,
          rate: Number(item.rate) || 0,
          unordered_quantity: Number(item.unordered_quantity) || 0,
          requisition_approval_product_item_id: Number(item.id),
          vendors: item.vendors as OrderLine['vendors'],
          fulfillment_type: 'PURCHASE',
        }));
    }
    // Only new orders carry each line's preferred vendors.
    if (stakeholderId && !order?.purchase_order_items) {
      return source.filter(
        (item) =>
          item.vendors?.some((vendor) => vendor.id === stakeholderId) || item.vendors?.length === 0
      );
    }
    return source;
  };

  // ---------- state ----------
  const [orderDate, setOrderDate] = useState<string | null>(initialOrderDate);
  const [dateRequired, setDateRequired] = useState<string | null>(order?.date_required ?? null);
  const [reference, setReference] = useState(order?.reference || '');
  const [remarks, setRemarks] = useState(order?.remarks ?? '');
  const [termsOfPayment, setTermsOfPayment] = useState(order?.terms_of_payment ?? '');
  const [stakeholderId, setStakeholderId] = useState<number | null>(
    order?.stakeholder?.id ? Number(order.stakeholder.id) : null
  );
  const [stakeholderTax, setStakeholderTax] = useState<{
    tin?: string | null;
    vrn?: string | null;
  } | null>(null);
  const [addedStakeholder, setAddedStakeholder] = useState<Stakeholder | null>(null);
  const [quickAddVisible, setQuickAddVisible] = useState(false);
  const [instantPay, setInstantPay] = useState(
    getBool(order?.instant_pay, canInstantPay) && canInstantPay
  );
  const [instantReceiveChoice, setInstantReceiveChoice] = useState(
    getBool(order?.instant_receive, false) && canInstantReceive
  );
  const [creditLedgerId, setCreditLedgerId] = useState<number | null>(
    order?.instant_pay && canInstantPay && order?.credit_ledger ? order.credit_ledger.id : null
  );
  const [storeId, setStoreId] = useState<number | null>(
    order?.instant_receive && canInstantReceive && order?.store ? order.store.id : null
  );
  const [items, setItems] = useState<OrderLine[]>(() => buildItems(stakeholderId));
  const [activeTab, setActiveTab] = useState<'products' | 'costs'>('products');
  const [errors, setErrors] = useState<Partial<Record<ErrorKey, string>>>({});

  // ---------- additional costs ----------
  const approvedCostsSource = (approvedDetails?.additional_costs ||
    prevApprovedDetails?.additional_costs ||
    []) as CostLine[];
  const [additionalCosts, setAdditionalCosts] = useState<CostLine[]>(() => {
    const orderCosts = (order?.additional_costs ?? []) as CostLine[];
    if (orderCosts.length) {
      return orderCosts.map((cost) => {
        const approvedCost = approvedCostsSource.find(
          (item) =>
            Number(item?.id) === Number(cost?.id) ||
            Number(item?.ledger_id) === Number(cost?.ledger_id)
        );
        return {
          ...cost,
          requisition_additional_cost_id: cost?.requisition_additional_cost_id || cost?.id,
          approved_amount: Number(approvedCost?.amount),
          amount: Number(cost?.amount ?? 0),
          exchange_rate: Number(cost?.exchange_rate ?? 1),
          currency_id: cost?.currency_id || cost?.currency?.id,
          currency_name: cost?.currency_name || cost?.currency?.name,
        };
      });
    }
    return approvedCostsSource.map((cost) => {
      const approvedAmount = Number(
        cost?.approved_amount ?? cost?.unordered_amount ?? cost?.amount ?? 0
      );
      return {
        ...cost,
        requisition_additional_cost_id: cost?.requisition_additional_cost_id || cost?.id,
        approved_amount: approvedAmount,
        amount: approvedAmount,
        exchange_rate: Number(cost?.exchange_rate ?? 1),
        currency_id: cost?.currency_id || cost?.currency?.id,
        currency_name: cost?.currency_name || cost?.currency?.name,
      };
    });
  });
  const [otherCosts, setOtherCosts] = useState<CostLine[]>(() =>
    approvedCostsSource
      .filter(
        (approved) =>
          !additionalCosts.some((cost) => Number(approved.ledger_id) === Number(cost.ledger_id))
      )
      .map((item) => ({ ...item, approved_amount: item.amount }))
  );
  const [removedCosts, setRemovedCosts] = useState<CostLine[]>([]);

  // ---------- options ----------
  const stakeholdersQuery = useStakeholderOptionsQuery('all');
  const productsQuery = useQuery({
    queryKey: optionsKey('products'),
    queryFn: requisitionsApi.productOptions,
  });
  const ledgerGroupsQuery = useQuery({
    queryKey: optionsKey('ledgerOptions'),
    queryFn: () => ledgersApi.options(),
  });
  const stakeholderLedgersQuery = useQuery({
    queryKey: ['processApproval', organizationId, 'stakeholderLedgers', stakeholderId],
    queryFn: () => stakeholdersApi.ledgers({ stakeholder_id: stakeholderId!, type: 'all' }),
    enabled: !!stakeholderId,
  });
  // The supplier's first ledger is the payable account the instant payment debits.
  const stakeholderLedgerId = stakeholderId
    ? (stakeholderLedgersQuery.data?.[0]?.id ?? null)
    : null;

  // PurchaseOrderPaymentAndReceive: the store picker appears once an Inventory product is ordered.
  const displayStoreSelector = items.some(
    (item) =>
      productsQuery.data?.find((product) => product.id === item.product?.id)?.type === 'Inventory'
  );
  const storesQuery = useQuery({
    queryKey: optionsKey('stores'),
    queryFn: requisitionsApi.storeOptions,
    enabled: displayStoreSelector,
  });

  // A cash purchase must say how it was paid, so instant pay stays on.
  const effectiveInstantPay = canInstantPay && (instantPay || isCashPurchase);
  // Without a supplier, instant receive follows whether there is anything to store.
  const effectiveInstantReceive =
    canInstantReceive && (stakeholderId ? instantReceiveChoice : displayStoreSelector);

  const stakeholderOptions = useMemo(() => {
    const list = (stakeholdersQuery.data ?? []).filter(
      (stakeholder) => stakeholder.id !== addedStakeholder?.id
    );
    if (addedStakeholder?.id) list.push(addedStakeholder);
    const options: SelectOption[] = list.map((stakeholder) => ({
      value: String(stakeholder.id),
      label: `${stakeholder.name}${stakeholder.phone ? ` (${stakeholder.phone})` : ''}`,
    }));
    if (order?.stakeholder?.id && !options.some((o) => o.value === String(order.stakeholder?.id))) {
      options.unshift({
        value: String(order.stakeholder.id),
        label: order.stakeholder.name ?? `#${order.stakeholder.id}`,
      });
    }
    return canInstantPay
      ? [{ value: CASH_PURCHASE, label: t.top.cashPurchase }, ...options]
      : options;
  }, [stakeholdersQuery.data, addedStakeholder, order, canInstantPay]);
  const stakeholderValue = stakeholderId
    ? String(stakeholderId)
    : canInstantPay
      ? CASH_PURCHASE
      : '';

  const payFromOptions = useMemo(() => {
    const options = extractLedgers(ledgerGroupsQuery.data, { allowedGroups: PAY_FROM_GROUPS }).map(
      (ledger) => ({ value: String(ledger.id), label: ledger.name })
    );
    if (order?.credit_ledger && !options.some((o) => o.value === String(order.credit_ledger?.id))) {
      options.unshift({
        value: String(order.credit_ledger.id),
        label: order.credit_ledger.name ?? `#${order.credit_ledger.id}`,
      });
    }
    return options;
  }, [ledgerGroupsQuery.data, order]);
  const storeOptions = useMemo(() => {
    // StoreSelector allowSubStores: every store followed by its sub-stores.
    const options = indentedStoreOptions(storeTreeOptions(storesQuery.data ?? []), '— ');
    if (order?.store && !options.some((o) => o.value === String(order.store?.id))) {
      options.unshift({ value: String(order.store.id), label: order.store.name ?? '' });
    }
    return options;
  }, [storesQuery.data, order]);

  const minDate = checkOrganizationPermission(PERMISSIONS.PURCHASES_BACKDATE)
    ? (organization?.recording_start_date ?? undefined)
    : dayjs().startOf('day').toISOString();
  const maxDate = checkOrganizationPermission(PERMISSIONS.PURCHASES_POSTDATE)
    ? dayjs().add(10, 'year').endOf('year').toISOString()
    : dayjs().endOf('day').toISOString();

  // ---------- supplier ----------
  const changeStakeholder = (option: SelectOption) => {
    const stakeholder = (stakeholdersQuery.data ?? []).find(
      (item) => String(item.id) === option.value
    );
    const id = option.value === CASH_PURCHASE ? null : Number(option.value) || null;
    setStakeholderId(id);
    setStakeholderTax({ tin: stakeholder?.tin ?? null, vrn: stakeholder?.vrn ?? null });
    setInstantPay(!id && canInstantPay);
    setInstantReceiveChoice(!id && canInstantReceive);
    // Changing the supplier reloads the lines from the approval (only its vendors' lines).
    setItems(buildItems(id));
    setErrors({});
  };
  const onStakeholderAdded = (stakeholder: Stakeholder) => {
    setAddedStakeholder(stakeholder);
    setStakeholderId(Number(stakeholder.id));
    setStakeholderTax({ tin: stakeholder.tin ?? null, vrn: stakeholder.vrn ?? null });
    setItems(buildItems(Number(stakeholder.id)));
    setQuickAddVisible(false);
  };

  // ---------- items ----------
  const visibleItems = approvedDetails
    ? items.filter((item) => item.unordered_quantity > 0 && item.fulfillment_type === 'PURCHASE')
    : items;
  const changeItem = (key: number, patch: Partial<OrderLine>) =>
    setItems((current) => current.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  const removeItem = (key: number) =>
    setItems((current) => current.filter((item) => item.key !== key));
  const approvedRate = (item: OrderLine) => {
    const match = prevApprovedDetails?.items?.find(
      (prev) => prev.id === item.requisition_approval_product_item_id
    );
    return match ? Number(match.rate ?? 0) : item.rate;
  };

  // WEB-QUIRK: the summary totals use the approved rate, not a lower price typed in.
  const orderedItems = items.filter((item) => item.unordered_quantity > 0);
  const totalAmount = orderedItems.reduce((sum, item) => sum + item.rate * item.quantity, 0);
  const vatableAmount = orderedItems.reduce(
    (sum, item) => sum + item.quantity * item.rate * ((item.vat_percentage ?? 0) * 0.01),
    0
  );

  // ---------- additional cost actions ----------
  const changeCostAmount = (index: number, amount: number) =>
    setAdditionalCosts((current) =>
      current.map((cost, i) => (i === index ? { ...cost, amount } : cost))
    );
  const toggleVatExempt = (index: number) =>
    setAdditionalCosts((current) =>
      current.map((cost, i) => (i === index ? { ...cost, vat_exempted: !cost.vat_exempted } : cost))
    );
  const removeCost = (index: number) => {
    const removed = additionalCosts[index];
    setAdditionalCosts((current) => current.filter((_, i) => i !== index));
    setRemovedCosts((current) => [...current, removed]);
  };
  const addOtherCost = (index: number) => {
    const cost = otherCosts[index];
    setAdditionalCosts((current) => [...current, cost]);
    setOtherCosts((current) => current.filter((_, i) => i !== index));
  };
  const restoreCost = (index: number) => {
    const cost = removedCosts[index];
    setAdditionalCosts((current) => [...current, cost]);
    setRemovedCosts((current) => current.filter((_, i) => i !== index));
  };
  const costExceeds = (cost: CostLine) =>
    Number(cost.amount ?? 0) > Number(cost.approved_amount ?? 0);

  // ---------- mutation ----------
  const mutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      order
        ? purchaseOrdersApi.update({ ...payload, id: order.id })
        : purchaseOrdersApi.add(payload),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({
        queryKey: ['processApproval', organizationId, 'approvedRequisitions'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['processApproval', organizationId, 'approvedPurchaseOrders'],
      });
      if (data?.message) onNotice(data.message);
      onDismiss();
    },
    onError: (error) => onNotice(getErrorMessage(error)),
  });

  const validate = () => {
    const next: Partial<Record<ErrorKey, string>> = {};
    if (!orderDate) next.order_date = t.validation.orderDate;
    if (!(currencyId > 0)) next.currency_id = t.validation.currency;
    if (costCenters.length < 1) next.cost_centers = t.validation.costCenterMin;
    if (!(exchangeRate > 0)) next.exchange_rate = t.validation.exchangeRate;
    if (effectiveInstantPay && !(Number(creditLedgerId) > 0)) {
      next.credit_ledger_id = t.validation.creditAccount;
    }
    if (effectiveInstantReceive && displayStoreSelector && !(Number(storeId) > 0)) {
      next.store_id = t.validation.receivingStore;
    }
    if (
      effectiveInstantPay &&
      !!stakeholderId &&
      !effectiveInstantReceive &&
      !(Number(stakeholderLedgerId) > 0)
    ) {
      next.stakeholder_ledger_id = t.validation.supplierNoAccount;
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = () => {
    if (!validate()) return;
    if (additionalCosts.some(costExceeds)) {
      onNotice(t.ensureWithinCost);
      setActiveTab('costs');
      return;
    }
    mutation.mutate({
      id: order?.id || null,
      requisition_approval_id: approvedDetails?.id,
      order_date: orderDate,
      currency_id: currencyId,
      exchange_rate: exchangeRate,
      vat_registered: !!organization?.settings?.vat_registered,
      reference,
      stakeholder_id: stakeholderId,
      store_id: storeId,
      date_required: dateRequired ?? undefined,
      remarks,
      terms_of_payment: termsOfPayment,
      instant_pay: effectiveInstantPay,
      instant_receive: effectiveInstantReceive,
      credit_ledger_id: creditLedgerId,
      cost_centers: costCenters,
      stakeholder_ledger_id: stakeholderLedgerId,
      ...(stakeholderTax ? stakeholderTax : {}),
      ...(stakeholderTax && !stakeholderId ? { instant_invoice: false } : {}),
      items: orderedItems.map((item) => ({
        requisition_approval_product_item_id: Number(item.requisition_approval_product_item_id),
        product_id: item.product?.id ?? item.product_id,
        quantity: item.quantity,
        measurement_unit_id: item.measurement_unit?.id,
        rate: item.entered_rate ?? item.rate,
        vat_percentage: item.vat_percentage,
      })),
      additional_costs: additionalCosts.map((cost) => ({
        requisition_additional_cost_id: cost.requisition_additional_cost_id || cost.id,
        credit_ledger_name: cost.credit_ledger_name || cost.name,
        ledger_id: cost.ledger_id || null,
        currency_id: cost.currency_id || cost.currency?.id,
        exchange_rate: Number(cost.exchange_rate || 1),
        reference: cost.reference,
        amount: Number(cost.amount || 0),
        vat_exempted: Boolean(cost.vat_exempted),
      })),
    });
  };

  const fieldError = (key: ErrorKey) =>
    errors[key] ? (
      <HelperText type="error" visible>
        {errors[key]}
      </HelperText>
    ) : null;

  const costName = (cost: CostLine) =>
    `${cost.credit_ledger_name || cost.ledger?.name || cost.name}`;
  const approvedPriceText = (value: number) => `${t.approvedPrice}: ${amountText(value)}`;

  // ---------- render ----------
  return (
    <Portal>
      <Modal
        visible
        onDismiss={onDismiss}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={order ? t.titleEdit : t.titleNew} />
            <Appbar.Action icon="close" accessibilityLabel={t.cancel} onPress={onDismiss} />
          </Appbar.Header>

          <KeyboardAwareScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            bottomOffset={24}
          >
            {/* ApprovedPurchaseTopInformation */}
            <DateTimeInput
              label={t.top.orderDate}
              value={orderDate}
              minDate={minDate}
              maxDate={maxDate}
              error={errors.order_date}
              onChange={setOrderDate}
            />

            {quickAddVisible ? (
              <StakeholderQuickAdd
                createPayable
                onCancel={() => setQuickAddVisible(false)}
                onAdded={onStakeholderAdded}
                onNotice={onNotice}
              />
            ) : (
              <View style={styles.supplierRow}>
                <View style={styles.flex}>
                  <SelectInput
                    label={t.top.supplier}
                    options={stakeholderOptions}
                    value={stakeholderValue}
                    // Web blocks the submit with no visible message; mobile shows it here.
                    error={errors.stakeholder_ledger_id}
                    onChange={changeStakeholder}
                  />
                </View>
                {canCreateStakeholder ? (
                  <IconButton
                    icon="plus"
                    mode="outlined"
                    accessibilityLabel={t.top.addSupplier}
                    onPress={() => setQuickAddVisible(true)}
                  />
                ) : null}
              </View>
            )}

            <TextInput
              mode="outlined"
              label={t.reference}
              value={reference}
              onChangeText={setReference}
            />
            <DateTimeInput
              label={t.top.dateRequired}
              value={dateRequired}
              minDate={initialOrderDate}
              onChange={setDateRequired}
            />
            <TextInput mode="outlined" label={t.currency} value={currencyName} disabled />
            {fieldError('currency_id')}
            {currencyId > 1 ? (
              <>
                <TextInput
                  mode="outlined"
                  label={t.exchangeRate}
                  value={exchangeRate.toLocaleString('en-US')}
                  disabled
                />
                {fieldError('exchange_rate')}
              </>
            ) : null}
            <TextInput
              mode="outlined"
              label={t.costCenters}
              value={costCenters.map((center) => center?.name).join(', ')}
              disabled
            />
            {fieldError('cost_centers')}

            {/* PurchaseOrderSummary (isApprovedPurchase: no recent-price switch) */}
            <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
              <Card.Content style={styles.summary}>
                <Text variant="titleMedium" style={styles.center}>
                  {t.summary.title}
                </Text>
                <Divider />
                <SummaryRow label={t.summary.itemsTotal} value={amountText(totalAmount)} />
                <SummaryRow label={t.summary.vat} value={amountText(vatableAmount)} />
                <SummaryRow
                  label={t.summary.grandTotal}
                  value={amountText(totalAmount + vatableAmount)}
                />
              </Card.Content>
            </Card>

            {/* PurchaseOrderPaymentAndReceive */}
            <TextInput
              mode="outlined"
              label={t.payment.paymentTerms}
              multiline
              numberOfLines={3}
              value={termsOfPayment}
              onChangeText={setTermsOfPayment}
            />
            <TextInput
              mode="outlined"
              label={t.payment.remarks}
              multiline
              numberOfLines={3}
              value={remarks}
              onChangeText={setRemarks}
            />
            {canInstantPay ? (
              <Checkbox.Item
                label={t.payment.instantPayment}
                status={effectiveInstantPay ? 'checked' : 'unchecked'}
                disabled={!stakeholderId}
                position="leading"
                style={styles.checkbox}
                onPress={() => setInstantPay((value) => !value)}
              />
            ) : null}
            {effectiveInstantPay ? (
              <SelectInput
                label={t.payment.payFrom}
                options={payFromOptions}
                value={creditLedgerId ? String(creditLedgerId) : ''}
                error={errors.credit_ledger_id}
                onChange={(option) => setCreditLedgerId(Number(option.value) || null)}
              />
            ) : null}
            {displayStoreSelector && canInstantReceive ? (
              <>
                <Checkbox.Item
                  label={t.payment.instantReceive}
                  status={effectiveInstantReceive ? 'checked' : 'unchecked'}
                  disabled={!stakeholderId}
                  position="leading"
                  style={styles.checkbox}
                  onPress={() => setInstantReceiveChoice((value) => !value)}
                />
                {effectiveInstantReceive ? (
                  <SelectInput
                    label={t.payment.store}
                    options={storeOptions}
                    value={storeId ? String(storeId) : ''}
                    error={errors.store_id}
                    onChange={(option) => setStoreId(Number(option.value) || null)}
                  />
                ) : null}
              </>
            ) : null}

            <SegmentedButtons
              value={activeTab}
              onValueChange={(value) => setActiveTab(value as 'products' | 'costs')}
              buttons={[
                { value: 'products', label: t.tabProducts },
                { value: 'costs', label: t.tabAdditionalCosts },
              ]}
            />

            {activeTab === 'products'
              ? visibleItems.map((item, index) => {
                  const vatFactor = (item.vat_percentage || 0) * 0.01;
                  const unitSymbol =
                    item.unit_symbol ||
                    item.measurement_unit?.symbol ||
                    item.product?.unit_symbol ||
                    '';
                  const rate = approvedRate(item);
                  const hasEnteredRate = typeof item.entered_rate === 'number';
                  const displayRate = hasEnteredRate ? (item.entered_rate as number) : rate;
                  const rateExceeded = hasEnteredRate && (item.entered_rate as number) > rate;
                  return (
                    <Card key={item.key} mode="outlined" style={{ backgroundColor: palette.paper }}>
                      <Card.Content style={styles.item}>
                        <View style={styles.itemHeader}>
                          <Text
                            style={[styles.flex, styles.bold]}
                            accessibilityHint={t.item.product}
                          >
                            {`${index + 1}. ${item.product?.name ?? ''}`}
                          </Text>
                          {visibleItems.length > 1 ? (
                            <IconButton
                              icon="close-box"
                              iconColor={palette.error}
                              size={20}
                              accessibilityLabel={t.item.removeItem}
                              onPress={() => removeItem(item.key)}
                            />
                          ) : null}
                        </View>
                        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                          {`${t.item.unorderedQuantity}: ${item.unordered_quantity.toLocaleString()} ${unitSymbol}`}
                        </Text>
                        <NumberInput
                          label={t.item.quantity}
                          value={item.quantity}
                          suffix={unitSymbol}
                          error={
                            item.quantity > item.unordered_quantity ? t.item.quantityExceeds : ''
                          }
                          onChange={(quantity) => changeItem(item.key, { quantity: quantity ?? 0 })}
                        />
                        <NumberInput
                          label={t.item.price}
                          value={displayRate}
                          error={
                            rateExceeded
                              ? t.item.priceExceeds.replace('{price}', rate.toLocaleString())
                              : ''
                          }
                          onChange={(value) => changeItem(item.key, { entered_rate: value ?? 0 })}
                        />
                        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                          {approvedPriceText(rate)}
                        </Text>
                        <View style={styles.itemFooter}>
                          <Checkbox.Item
                            label={t.item.vat}
                            status={item.vat_percentage ? 'checked' : 'unchecked'}
                            disabled
                            position="leading"
                            style={styles.checkbox}
                          />
                          {vatFactor ? (
                            <Text accessibilityHint={t.item.vat}>
                              {(displayRate * vatFactor).toLocaleString()}
                            </Text>
                          ) : null}
                          <Text style={styles.bold} accessibilityHint={t.amount}>
                            {(item.quantity * displayRate * (1 + vatFactor)).toLocaleString()}
                          </Text>
                        </View>
                      </Card.Content>
                    </Card>
                  );
                })
              : null}

            {activeTab === 'costs' ? (
              <>
                {additionalCosts.length === 0 ? (
                  <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
                    <Card.Content>
                      <Text style={{ color: palette.info }}>{t.noAdditionalCosts}</Text>
                    </Card.Content>
                  </Card>
                ) : (
                  additionalCosts.map((cost, index) => (
                    <Card
                      key={cost.id || cost.requisition_additional_cost_id || index}
                      mode="outlined"
                      style={{ backgroundColor: palette.paper }}
                    >
                      <Card.Content style={styles.item}>
                        <View style={styles.itemHeader}>
                          <Text style={[styles.flex, styles.bold]}>
                            {`${index + 1}. ${costName(cost)}`}
                          </Text>
                          <IconButton
                            icon="close-box"
                            iconColor={palette.error}
                            size={20}
                            accessibilityLabel={t.removeAdditionalCost}
                            onPress={() => removeCost(index)}
                          />
                        </View>
                        <NumberInput
                          label={t.amount}
                          value={Number(cost.amount || 0)}
                          error={
                            costExceeds(cost)
                              ? t.valueExceedsCost.replace(
                                  '{amount}',
                                  Number(cost.approved_amount ?? 0).toLocaleString('en-US')
                                )
                              : ''
                          }
                          onChange={(value) => changeCostAmount(index, value || 0)}
                        />
                        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                          {approvedPriceText(Number(cost.approved_amount ?? 0))}
                        </Text>
                        {deferGrnBilling ? (
                          <>
                            <Checkbox.Item
                              label={t.vatExempt}
                              status={cost.vat_exempted ? 'checked' : 'unchecked'}
                              position="leading"
                              style={styles.checkbox}
                              onPress={() => toggleVatExempt(index)}
                            />
                            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                              {t.vatExemptHint}
                            </Text>
                          </>
                        ) : null}
                      </Card.Content>
                    </Card>
                  ))
                )}

                {otherCosts.length > 0 ? (
                  <CostSection
                    title={t.otherAdditionalCosts}
                    costs={otherCosts}
                    icon="plus"
                    actionLabel={t.addAdditionalCost}
                    name={costName}
                    approvedText={approvedPriceText}
                    exceeds={costExceeds}
                    onAction={addOtherCost}
                  />
                ) : null}
                {removedCosts.length > 0 ? (
                  <CostSection
                    title={t.removedAdditionalCosts}
                    costs={removedCosts}
                    icon="backup-restore"
                    actionLabel={t.restoreAdditionalCost}
                    name={costName}
                    approvedText={approvedPriceText}
                    exceeds={costExceeds}
                    onAction={restoreCost}
                  />
                ) : null}
              </>
            ) : null}
          </KeyboardAwareScrollView>

          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button onPress={onDismiss} disabled={mutation.isPending}>
              {t.cancel}
            </Button>
            {activeTab === 'products' ? (
              <Button mode="outlined" onPress={() => setActiveTab('costs')}>
                {t.next}
              </Button>
            ) : (
              <Button mode="outlined" onPress={() => setActiveTab('products')}>
                {t.prev}
              </Button>
            )}
            {items.length > 0 && activeTab === 'costs' ? (
              <Button
                mode="contained"
                onPress={submit}
                loading={mutation.isPending}
                disabled={mutation.isPending}
              >
                {t.submit}
              </Button>
            ) : null}
          </View>
        </SafeAreaView>
      </Modal>
    </Portal>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryRow}>
      <Text variant="bodySmall">{label}</Text>
      <Text style={styles.bold}>{value}</Text>
    </View>
  );
}

// "Other" and "Removed" additional costs: read-only amounts with an add/restore button.
function CostSection({
  title,
  costs,
  icon,
  actionLabel,
  name,
  approvedText,
  exceeds,
  onAction,
}: {
  title: string;
  costs: CostLine[];
  icon: string;
  actionLabel: string;
  name: (cost: CostLine) => string;
  approvedText: (value: number) => string;
  exceeds: (cost: CostLine) => boolean;
  onAction: (index: number) => void;
}) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.costSection}>
      <Divider style={styles.thickDivider} />
      <Text>{title}</Text>
      {costs.map((cost, index) => (
        <Card
          key={cost.id || cost.requisition_additional_cost_id || index}
          mode="outlined"
          style={{ backgroundColor: palette.paper }}
        >
          <Card.Content style={styles.item}>
            <View style={styles.itemHeader}>
              <Text style={styles.flex}>{`${index + 1}. ${name(cost)}`}</Text>
              <IconButton
                icon={icon}
                iconColor={palette.primary}
                size={20}
                accessibilityLabel={actionLabel}
                onPress={() => onAction(index)}
              />
            </View>
            <TextInput
              mode="outlined"
              label={t.amount}
              value={Number(cost.amount || 0).toLocaleString('en-US')}
              error={exceeds(cost)}
              disabled
            />
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {approvedText(Number(cost.approved_amount ?? 0))}
            </Text>
          </Card.Content>
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  center: { textAlign: 'center' },
  supplierRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  summary: { gap: 6 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  checkbox: { paddingHorizontal: 0, paddingVertical: 0 },
  item: { gap: 8 },
  itemHeader: { flexDirection: 'row', alignItems: 'center' },
  itemFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  bold: { fontFamily: fonts.semiBold },
  costSection: { gap: 10, marginTop: 16 },
  thickDivider: { height: 2 },
  footer: {
    borderTopWidth: 1,
    padding: 12,
    gap: 8,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
});
