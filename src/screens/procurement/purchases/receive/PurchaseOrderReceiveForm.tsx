import { useMutation, useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';
import {
  Button,
  Checkbox,
  Chip,
  Dialog,
  Icon,
  Portal,
  Snackbar,
  Text,
  TextInput,
} from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import { costCentersApi } from '../../../../api/modules/masters/costCenters/services';
import {
  grnsApi,
  type GrnDetails,
  type OrderGrn,
  type ReceivableOrder,
} from '../../../../api/modules/procurement/grns/services';
import type { PurchaseOrder } from '../../../../api/modules/procurement/purchaseOrders/services';
import { useAuth } from '../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../components/common/ScreenState';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import NumberInput from '../../../../components/form/NumberInput';
import { SelectInput, type SelectOption } from '../../../../components/form/SelectField';
import { indentedStoreOptions, storeTreeOptions } from '../../../../components/form/storeTree';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import {
  grnKeys,
  receivableOrderKey,
  useInvalidateReceipts,
  useLedgerSelectOptions,
} from '../../grns/grnQueries';
import { useCurrencies } from '../../../masters/currencies/currencyQueries';
import { useStoreOptions } from '../../shared/useProcurementOptions';
import AdditionalCostsTab from './AdditionalCostsTab';
import AdditionalCostsTabRow from './AdditionalCostsTabRow';
import ItemsTab from './ItemsTab';
import {
  commaSeparated,
  costFactor,
  costFormErrors,
  costFormValues,
  costsAmount,
  costsPayload,
  defaultItems,
  grnCosts,
  isCostFormDirty,
  itemQuantityError,
  newCostFormValues,
  payloadCostError,
  percentageReceived,
  prepopulatedCosts,
  rebuiltItems,
  receivableItems,
  receivedAmount,
  receivedItemsSummary,
  receiveOrderItems,
  recalculatedCosts,
  summaryCostTotal,
  summaryTotal,
  type CostFormValues,
  type ReceiveCost,
  type ReceiveItem,
} from './receiveMath';
import SummaryTab from './SummaryTab';

const r = dictionary.procurement.forms.purchases.receive;
const v = r.errors.validation;
const extra = dictionary.procurementExtra.grns.receive;
const costCenterTypes = dictionary.dashboard.costCenterTypes;

type Props = {
  order: Pick<PurchaseOrder, 'id' | 'orderNo'>;
  // A GRN of the order to edit (web EditReceive); omitted to receive the order.
  grn?: Pick<OrderGrn, 'id' | 'grnNo'>;
  onClose: () => void;
  // Shows the success message in the opener; without it the form shows it itself.
  onNotice?: (message: string) => void;
};

// Port of live-repo purchases/listItem/receive/PurchaseOrderReceiveForm.jsx with the loading
// done by its openers (PurchaseOrderListItemAction ReceiveDialog and PurchaseOrderGrnsItemAction
// EditReceive): the order details, and the GRN details when editing, are fetched first.
export function PurchaseOrderReceiveForm({ order, grn, onClose, onNotice }: Props) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  // The details the form started from; later refetches do not reset what is being typed.
  const [loaded, setLoaded] = useState<{ order: ReceivableOrder; grn?: GrnDetails } | null>(null);

  const orderQuery = useQuery({
    queryKey: receivableOrderKey(organizationId, order.id),
    queryFn: () => grnsApi.receivableOrder(order.id),
  });
  const grnQuery = useQuery({
    queryKey: grnKeys.details(organizationId, grn?.id ?? 0),
    queryFn: () => grnsApi.details(grn?.id ?? 0),
    enabled: !!grn,
  });

  const title = grn
    ? format(r.titles.edit, { grnNo: grn.grnNo })
    : format(r.titles.receive, { orderNo: order.orderNo });

  // Like web's isFetching skeleton: wait for a refetch started on opening, so the form
  // starts from the latest order and GRN.
  const isReady = (query: { isFetching: boolean; isFetchedAfterMount: boolean }) =>
    !(query.isFetching && !query.isFetchedAfterMount);
  const error = orderQuery.error ?? (grn ? grnQuery.error : null);
  if (
    !loaded &&
    orderQuery.data &&
    isReady(orderQuery) &&
    (!grn || (grnQuery.data && isReady(grnQuery)))
  ) {
    setLoaded({ order: orderQuery.data, grn: grn ? grnQuery.data : undefined });
  }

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

  if (loaded) {
    return (
      <ReceiveForm
        title={title}
        order={loaded.order}
        grn={loaded.grn}
        onClose={onClose}
        onDone={finish}
      />
    );
  }

  return (
    <FullScreenDialog
      title={title}
      closeLabel={r.buttons.cancel}
      onDismiss={onClose}
      loading={!error}
      footer={
        <Button mode="text" onPress={onClose}>
          {r.buttons.cancel}
        </Button>
      }
    >
      {error ? (
        <ErrorState
          error={error}
          onRetry={() => {
            void orderQuery.refetch();
            if (grn) void grnQuery.refetch();
          }}
        />
      ) : null}
    </FullScreenDialog>
  );
}

