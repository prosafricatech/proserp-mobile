import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Checkbox, Divider, Text, TextInput } from 'react-native-paper';
import * as yup from 'yup';
import { getFieldErrors } from '../../../../../api/client';
import { extractLedgers, ledgersApi } from '../../../../../api/modules/accounts/ledgers/services';
import { stakeholdersApi } from '../../../../../api/modules/masters/stakeholders/services';
import { purchaseOrdersApi } from '../../../../../api/modules/procurement/purchaseOrders/services';
import type { RFQ } from '../../../../../api/modules/procurement/rfqs/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import type { CostCenterOption } from '../../../../../components/form/CostCenterMultiSelect';
import { SelectInput } from '../../../../../components/form/SelectField';
import { indentedStoreOptions, storeTreeOptions } from '../../../../../components/form/storeTree';
import { PERMISSIONS } from '../../../../../constants/permissions';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { useCurrenciesQuery } from '../../../../masters/currencies/currencyQueries';
import { useProductOptions, useStoreOptions } from '../../../shared/useProcurementOptions';
import { AlertBox, currencyLabel, errorMessage, RfqModal, useRfqKeys } from '../../rfqShared';
import RFQPurchaseOrderItemForm, { type PurchaseOrderLine } from './RFQPurchaseOrderItemForm';
import RFQPurchaseOrderTopInformation, {
  type PurchaseOrderErrorKey,
} from './RFQPurchaseOrderTopInformation';

const t = dictionary.procurement.forms.rfqs;
const v = t.purchaseOrder.validation;
const payment = dictionary.procurement.forms.purchases.orderPayment.labels;
const summary = dictionary.procurement.forms.purchases.orderForm.summary;
const extra = dictionary.procurementExtra.rfqs;

// PurchaseOrderPaymentAndReceive's LedgerSelect allowedGroups.
const PAY_FROM_GROUPS = ['Cash and cash equivalents'];

const ERROR_KEYS: PurchaseOrderErrorKey[] = [
  'order_date',
  'currency_id',
  'cost_centers',
  'exchange_rate',
  'credit_ledger_id',
  'store_id',
  'stakeholder_ledger_id',
];

// The order RFQDetail builds for one supplier's awarded quotes.
export type PurchaseOrderSeed = {
  stakeholder_id?: number;
  stakeholder?: { id: number; name: string };
  items: PurchaseOrderLine[];
  rfq_id: number;
  order_date: string;
  currency_id: number;
  exchange_rate: number;
};

// Web validationSchema of RFQPurchaseOrderForm.
const schema = yup.object({
  order_date: yup.string().required(v.orderDate),
  currency_id: yup.number().positive(v.currency).required(v.currency).typeError(v.currency),
  cost_centers: yup
    .array()
    .min(1, v.costCenterMin)
    .required(v.costCenter)
    .typeError(v.costCenterMin),
  exchange_rate: yup
    .number()
    .positive(v.exchangeRate)
    .required(v.exchangeRate)
    .typeError(v.exchangeRate),
  stakeholder_id: yup.number().positive().nullable(),
  instant_pay: yup.boolean(),
  instant_receive: yup.boolean(),
  credit_ledger_id: yup
    .number()
    .nullable()
    .when('instant_pay', {
      is: true,
      then: (rule) => rule.positive(v.creditAccount).required(v.creditAccount),
    }),
  // WEB-QUIRK: web conditions the store on a `displayStoreSelector` form value that is never
  // set, so the receiving store is never required here.
  store_id: yup
    .number()
    .nullable()
    .when(['instant_receive', 'displayStoreSelector'], {
      is: (instantReceive: boolean, displayStoreSelector: boolean) =>
        instantReceive && displayStoreSelector,
      then: (rule) => rule.positive(v.receivingStore).required(v.receivingStore),
    }),
  stakeholder_ledger_id: yup
    .number()
    .nullable()
    .when(['instant_pay', 'stakeholder_id', 'instant_receive'], {
      is: (instantPay: boolean, stakeholderId: number | null, instantReceive: boolean) =>
        instantPay && !!stakeholderId && !instantReceive,
      then: (rule) => rule.positive(v.supplierNoAccount).required(v.supplierNoAccount),
    }),
});

const amountText = (value: number) =>
  value.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 });