// ---- The form ----

type CostDraft = { values: CostFormValues; initial: CostFormValues; submitted: boolean };
type FieldKey =
  | 'date_received'
  | 'store_id'
  | 'exchange_rate'
  | 'destination_cost_center_id'
  | 'receivable_ledger_id';

// The "add" form's key in the drafts; an edited row uses its index.
const NEW_COST = 'new';

// Web LedgerSelect allowedGroups of the Receivable Ledger and the additional cost name.
const RECEIVABLE_GROUPS = ['Accounts Receivable'];
const EXPENSE_GROUPS = ['Expenses'];

// Web CostCenterSelector groups: manual cost centers first, the auto-created ones after.
const GROUP_RANK: Record<string, number> = {
  Unassigned: -1,
  '': 0,
  'Work Center': 1,
  'Sales Outlet': 2,
  'Fuel Station': 3,
  Project: 4,
};
const GROUP_LABEL: Record<string, string> = {
  'Work Center': costCenterTypes.workCenter,
  'Sales Outlet': costCenterTypes.salesOutlet,
  'Fuel Station': costCenterTypes.fuelStation,
  Project: costCenterTypes.project,
};
type CostCenterLike = { id: number | string; name: string; type?: string | null };
type StoreNode = { id: number; name: string; children?: StoreNode[] };

function costCenterOptions(costCenters: CostCenterLike[]): SelectOption[] {
  const rank = (type?: string | null) => GROUP_RANK[String(type)] ?? Object.keys(GROUP_RANK).length;
  return [...costCenters]
    .sort((a, b) => rank(a.type) - rank(b.type))
    .map((center) => ({
      value: String(center.id),
      label: center.name,
      description:
        !center.type || center.type === 'Unassigned'
          ? costCenterTypes.unspecified
          : (GROUP_LABEL[center.type] ?? center.type),
    }));
}

function applyCostDraft(costs: ReceiveCost[], key: string, values: CostFormValues) {
  if (key === NEW_COST) return [...costs, { ...values, prepopulated: false }];
  // Web replaces the row with the form values, so the row's other fields (and its
  // prepopulated flag) are dropped.
  const next = [...costs];
  next[Number(key)] = { ...values };
  return next;
}

function ReceiveForm({
  title,
  order,
  grn,
  onClose,
  onDone,
}: {
  title: string;
  order: ReceivableOrder;
  grn?: GrnDetails;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const organizationId = organization?.id;
  const deferGrnBilling = !!organization?.settings?.defer_grn_billing;
  const currencies = useCurrencies();
  const invalidateReceipts = useInvalidateReceipts();
  const scrollRef = useRef<KeyboardAwareScrollViewRef>(null);
  const editing = !!grn;

  // ---- Order lines: the PO lines (web purchase_order_items) and the receivable ones ----
  const [{ orderItems, initialItems }] = useState(() => {
    const lines = receiveOrderItems(order, grn);
    return { orderItems: lines, initialItems: receivableItems(lines) };
  });

  // ---- Form values (web useForm defaultValues) ----
  const [dateReceived, setDateReceived] = useState<string | null>(
    () => grn?.date_received || dayjs().toISOString()
  );
  const [storeId, setStoreId] = useState<number | null>(grn?.store?.id ?? null);
  const [reference, setReference] = useState<string>(
    (grn ? grn.reference || order.orderNo : order.orderNo) ?? ''
  );
  const [exchangeRate, setExchangeRate] = useState<number | null>(
    grn ? grn.exchange_rate || order.exchange_rate || 1 : order.exchange_rate || 1
  );
  const [changeCostCenter, setChangeCostCenter] = useState<boolean | undefined>(
    grn ? Boolean(grn.change_cost_center) : undefined
  );
  const [destinationId, setDestinationId] = useState<number | null | undefined>(
    grn ? grn.destination_cost_center_id || null : undefined
  );
  const [receivableLedgerId, setReceivableLedgerId] = useState<number | null | undefined>(
    grn ? grn.receivable_ledger_id || null : undefined
  );
  // WEB-QUIRK: remarks start empty even when editing a GRN that has remarks, and are only
  // sent once typed.
  const [remarks, setRemarks] = useState<string | undefined>(undefined);
  const [rows, setRows] = useState(initialItems);
  const [items, setItems] = useState<ReceiveItem[]>(() => defaultItems(initialItems, editing));
  const [additionalCosts, setAdditionalCosts] = useState<ReceiveCost[]>(() =>
    grn
      ? grnCosts(grn)
      : prepopulatedCosts(order, percentageReceived(orderItems, defaultItems(initialItems, false)))
  );

  // ---- Screen state ----
  const [activeTab, setActiveTab] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, CostDraft>>({});
  const [pendingTab, setPendingTab] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [touched, setTouched] = useState<Partial<Record<FieldKey | 'items', boolean>>>({});
  const [notice, setNotice] = useState('');
  const touch = (key: FieldKey | 'items') =>
    setTouched((current) => (current[key] ? current : { ...current, [key]: true }));

  // ---- Options ----
  const authStores = authOrganization?.stores as StoreNode[] | null | undefined;
  const storeOptionsQuery = useStoreOptions(!authStores);
  const storeOptions = useMemo(() => {
    // Web StoreSelector allowSubStores with proposedOptions = the user's stores.
    const options: SelectOption[] = indentedStoreOptions(
      storeTreeOptions(authStores ? authStores : (storeOptionsQuery.data ?? []), {
        dropMissingIds: true,
      }),
      '  '
    );
    if (grn?.store && !options.some((option) => option.value === String(grn.store?.id))) {
      options.unshift({ value: String(grn.store.id), label: grn.store.name });
    }
    return options;
  }, [authStores, storeOptionsQuery.data, grn]);

  // WEB-QUIRK: web passes the order's cost center ids as a boolean flag, so editing a GRN
  // whose order lists cost centers offers every cost center (none removed); otherwise only
  // the user's own cost centers.
  const listsAllCostCenters = !!grn?.order?.cost_centers;
  const allCostCentersQuery = useQuery({
    queryKey: ['masters', organizationId, 'costCenters', 'all'],
    queryFn: () => costCentersApi.listAll(),
    enabled: listsAllCostCenters && changeCostCenter === true,
  });
  const authCostCenters = authOrganization?.costCenters as CostCenterLike[] | undefined;
  const destinationOptions = useMemo(() => {
    const options = costCenterOptions(
      (listsAllCostCenters ? allCostCentersQuery.data : authCostCenters) ?? []
    );
    const current = grn?.cost_center;
    if (current && !options.some((option) => option.value === String(current.id))) {
      options.unshift({ value: String(current.id), label: current.name });
    }
    return options;
  }, [listsAllCostCenters, allCostCentersQuery.data, authCostCenters, grn]);

  const receivableLedgerOptions = useLedgerSelectOptions(RECEIVABLE_GROUPS);
  const expenseLedgerOptions = useLedgerSelectOptions(EXPENSE_GROUPS);

  // ---- Derived totals (web effects for totalReceivedAmount, totalAmount and cost_factor) ----
  const costFactorValue = costFactor(
    costsAmount(additionalCosts),
    receivedAmount(orderItems, items, exchangeRate)
  );
  const summaryRows = receivedItemsSummary(orderItems, items, costFactorValue, exchangeRate);
  const costRows = additionalCosts
    .filter((cost) => Number(cost.amount) > 0)
    .map((cost) => ({
      costName: cost.credit_ledger_name,
      itemCurrency:
        currencies.find((currency) => Number(currency.id) === cost.currency_id)?.symbol ?? null,
      exchangeRate: cost.exchange_rate,
      amount: cost.amount,
    }));
  const baseCurrency = currencies.find((currency) => !!currency?.is_base)?.symbol;
  const currencyOneName = currencies.find((currency) => Number(currency.id) === 1)?.name_plural;

  // ---- Validation (web yup schema) ----
  const headerErrors: Record<FieldKey, string | undefined> = {
    date_received: dateReceived ? undefined : v.receiveDate.required,
    store_id: storeId && storeId > 0 ? undefined : v.store.required,
    exchange_rate: exchangeRate && exchangeRate > 0 ? undefined : v.exchangeRate.required,
    destination_cost_center_id:
      changeCostCenter === true && (destinationId === null || destinationId === undefined)
        ? v.destinationCostCenter.required
        : undefined,
    receivable_ledger_id:
      changeCostCenter === true && (receivableLedgerId === null || receivableLedgerId === undefined)
        ? v.receivableLedger.required
        : undefined,
  };
  const quantityErrors = items.map((item) => itemQuantityError(item, orderItems));
  const shownError = (key: FieldKey) => (submitted || touched[key] ? headerErrors[key] : undefined);

  // ---- Items (web ItemsTab handlers) ----
  // Every change of the received quantities rescales the prepopulated additional costs
  // when the received share changes (web effect on percentageReceived).
  const applyItems = (next: ReceiveItem[]) => {
    const before = percentageReceived(orderItems, items);
    const after = percentageReceived(orderItems, next);
    setItems(next);
    if (!Object.is(before, after)) {
      setAdditionalCosts((previous) => recalculatedCosts(previous, order, after));
    }
  };

  const changeQuantity = (index: number, quantity: number | null) => {
    touch('items');
    applyItems(items.map((item, i) => (i === index ? { ...item, quantity } : item)));
  };

  const changeIdentification = (index: number, unit: number, value: string) => {
    setItems(
      items.map((item, i) => {
        if (i !== index) return item;
        const identifications = [...(item.identifications ?? [])];
        identifications[unit] = value;
        return { ...item, identifications };
      })
    );
  };

  const resetItems = () => {
    setRows(initialItems);
    applyItems(rebuiltItems(initialItems, (item) => item.grn_quantity || item.unreceived_quantity));
  };

  const autofillQuantities = () => {
    touch('items');
    applyItems(rebuiltItems(rows, (item) => item.unreceived_quantity));
  };

  const clearQuantities = () => {
    touch('items');
    applyItems(rebuiltItems(rows, () => 0));
  };

  const removeItem = (index: number) => {
    if (rows.length <= 1) return;
    const next = rows.filter((_, i) => i !== index);
    setRows(next);
    // WEB-QUIRK: removing a line resets every remaining quantity to the GRN / unreceived one.
    applyItems(rebuiltItems(next, (item) => item.grn_quantity || item.unreceived_quantity));
  };

  // ---- Additional costs (web AdditionalCostsTab / AdditionalCostsTabRow) ----
  const newCostDraft: CostDraft = drafts[NEW_COST] ?? {
    values: newCostFormValues(currencyOneName),
    initial: newCostFormValues(currencyOneName),
    submitted: false,
  };
  const dirtyDraftKeys = Object.keys(drafts).filter((key) =>
    isCostFormDirty(drafts[key].values, drafts[key].initial)
  );

  const changeDraft = (key: string, values: CostFormValues) =>
    setDrafts((current) => {
      const draft = current[key] ?? (key === NEW_COST ? newCostDraft : null);
      if (!draft) return current;
      return { ...current, [key]: { ...draft, values } };
    });

  const removeDraft = (key: string) =>
    setDrafts((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });

  const submitDraft = (key: string) => {
    const draft = key === NEW_COST ? newCostDraft : drafts[key];
    if (!draft) return;
    if (Object.keys(costFormErrors(draft.values)).length > 0) {
      setDrafts((current) => ({ ...current, [key]: { ...draft, submitted: true } }));
      return;
    }
    setAdditionalCosts((costs) => applyCostDraft(costs, key, draft.values));
    removeDraft(key);
  };

  const editCost = (index: number) => {
    const values = costFormValues(additionalCosts[index]);
    setDrafts((current) => ({
      ...current,
      [String(index)]: { values, initial: values, submitted: false },
    }));
  };

  const removeCost = (index: number) => {
    setAdditionalCosts((costs) => costs.filter((_, i) => i !== index));
    // Rows shift after a removal, so open row edits are closed (only the add form stays).
    setDrafts((current) => {
      const next: Record<string, CostDraft> = {};
      if (current[NEW_COST]) next[NEW_COST] = current[NEW_COST];
      return next;
    });
  };

  // ---- Tabs and the unsaved additional cost guard ----
  const switchTab = (tab: number) => {
    setDrafts({});
    setActiveTab(tab);
    setPendingTab(null);
  };

  const changeTab = (tab: number) => {
    if (tab === activeTab) return;
    if (dirtyDraftKeys.length > 0) setPendingTab(tab);
    else switchTab(tab);
  };

  const saveDirtyCostsAndContinue = () => {
    if (pendingTab === null) return;
    const invalid = dirtyDraftKeys.filter(
      (key) => Object.keys(costFormErrors(drafts[key].values)).length > 0
    );
    if (invalid.length > 0) {
      // Web: validation failed, so the dialog closes and the tab stays to show the errors.
      setDrafts((current) => {
        const next = { ...current };
        for (const key of invalid) next[key] = { ...next[key], submitted: true };
        return next;
      });
      setPendingTab(null);
      return;
    }
    let next = additionalCosts;
    for (const key of dirtyDraftKeys) next = applyCostDraft(next, key, drafts[key].values);
    setAdditionalCosts(next);
    switchTab(pendingTab);
  };

  // ---- Submit (web handleSubmit → handleSubmitForm → saveMutation) ----
  const receiveMutation = useMutation({
    mutationFn: (payload: { id: number } & Record<string, unknown>) =>
      grn ? grnsApi.update(grn.id, payload) : grnsApi.receive(payload),
    onSuccess: (data) => {
      invalidateReceipts();
      onDone(grn ? data?.message || r.messages.grnUpdated : (data?.message ?? ''));
    },
    onError: (error) =>
      setNotice(getErrorMessage(error, grn ? r.messages.grnUpdateFailed : extra.failed)),
  });

  const submit = () => {
    setSubmitted(true);
    const payloadCosts = costsPayload(additionalCosts);
    const firstError = [
      ...Object.values(headerErrors),
      ...quantityErrors,
      ...payloadCosts.map(payloadCostError),
    ].find(Boolean);
    if (firstError) {
      // Web keeps the dialog open without a message; mobile names the first problem.
      setNotice(firstError);
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }
    receiveMutation.mutate({
      id: grn ? grn.id : order.id,
      date_received: dateReceived,
      cost_factor: costFactorValue,
      reference,
      exchange_rate: exchangeRate,
      store_id: storeId,
      change_cost_center: changeCostCenter,
      destination_cost_center_id: destinationId,
      receivable_ledger_id: receivableLedgerId,
      remarks,
      // Web validateItems: lines with nothing received are left out. WEB-QUIRK: serial
      // numbers typed for units beyond the received quantity are still sent.
      items: items.filter((item) => (item.quantity ?? 0) > 0),
      additional_costs: payloadCosts,
    });
  };

  // ---- Render ----
  const minDate = checkOrganizationPermission(PERMISSIONS.PURCHASES_BACKDATE)
    ? organization?.recording_start_date
    : dayjs().startOf('day').toISOString();
  const maxDate = checkOrganizationPermission(PERMISSIONS.PURCHASES_POSTDATE)
    ? dayjs().add(10, 'year').endOf('year').toISOString()
    : dayjs().endOf('day').toISOString();
  const withPrices = checkOrganizationPermission([
    PERMISSIONS.ACCOUNTS_REPORTS,
    PERMISSIONS.PURCHASES_CREATE,
    PERMISSIONS.APPROVED_REQUISITIONS_PURCHASE,
  ]);
  const tabs = [r.tabs.items, r.tabs.additionalCosts, r.tabs.summaryPreview];

  return (
    <FullScreenDialog
      title={title}
      closeLabel={r.buttons.cancel}
      onDismiss={onClose}
      scrollRef={scrollRef}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      footer={
        <>
          <Button mode="text" onPress={onClose}>
            {r.buttons.cancel}
          </Button>
          {activeTab > 0 ? (
            <Button mode="outlined" icon="chevron-left" onPress={() => changeTab(activeTab - 1)}>
              {r.buttons.prev}
            </Button>
          ) : null}
          {activeTab < 2 ? (
            <Button
              mode="outlined"
              icon="chevron-right"
              contentStyle={styles.nextButton}
              onPress={() => changeTab(activeTab + 1)}
            >
              {r.buttons.next}
            </Button>
          ) : null}
          {activeTab === 2 ? (
            <Button
              mode="contained"
              loading={receiveMutation.isPending}
              disabled={receiveMutation.isPending}
              onPress={submit}
            >
              {r.buttons.submit}
            </Button>
          ) : null}
        </>
      }
    >
      {/* ---- Header fields (web DialogTitle form) ---- */}
      <DateTimeInput
        label={r.labels.receiveDate}
        value={dateReceived}
        minDate={minDate}
        maxDate={maxDate}
        error={shownError('date_received')}
        onChange={(value) => {
          touch('date_received');
          setDateReceived(value);
        }}
      />
      <View>
        <SelectInput
          label={extra.store}
          icon="store-outline"
          options={storeOptions}
          value={storeId ? String(storeId) : ''}
          error={shownError('store_id')}
          onChange={(option) => {
            touch('store_id');
            setStoreId(Number(option.value));
          }}
        />
      </View>
      <TextInput
        mode="outlined"
        dense
        label={r.labels.orderReference}
        value={reference}
        onChangeText={setReference}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        style={{ backgroundColor: palette.paper }}
      />
      <TextInput
        mode="outlined"
        dense
        disabled
        label={r.labels.costFactor}
        value={commaSeparated(costFactorValue)}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        style={{ backgroundColor: palette.paper }}
      />
      <Checkbox.Item
        label={r.labels.changeCostCenter}
        status={changeCostCenter ? 'checked' : 'unchecked'}
        position="leading"
        style={styles.checkbox}
        labelStyle={styles.checkboxLabel}
        onPress={() => {
          const checked = !changeCostCenter;
          setChangeCostCenter(checked);
          if (!checked) {
            setDestinationId(null);
            setReceivableLedgerId(null);
          }
        }}
      />
      {changeCostCenter ? (
        <>
          <View>
            <SelectInput
              label={r.labels.destinationCostCenter}
              options={destinationOptions}
              value={destinationId ? String(destinationId) : ''}
              error={shownError('destination_cost_center_id')}
              onChange={(option) => {
                touch('destination_cost_center_id');
                setDestinationId(Number(option.value));
              }}
            />
          </View>
          <View>
            <SelectInput
              label={r.labels.receivableLedger}
              options={receivableLedgerOptions}
              value={receivableLedgerId ? String(receivableLedgerId) : ''}
              error={shownError('receivable_ledger_id')}
              onChange={(option) => {
                touch('receivable_ledger_id');
                setReceivableLedgerId(Number(option.value));
              }}
            />
          </View>
        </>
      ) : null}
      <View style={styles.currency}>
        <Text style={[styles.currencyLabel, { color: palette.primary }]}>
          {r.labels.orderCurrency}
        </Text>
        <Text style={{ color: palette.textPrimary }}>{order.currency?.name}</Text>
      </View>
      {(order.currency?.id ?? 0) > 1 ? (
        <View style={styles.row}>
          <NumberInput
            label={r.labels.orderExchangeRate}
            value={exchangeRate}
            error={shownError('exchange_rate')}
            onChange={(value) => {
              touch('exchange_rate');
              setExchangeRate(value);
            }}
          />
        </View>
      ) : null}

      {/* ---- Tabs (web Tabs) ---- */}
      <View style={styles.tabs} accessibilityRole="tablist">
        {tabs.map((label, index) => (
          <Chip
            key={label}
            selected={activeTab === index}
            showSelectedCheck={false}
            mode={activeTab === index ? 'flat' : 'outlined'}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === index }}
            onPress={() => changeTab(index)}
          >
            {label}
          </Chip>
        ))}
      </View>

      {activeTab === 0 ? (
        <ItemsTab
          rows={rows}
          items={items}
          quantityErrors={submitted || touched.items ? quantityErrors : []}
          canReset={rows.length < initialItems.length}
          remarks={remarks}
          onQuantityChange={changeQuantity}
          onIdentificationChange={changeIdentification}
          onRemoveItem={removeItem}
          onResetItems={resetItems}
          onAutofillQuantities={autofillQuantities}
          onClearQuantities={clearQuantities}
          onRemarksChange={setRemarks}
        />
      ) : null}

      {activeTab === 1 ? (
        <>
          <AdditionalCostsTab
            editing={false}
            values={newCostDraft.values}
            errors={newCostDraft.submitted ? costFormErrors(newCostDraft.values) : undefined}
            currencies={currencies}
            ledgerOptions={expenseLedgerOptions}
            deferGrnBilling={deferGrnBilling}
            onChange={(values) => changeDraft(NEW_COST, values)}
            onSubmit={() => submitDraft(NEW_COST)}
          />
          {(order.additional_costs?.length ?? 0) > 0 ? (
            <View style={[styles.warning, { borderColor: palette.warning }]}>
              <Icon source="alert-outline" size={20} color={palette.warning} />
              <Text style={[styles.flex, { color: palette.textPrimary }]}>
                {r.messages.prepopulatedCostsWarning}
              </Text>
            </View>
          ) : null}
          {additionalCosts.map((additionalCost, index) => {
            const draft = drafts[String(index)];
            return draft ? (
              <AdditionalCostsTab
                key={index}
                editing
                values={draft.values}
                errors={draft.submitted ? costFormErrors(draft.values) : undefined}
                currencies={currencies}
                ledgerOptions={expenseLedgerOptions}
                deferGrnBilling={deferGrnBilling}
                onChange={(values) => changeDraft(String(index), values)}
                onSubmit={() => submitDraft(String(index))}
                onCloseEdit={() => removeDraft(String(index))}
              />
            ) : (
              <AdditionalCostsTabRow
                key={index}
                additionalCost={additionalCost}
                index={index}
                onEdit={() => editCost(index)}
                onRemove={() => removeCost(index)}
              />
            );
          })}
        </>
      ) : null}

      {activeTab === 2 ? (
        <SummaryTab
          orderCurrency={order.currency ?? {}}
          baseCurrency={baseCurrency}
          withPrices={withPrices}
          rows={summaryRows}
          total={summaryTotal(summaryRows)}
          costTotal={summaryCostTotal(summaryRows)}
          costs={costRows}
          costsTotal={costRows.reduce(
            (total, cost) => total + Number(cost.amount ?? 0) * Number(cost.exchangeRate ?? 0),
            0
          )}
        />
      ) : null}

      <Portal>
        <Dialog visible={pendingTab !== null} onDismiss={() => setPendingTab(null)}>
          <Dialog.Title>{r.titles.unsavedAdditionalCost}</Dialog.Title>
          <Dialog.Content>
            <Text>{r.messages.unsavedCostConfirm}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setPendingTab(null)}>{r.buttons.cancel}</Button>
            <Button
              textColor={palette.secondary}
              onPress={() => {
                if (pendingTab !== null) switchTab(pendingTab);
              }}
            >
              {r.buttons.discard}
            </Button>
            <Button mode="contained" onPress={saveDirtyCostsAndContinue}>
              {r.buttons.save}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row' },
  outline: { borderRadius: 10 },
  checkbox: { paddingHorizontal: 0, paddingVertical: 2 },
  checkboxLabel: { textAlign: 'left' },
  currency: { flexDirection: 'row', gap: 16, alignItems: 'center', marginVertical: 4 },
  currencyLabel: { fontFamily: fonts.bold },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  warning: {
    flexDirection: 'row',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    alignItems: 'flex-start',
  },
  nextButton: { flexDirection: 'row-reverse' },
});