type Props = {
  order: PurchaseOrderSeed;
  rfqDetails?: RFQ;
  rfqId: number;
  // Web prop for awarding several suppliers in a row; RFQDetail never passes it.
  totalOrders?: number;
  onDismiss: () => void;
  // Success message for the RFQ page's snackbar (the form closes on success).
  onSaved: (message: string) => void;
};

// Port of live-repo procurement/rfqs/detail/purchases/RFQPurchaseOrderForm.tsx with the
// shared PurchaseOrderSummary (isApprovedPurchase) and PurchaseOrderPaymentAndReceive parts.
// Submitting always creates a new order: POST /purchase_orders.
export default function RFQPurchaseOrderForm({
  order,
  rfqDetails,
  rfqId,
  totalOrders = 1,
  onDismiss,
  onSaved,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const keys = useRfqKeys();
  const queryClient = useQueryClient();
  const canInstantPay = checkOrganizationPermission(PERMISSIONS.PURCHASES_INSTANT_PAY);
  const canInstantReceive = checkOrganizationPermission(PERMISSIONS.PURCHASES_INSTANT_RECEIVE);

  // ---- Fixed values: the supplier and currency of the awarded quotes ----
  const response = rfqDetails?.responses?.find(
    (candidate) => Number(candidate.stakeholder?.id) === Number(order.stakeholder_id)
  );
  const currencyId = order.currency_id || response?.currency?.id || 1;
  const exchangeRate =
    order.exchange_rate || response?.currency?.exchangeRate || response?.exchange_rate || 1;
  const stakeholderId = order.stakeholder_id || order.stakeholder?.id || null;
  const supplierName =
    order.stakeholder?.name ||
    rfqDetails?.stakeholders?.find((stakeholder) => stakeholder.id === order.stakeholder_id)
      ?.name ||
    '';
  const isCashPurchase = order.stakeholder?.name === 'Cash Purchase';

  // ---- Form state ----
  const [initialOrderDate] = useState(() =>
    order.order_date ? dayjs(order.order_date).toISOString() : dayjs().toISOString()
  );
  const [orderDate, setOrderDate] = useState<string | null>(initialOrderDate);
  const [reference, setReference] = useState('');
  const [dateRequired, setDateRequired] = useState<string | null>(null);
  const [costCenters, setCostCenters] = useState<CostCenterOption[]>([]);
  const [termsOfPayment, setTermsOfPayment] = useState('');
  const [remarks, setRemarks] = useState('');
  // WEB-QUIRK: getBool(order.instant_pay, canInstantPay) — instant payment starts ticked for
  // users who may pay instantly.
  const [instantPay, setInstantPay] = useState(canInstantPay);
  const [instantReceive, setInstantReceive] = useState(false);
  const [creditLedgerId, setCreditLedgerId] = useState<number | null>(null);
  const [storeId, setStoreId] = useState<number | null>(null);
  const [items, setItems] = useState<PurchaseOrderLine[]>(order.items);
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<Partial<Record<PurchaseOrderErrorKey, string>>>(
    {}
  );
  const [notice, setNotice] = useState('');

  // A Cash Purchase order always records how it was paid; without the permission it is off.
  const effectiveInstantPay = canInstantPay && (instantPay || isCashPurchase);
  const effectiveInstantReceive = canInstantReceive && instantReceive;

  // ---- Options ----
  const productsQuery = useProductOptions();
  const currenciesQuery = useCurrenciesQuery();
  const ledgerGroupsQuery = useQuery({
    queryKey: keys.options('ledgers'),
    queryFn: () => ledgersApi.options(),
  });
  // The supplier's first ledger is the payable account an instant payment settles.
  const stakeholderLedgersQuery = useQuery({
    queryKey: keys.stakeholderLedgers(Number(stakeholderId)),
    queryFn: () => stakeholdersApi.ledgers({ stakeholder_id: stakeholderId!, type: 'all' }),
    enabled: !!stakeholderId,
  });
  const stakeholderLedgerId = stakeholderId
    ? (stakeholderLedgersQuery.data?.[0]?.id ?? null)
    : null;

  // The store picker appears once an Inventory product is on the order.
  const displayStoreSelector = items.some(
    (item) =>
      productsQuery.data?.find((product) => product.id === item.product?.id)?.type === 'Inventory'
  );
  const storesQuery = useStoreOptions(displayStoreSelector);

  const currencyText = currencyLabel(
    (currenciesQuery.data ?? []).find((currency) => String(currency.id) === String(currencyId))
  );
  const payFromOptions = useMemo(
    () =>
      extractLedgers(ledgerGroupsQuery.data, { allowedGroups: PAY_FROM_GROUPS }).map((ledger) => ({
        value: String(ledger.id),
        label: ledger.name,
      })),
    [ledgerGroupsQuery.data]
  );
  const storeOptions = useMemo(
    () => indentedStoreOptions(storeTreeOptions(storesQuery.data ?? [], { dedupe: false }), '  '),
    [storesQuery.data]
  );

  // ---- Totals (PurchaseOrderSummary) ----
  const totalAmount = items.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.rate) || 0),
    0
  );
  const vatableAmount = items.reduce(
    (sum, item) =>
      sum +
      (Number(item.quantity) || 0) *
        (Number(item.rate) || 0) *
        ((Number(item.vat_percentage) || 0) * 0.01),
    0
  );

  // ---- Validation (re-checked on every change after the first submit, like react-hook-form) ----
  const validate = (): Partial<Record<PurchaseOrderErrorKey, string>> => {
    try {
      schema.validateSync(
        {
          order_date: orderDate ?? '',
          currency_id: currencyId,
          cost_centers: costCenters,
          exchange_rate: exchangeRate,
          stakeholder_id: stakeholderId,
          instant_pay: effectiveInstantPay,
          instant_receive: effectiveInstantReceive,
          credit_ledger_id: creditLedgerId,
          store_id: storeId,
          stakeholder_ledger_id: stakeholderLedgerId,
        },
        { abortEarly: false }
      );
      return {};
    } catch (error) {
      if (!(error instanceof yup.ValidationError)) return {};
      const next: Partial<Record<PurchaseOrderErrorKey, string>> = {};
      error.inner.forEach((issue) => {
        const path = issue.path as PurchaseOrderErrorKey | undefined;
        if (path && !next[path]) next[path] = issue.message;
      });
      return next;
    }
  };
  const errors = { ...serverErrors, ...(submitted ? validate() : {}) };

  // ---- Save ----
  const mutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => purchaseOrdersApi.add(payload),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: keys.detail(rfqId) });
      void queryClient.invalidateQueries({ queryKey: keys.comparison(rfqId) });
      void queryClient.invalidateQueries({
        queryKey: ['procurement', organization?.id, 'purchaseOrders'],
      });
      onSaved(data?.message ?? '');
      onDismiss();
    },
    onError: (error) => {
      const fieldErrors = getFieldErrors(error);
      const next: Partial<Record<PurchaseOrderErrorKey, string>> = {};
      ERROR_KEYS.forEach((key) => {
        if (fieldErrors[key]) next[key] = fieldErrors[key];
      });
      setServerErrors(next);
      setNotice(errorMessage(error, t.purchaseOrder.messages.createFailed));
    },
  });

  const submit = () => {
    setSubmitted(true);
    setServerErrors({});
    if (Object.keys(validate()).length > 0) return;
    if (items.length === 0) {
      setNotice(t.purchaseOrder.messages.atLeastOneItem);
      return;
    }
    mutation.mutate({
      id: null,
      rfq_id: rfqId || order.rfq_id,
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
      items: items.map((item) => ({
        rfq_response_item_id: item.rfq_response_item_id,
        product_id: item.product_id,
        measurement_unit_id: item.measurement_unit_id,
        quantity: Number(item.quantity),
        rate: Number(item.rate),
        vat_percentage: Number(item.vat_percentage || 0),
      })),
    });
  };

  return (
    <RfqModal
      title={t.purchaseOrder.title}
      closeLabel={t.common.cancel}
      onDismiss={onDismiss}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      footer={
        <>
          <Button onPress={onDismiss} disabled={mutation.isPending}>
            {t.common.cancel}
          </Button>
          {items.length > 0 ? (
            <Button
              mode="contained"
              onPress={submit}
              loading={mutation.isPending}
              disabled={mutation.isPending}
            >
              {totalOrders > 1 ? t.purchaseOrder.createAndNext : t.common.submit}
            </Button>
          ) : null}
        </>
      }
    >
      {totalOrders > 1 ? (
        <Text variant="bodySmall" style={[styles.center, { color: palette.textSecondary }]}>
          {t.purchaseOrder.multipleOrders}
        </Text>
      ) : null}

      <RFQPurchaseOrderTopInformation
        orderDate={orderDate}
        onOrderDateChange={setOrderDate}
        initialOrderDate={initialOrderDate}
        supplierName={supplierName}
        reference={reference}
        onReferenceChange={setReference}
        dateRequired={dateRequired}
        onDateRequiredChange={setDateRequired}
        currencyText={currencyText}
        currencyId={currencyId}
        exchangeRate={exchangeRate}
        costCenters={costCenters}
        onCostCentersChange={setCostCenters}
        errors={errors}
      />

      {/* PurchaseOrderSummary (isApprovedPurchase: no "suggest recent price" switch). */}
      <View style={[styles.summary, { borderColor: palette.divider }]}>
        <Text style={[styles.summaryTitle, { color: palette.textPrimary }]}>{summary.title}</Text>
        <Divider />
        {[
          [summary.itemsTotal, totalAmount],
          [summary.vat, vatableAmount],
          [summary.grandTotal, totalAmount + vatableAmount],
        ].map(([label, value]) => (
          <View key={String(label)} style={styles.summaryRow}>
            <Text style={{ color: palette.textSecondary }}>{label}</Text>
            <Text style={[styles.summaryValue, { color: palette.textPrimary }]}>
              {amountText(Number(value))}
            </Text>
          </View>
        ))}
      </View>

      {/* PurchaseOrderPaymentAndReceive */}
      <TextInput
        mode="outlined"
        label={payment.paymentTerms}
        value={termsOfPayment}
        onChangeText={setTermsOfPayment}
        multiline
        numberOfLines={3}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        style={{ backgroundColor: palette.paper }}
      />
      <TextInput
        mode="outlined"
        label={payment.remarks}
        value={remarks}
        onChangeText={setRemarks}
        multiline
        numberOfLines={3}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        style={{ backgroundColor: palette.paper }}
      />
      {canInstantPay ? (
        <Checkbox.Item
          label={payment.instantPayment}
          status={effectiveInstantPay ? 'checked' : 'unchecked'}
          disabled={!stakeholderId}
          onPress={() => setInstantPay(!effectiveInstantPay)}
          mode="android"
          position="leading"
          style={styles.checkbox}
        />
      ) : null}
      {effectiveInstantPay ? (
        <SelectInput
          label={payment.payFrom}
          icon="bank-outline"
          options={payFromOptions}
          value={creditLedgerId ? String(creditLedgerId) : ''}
          error={errors.credit_ledger_id}
          onChange={(option) => setCreditLedgerId(Number(option.value) || null)}
        />
      ) : null}
      {displayStoreSelector && canInstantReceive ? (
        <>
          <Checkbox.Item
            label={payment.instantReceive}
            status={effectiveInstantReceive ? 'checked' : 'unchecked'}
            disabled={!stakeholderId || !canInstantReceive}
            onPress={() => setInstantReceive(!instantReceive)}
            mode="android"
            position="leading"
            style={styles.checkbox}
          />
          {effectiveInstantReceive ? (
            <SelectInput
              label={extra.fields.store}
              icon="warehouse"
              options={storeOptions}
              value={storeId ? String(storeId) : ''}
              error={errors.store_id}
              onChange={(option) => setStoreId(Number(option.value) || null)}
            />
          ) : null}
        </>
      ) : null}

      <Divider />
      {/* Web shows a single "Products" tab. */}
      <Text style={[styles.tab, { color: palette.primary, borderBottomColor: palette.primary }]}>
        {t.purchaseOrder.tabProducts}
      </Text>
      {items.length === 0 ? <AlertBox severity="info">{t.purchaseOrder.noItems}</AlertBox> : null}
      {items.map((item, index) => (
        <RFQPurchaseOrderItemForm
          key={item.rfq_response_item_id || index}
          index={index}
          item={item}
          totalItems={items.length}
          rfqDetails={rfqDetails}
          onChange={(patch) =>
            setItems((current) =>
              current.map((line, position) => (position === index ? { ...line, ...patch } : line))
            )
          }
          onRemove={() =>
            setItems((current) => current.filter((_, position) => position !== index))
          }
        />
      ))}
    </RfqModal>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  summary: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 6 },
  summaryTitle: { fontFamily: fonts.semiBold, fontSize: 17, textAlign: 'center' },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryValue: { fontFamily: fonts.semiBold, fontSize: 16 },
  checkbox: { paddingHorizontal: 0 },
  outline: { borderRadius: 10 },
  tab: {
    fontFamily: fonts.semiBold,
    textAlign: 'center',
    paddingVertical: 8,
    borderBottomWidth: 2,
  },
});
