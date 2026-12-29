import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import {
  Appbar,
  Button,
  Dialog,
  Modal,
  Portal,
  SegmentedButtons,
  Snackbar,
  Text,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as yup from 'yup';
import { getErrorMessage } from '../../../api/client';
import {
  extractLedgers,
  ledgersApi,
  type MyLedger,
} from '../../../api/modules/accounts/ledgers/services';
import { measurementUnitsApi } from '../../../api/modules/masters/measurementUnits/services';
import {
  requisitionsApi,
  type Requisition,
  type RequisitionAdditionalCost,
  type RequisitionItem,
  type RequisitionPayload,
} from '../../../api/modules/processApproval/requisitions/services';
import { useAuth } from '../../../auth/AuthProvider';
import { applyServerErrors } from '../../../auth/serverErrors';
import DateTimeInput from '../../../components/form/DateTimeInput';
import SelectField from '../../../components/form/SelectField';
import TextField from '../../../components/form/TextField';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary, format } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { useCurrenciesQuery } from '../../masters/currencies/currencyQueries';
import AdditionalCosts, { type AdditionalCostsHandle } from './form/AdditionalCosts';
import { formatAmount, toNumber } from './form/itemMath';
import RequisitionLedgerItemForm from './form/RequisitionLedgerItemForm';
import RequisitionLedgerItemRow from './form/RequisitionLedgerItemRow';
import RequisitionProductItemForm from './form/RequisitionProductItemForm';
import RequisitionProductItemRow from './form/RequisitionProductItemRow';
import RequisitionSummary from './form/RequisitionSummary';

const t = dictionary.processApproval.form;
const processLabels = dictionary.processApproval.processTypes;

// live-repo utilities/constants/processTypes.ts REQUISITION_PROCESS_TYPES.
const PROCESS_TYPES = ['PURCHASE', 'PAYMENT', 'IMPREST'] as const;
type ProcessType = (typeof PROCESS_TYPES)[number];

const LEDGER_ITEM_GROUPS = ['Assets', 'Expenses', 'Liabilities', 'Capital'];
const NOT_SPECIFIED_COST_CENTER = '-1';

type Values = {
  requisition_date: string;
  date_required: string | null;
  process_type: string;
  cost_center_id: string;
  currency_id: string;
  exchange_rate: string;
  imprest_ledger_id: string;
  remarks: string;
};

const SERVER_FIELDS = [
  'requisition_date',
  'date_required',
  'process_type',
  'cost_center_id',
  'currency_id',
  'exchange_rate',
  'imprest_ledger_id',
  'remarks',
] as const;

const schema = yup.object({
  requisition_date: yup.string().required(t.form.validation.requisitionDate),
  date_required: yup.string().nullable().default(null),
  process_type: yup.string().required(t.form.validation.process),
  cost_center_id: yup.string().required(t.form.validation.costCenter),
  currency_id: yup.string().required(),
  exchange_rate: yup.string().default('1'),
  imprest_ledger_id: yup
    .string()
    .default('')
    .when('process_type', {
      is: 'IMPREST',
      then: (field) => field.required(t.form.validation.imprestLedger),
    }),
  remarks: yup.string().default(''),
});

const processOf = (requisition?: Requisition) =>
  String(
    requisition?.approval_chain?.process_type ?? requisition?.process_type ?? ''
  ).toUpperCase();

const myLedgerId = (ledger: MyLedger) => Number(ledger.ledger_id || ledger.ledger?.id || ledger.id);

const balanceLabel = (balance?: { amount: number; side: string }) =>
  balance ? `${formatAmount(balance.amount)} ${balance.side}` : '';

type Props = {
  visible: boolean;
  requisition?: Requisition; // edit, or the source of a duplicate
  isDuplicate?: boolean;
  onDismiss: () => void;
};

// Port of live-repo requisitions/form/RequisitionsForm.tsx. Web opens it full screen below
// the "lg" breakpoint, so on a phone it is a full-screen modal too.
export default function RequisitionForm({ visible, requisition, isDuplicate, onDismiss }: Props) {
  const [notice, setNotice] = useState('');

  return (
    <>
      {visible ? (
        <FormBody
          requisition={requisition}
          isDuplicate={!!isDuplicate}
          onDismiss={onDismiss}
          onNotice={setNotice}
        />
      ) : null}
      <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3000}>
        {notice}
      </Snackbar>
    </>
  );
}

function FormBody({
  requisition,
  isDuplicate,
  onDismiss,
  onNotice,
}: {
  requisition?: Requisition;
  isDuplicate: boolean;
  onDismiss: () => void;
  onNotice: (message: string) => void;
}) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const queryClient = useQueryClient();
  const organizationId = authOrganization?.organization.id;
  const isEdit = !!requisition && !isDuplicate;
  const originalProcess = processOf(requisition);

  // ---------- lines, kept outside react-hook-form as on web ----------
  const [productItems, setProductItems] = useState<RequisitionItem[]>(() =>
    ['PURCHASE', 'MATERIAL'].includes(originalProcess)
      ? (requisition?.items ?? []).map((item) => ({
          ...item,
          product_id: item.product?.id ?? item.product_id,
          measurement_unit_id: item.measurement_unit?.id ?? item.measurement_unit_id,
          vendors: (item.vendors ?? []).map((vendor) => ({
            ...vendor,
            stakeholder_id: vendor.stakeholder_id ?? vendor.id!,
          })),
        }))
      : []
  );
  const [ledgerItems, setLedgerItems] = useState<RequisitionItem[]>(() =>
    ['PAYMENT', 'IMPREST'].includes(originalProcess)
      ? (requisition?.items ?? []).map((item) => ({
          ...item,
          ledger_id: item.ledger?.id ?? item.ledger_id,
          measurement_unit_id: item.measurement_unit?.id ?? item.measurement_unit_id,
        }))
      : []
  );
  const [additionalCosts, setAdditionalCosts] = useState<RequisitionAdditionalCost[]>(() =>
    (requisition?.additional_costs ?? []).map((cost) => ({
      ...cost,
      ledger_id: cost.ledger_id ?? cost.ledger?.id,
      credit_ledger_name: cost.ledger?.name ?? cost.credit_ledger_name,
    }))
  );
  const [lastVat, setLastVat] = useState(0);
  const [activeTab, setActiveTab] = useState<'products' | 'costs'>('products');
  const [currencyChanged, setCurrencyChanged] = useState(false);
  const [pendingSubmit, setPendingSubmit] = useState<RequisitionPayload['submit_type'] | null>(
    null
  );

  // ---------- header form ----------
  const { control, handleSubmit, setValue, setError } = useForm<Values>({
    resolver: yupResolver(schema),
    defaultValues: {
      requisition_date: isEdit ? requisition!.requisition_date : dayjs().toISOString(),
      date_required: isDuplicate
        ? dayjs().toISOString()
        : isEdit
          ? (requisition!.date_required ?? null)
          : null,
      process_type: originalProcess,
      cost_center_id: requisition?.cost_center?.id ? String(requisition.cost_center.id) : '',
      currency_id: String(requisition?.currency?.id ?? 1),
      exchange_rate: String(requisition?.exchange_rate ?? 1),
      imprest_ledger_id:
        originalProcess === 'IMPREST'
          ? String(requisition?.imprest_ledger_id ?? requisition?.imprest_ledger?.id ?? '')
          : '',
      remarks: requisition?.remarks ?? '',
    },
  });
  const [processType, currencyId, imprestLedgerId] = useWatch({
    control,
    name: ['process_type', 'currency_id', 'imprest_ledger_id'],
  });
  const isPurchase = processType === 'PURCHASE';
  const isProductType = isPurchase || processType === 'MATERIAL';
  const isLedgerType = processType === 'PAYMENT' || processType === 'IMPREST';

  // Back/post-dating needs permission (minDate/maxDate as on web).
  const minDate = checkOrganizationPermission(PERMISSIONS.REQUISITIONS_BACKDATE)
    ? authOrganization?.organization.recording_start_date
    : dayjs().startOf('day').toISOString();
  const maxDate = checkOrganizationPermission(PERMISSIONS.REQUISITIONS_POSTDATE)
    ? dayjs().add(10, 'year').endOf('year').toISOString()
    : dayjs().endOf('day').toISOString();

  // ---------- options ----------
  const optionsKey = (name: string) => ['processApproval', organizationId, 'formOptions', name];
  const currenciesQuery = useCurrenciesQuery();
  const myLedgersQuery = useQuery({
    queryKey: optionsKey('myLedgers'),
    queryFn: ledgersApi.myLedgers,
  });
  const productsQuery = useQuery({
    queryKey: optionsKey('products'),
    queryFn: requisitionsApi.productOptions,
    enabled: isProductType,
  });
  const ledgerGroupsQuery = useQuery({
    queryKey: optionsKey('ledgerOptions'),
    queryFn: () => ledgersApi.options(),
    enabled: isLedgerType || isPurchase,
  });
  const unitsQuery = useQuery({
    queryKey: optionsKey('measurementUnits'),
    queryFn: measurementUnitsApi.listAll,
    enabled: isLedgerType,
  });

  const currencies = currenciesQuery.data ?? [];
  const products = productsQuery.data ?? [];
  const units = unitsQuery.data ?? [];
  const myLedgers = useMemo(() => myLedgersQuery.data ?? [], [myLedgersQuery.data]);

  // The user's other imprest ledgers may not be used as lines (notAllowedImprestLedgers).
  const blockedImprestLedgers = useMemo(
    () =>
      Array.from(
        new Set(
          myLedgers
            .filter(
              (ledger) => String(ledger.type ?? '').toLowerCase() === 'imprest' || !ledger.type
            )
            .map(myLedgerId)
            .filter((id) => id > 0)
        )
      ).filter((id) => id !== Number(imprestLedgerId)),
    [myLedgers, imprestLedgerId]
  );
  const itemLedgers = useMemo(
    () =>
      extractLedgers(ledgerGroupsQuery.data, {
        allowedGroups: LEDGER_ITEM_GROUPS,
        notAllowedLedgerIds: blockedImprestLedgers,
      }),
    [ledgerGroupsQuery.data, blockedImprestLedgers]
  );
  const expenseLedgers = useMemo(
    () => extractLedgers(ledgerGroupsQuery.data, { allowedGroups: ['Expenses'] }),
    [ledgerGroupsQuery.data]
  );
  const selectedImprest = myLedgers.find(
    (ledger) => myLedgerId(ledger) === Number(imprestLedgerId)
  );

  // ---------- totals (RequisitionSummary) ----------
  const lines = isProductType ? productItems : isLedgerType ? ledgerItems : [];
  const totalAmount = lines.reduce(
    (sum, item) => sum + toNumber(item.rate) * toNumber(item.quantity),
    0
  );
  const vatableAmount = isPurchase
    ? productItems.reduce(
        (sum, item) =>
          sum + toNumber(item.quantity) * toNumber(item.rate) * (item.vat_percentage || 0) * 0.01,
        0
      )
    : 0;

  // ---------- save ----------
  const mutation = useMutation({
    mutationFn: (payload: RequisitionPayload) =>
      isEdit ? requisitionsApi.update(requisition!.id, payload) : requisitionsApi.create(payload),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({
        queryKey: ['processApproval', organizationId, 'requisitions'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['processApproval', organizationId, 'requisition'],
      });
      onNotice(
        data?.message ??
          (isEdit ? dictionary.processApproval.saved : dictionary.processApproval.created)
      );
      onDismiss();
    },
    onError: (error) => {
      if (!applyServerErrors(error, setError, SERVER_FIELDS)) {
        onNotice(getErrorMessage(error, dictionary.processApproval.failed));
      }
    },
  });

  // A duplicated PAYMENT/IMPREST copies links to POs/certificates that may have been paid
  // since; re-check each before saving (validateDuplicateLedgerRelatables on web).
  const validateDuplicateRelatables = async () => {
    if (!isDuplicate || !isLedgerType) return true;
    const checked = await Promise.all(
      ledgerItems.map(async (item, index) => {
        if (!item.relatable_id || !item.ledger_id || !item.relatable_type) {
          return { item, error: null as string | null };
        }
        try {
          const latest = (
            await requisitionsApi.relatedTransactions({
              ledger_id: item.ledger_id,
              type: item.relatable_type,
              payment_status: 'partially_and_not_approved',
            })
          ).find((related) => Number(related.id) === Number(item.relatable_id));
          if (!latest) {
            return {
              item: { ...item, relatable: null },
              error: format(t.form.rowLinkedUnavailable, { row: index + 1 }),
            };
          }
          const max = Number(latest.unapproved_amount ?? 0);
          const refreshed = {
            ...item,
            relatable: latest,
            relatableNo: latest.relatableNo || latest.certificateNo,
          };
          const exceeds = toNumber(item.rate) * toNumber(item.quantity) > max;
          return {
            item: refreshed,
            error: exceeds
              ? format(t.form.rowAmountExceeds, { row: index + 1, amount: max.toLocaleString() })
              : null,
          };
        } catch {
          return { item, error: format(t.form.rowLinkedRefreshFailed, { row: index + 1 }) };
        }
      })
    );
    setLedgerItems(checked.map((entry) => entry.item));
    const firstError = checked.find((entry) => entry.error)?.error;
    if (firstError) onNotice(firstError);
    return !firstError;
  };

  const save = async (
    submitType: RequisitionPayload['submit_type'],
    costs: RequisitionAdditionalCost[] = additionalCosts
  ) => {
    if (!(await validateDuplicateRelatables())) return;
    void handleSubmit((values) => {
      const process = values.process_type as ProcessType;
      mutation.mutate({
        ...(isEdit ? { id: requisition!.id } : {}),
        requisition_date: values.requisition_date,
        date_required: values.date_required,
        process_type: process,
        cost_center_id: Number(values.cost_center_id),
        currency_id: Number(values.currency_id),
        exchange_rate: toNumber(values.exchange_rate) || 1,
        remarks: values.remarks,
        submit_type: submitType,
        product_items: isProductType ? productItems : null,
        ledger_items: isLedgerType ? ledgerItems : null,
        additional_costs: process === 'PURCHASE' ? costs : null,
        imprest_ledger_id: process === 'IMPREST' ? Number(values.imprest_ledger_id) : null,
      });
    })();
  };

  // The Additional Costs tab's open cost forms (add form and rows being edited).
  const costForms = useRef<AdditionalCostsHandle>(null);

  // While "Add and Submit" runs, every cost change is also recorded here, because the
  // requisition is saved in the same press, before React re-renders with the new list.
  const pendingCosts = useRef<RequisitionAdditionalCost[] | null>(null);
  const updateCosts = (
    update: (costs: RequisitionAdditionalCost[]) => RequisitionAdditionalCost[]
  ) => {
    if (pendingCosts.current) pendingCosts.current = update(pendingCosts.current);
    setAdditionalCosts(update);
  };

  // Web asks first when a cost form (the add form or a row being edited) holds input that
  // wasn't added.
  const requestSave = (submitType: RequisitionPayload['submit_type']) => {
    if (costForms.current?.hasUnaddedCost()) setPendingSubmit(submitType);
    else void save(submitType);
  };

  // Web sets submitItemForm, which nothing reads, so its "Add and Submit" only closes the
  // warning. Deviation (user decision, 2026-12-23): mobile applies the cost forms that hold
  // input and, when they are all valid, saves the requisition with the updated costs.
  const addAndSubmit = async () => {
    // A second press while the first one runs does nothing.
    if (!pendingSubmit || pendingCosts.current) return;
    const submitType = pendingSubmit;
    setPendingSubmit(null);
    pendingCosts.current = additionalCosts;
    const applied = (await costForms.current?.applyUnaddedCosts()) ?? true;
    const nextCosts = pendingCosts.current;
    pendingCosts.current = null;
    if (applied) void save(submitType, nextCosts);
  };

  const title = isEdit ? t.form.titleEdit : isDuplicate ? t.form.titleDuplicate : t.form.titleNew;
  const onLastPurchaseTab = isPurchase && activeTab === 'costs';

  return (
    <Portal>
      <Modal
        visible
        onDismiss={onDismiss}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={title} />
            <Appbar.Action icon="close" accessibilityLabel={t.form.cancel} onPress={onDismiss} />
          </Appbar.Header>

          <KeyboardAwareScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            bottomOffset={24}
          >
            <Controller
              control={control}
              name="requisition_date"
              render={({ field, fieldState }) => (
                <DateTimeInput
                  label={t.form.requisitionDate}
                  value={field.value}
                  onChange={(value) => field.onChange(value ?? '')}
                  minDate={minDate}
                  maxDate={maxDate}
                  error={fieldState.error?.message}
                />
              )}
            />

            <SelectField
              control={control}
              name="process_type"
              label={t.form.process}
              icon="sitemap-outline"
              options={PROCESS_TYPES.map((type) => ({ value: type, label: processLabels[type] }))}
              onSelect={() => {
                // Changing the process discards the previous process's lines (web).
                setProductItems([]);
                setLedgerItems([]);
                setActiveTab('products');
                setValue('imprest_ledger_id', '');
              }}
            />

            {processType === 'IMPREST' ? (
              <>
                <SelectField
                  control={control}
                  name="imprest_ledger_id"
                  label={t.form.imprestLedger}
                  icon="wallet-outline"
                  options={myLedgers.map((ledger) => ({
                    value: String(myLedgerId(ledger)),
                    label: ledger.ledger?.name || ledger.name || t.form.unknownImprestLedger,
                    description: ledger.ledger?.balance
                      ? `${t.form.balance} ${balanceLabel(ledger.ledger.balance)}`
                      : undefined,
                  }))}
                />
                {selectedImprest?.ledger?.balance ? (
                  <Text variant="bodySmall" style={[styles.hint, { color: palette.textSecondary }]}>
                    {format(t.form.currentBalance, {
                      balance: balanceLabel(selectedImprest.ledger.balance),
                    })}
                  </Text>
                ) : null}
              </>
            ) : null}

            {/* Web's CostCenterSelector withNotSpecified: "Not Specified" + the user's centers. */}
            <SelectField
              control={control}
              name="cost_center_id"
              label={t.form.costCenter}
              icon="office-building-outline"
              options={[
                { value: NOT_SPECIFIED_COST_CENTER, label: t.extra.notSpecified },
                ...(authOrganization?.costCenters ?? []).map(
                  (costCenter: { id: number; name: string }) => ({
                    value: String(costCenter.id),
                    label: costCenter.name,
                  })
                ),
              ]}
            />

            <SelectField
              control={control}
              name="currency_id"
              label={t.extra.currency}
              icon="currency-usd"
              options={currencies.map((currency) => ({
                value: String(currency.id),
                label: `${currency.code} — ${currency.name}`,
              }))}
              onSelect={(option) => {
                const currency = currencies.find((item) => String(item.id) === option.value);
                setValue('exchange_rate', String(currency?.exchangeRate ?? 1));
                setCurrencyChanged(Number(option.value) !== (requisition?.currency?.id ?? 1));
              }}
            />
            {/* WEB-QUIRK: web shows the rate for any currency id above 1, not "non-base". */}
            {Number(currencyId) > 1 ? (
              <TextField
                control={control}
                name="exchange_rate"
                label={t.form.exchangeRate}
                icon="swap-horizontal"
                keyboardType="decimal-pad"
              />
            ) : null}

            <Controller
              control={control}
              name="date_required"
              render={({ field }) => (
                <DateTimeInput
                  label={t.form.dateRequired}
                  value={field.value}
                  onChange={field.onChange}
                  minDate={minDate}
                  maxDate={maxDate}
                  withTime={false}
                  clearLabel={dictionary.processApproval.clearDate}
                />
              )}
            />

            <RequisitionSummary
              isPurchase={isPurchase}
              totalAmount={totalAmount}
              vatableAmount={vatableAmount}
            />

            {isPurchase ? (
              <SegmentedButtons
                value={activeTab}
                onValueChange={(value) => setActiveTab(value as typeof activeTab)}
                buttons={[
                  { value: 'products', label: t.form.tabProducts },
                  { value: 'costs', label: t.form.tabAdditionalCosts },
                ]}
                style={styles.tabs}
              />
            ) : null}

            {isProductType && activeTab === 'products' ? (
              <View style={styles.items}>
                <RequisitionProductItemForm
                  products={products}
                  defaultVatPercentage={lastVat}
                  onSave={(item) => {
                    setLastVat(item.vat_percentage ?? 0);
                    setProductItems((items) => [...items, item]);
                  }}
                />
                {productItems.map((item, index) => (
                  <RequisitionProductItemRow
                    key={`${item.product_id}-${index}`}
                    item={item}
                    index={index}
                    products={products}
                    showVendors={isPurchase}
                    onChange={(updated) =>
                      setProductItems((items) =>
                        items.map((current, i) => (i === index ? updated : current))
                      )
                    }
                    onRemove={() => setProductItems((items) => items.filter((_, i) => i !== index))}
                  />
                ))}
              </View>
            ) : null}

            {onLastPurchaseTab ? (
              <AdditionalCosts
                ledgers={expenseLedgers}
                costs={additionalCosts}
                onChange={updateCosts}
                ref={costForms}
              />
            ) : null}

            {isLedgerType ? (
              <View style={styles.items}>
                <RequisitionLedgerItemForm
                  // A new currency invalidates the linked-transaction choices (web resets them).
                  key={`ledger-form-${currencyId}`}
                  ledgers={itemLedgers}
                  units={units}
                  currencyId={Number(currencyId)}
                  onSave={(item) => setLedgerItems((items) => [...items, item])}
                />
                {ledgerItems.map((item, index) => (
                  <RequisitionLedgerItemRow
                    key={`${item.ledger_id}-${index}-${currencyChanged}`}
                    item={item}
                    index={index}
                    ledgers={itemLedgers}
                    units={units}
                    currencyId={Number(currencyId)}
                    onChange={(updated) =>
                      setLedgerItems((items) =>
                        items.map((current, i) => (i === index ? updated : current))
                      )
                    }
                    onRemove={() => setLedgerItems((items) => items.filter((_, i) => i !== index))}
                  />
                ))}
              </View>
            ) : null}

            <TextField
              control={control}
              name="remarks"
              label={t.common.remarks}
              icon="text"
              multiline
              numberOfLines={2}
            />
          </KeyboardAwareScrollView>

          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button mode="outlined" onPress={onDismiss}>
              {t.form.cancel}
            </Button>
            {isPurchase && !onLastPurchaseTab ? (
              <Button mode="outlined" onPress={() => setActiveTab('costs')}>
                {t.form.next}
              </Button>
            ) : (
              <>
                {onLastPurchaseTab ? (
                  <Button mode="outlined" onPress={() => setActiveTab('products')}>
                    {t.form.prev}
                  </Button>
                ) : null}
                <Button
                  mode="contained"
                  loading={mutation.isPending}
                  disabled={mutation.isPending}
                  onPress={() => requestSave('suspended')}
                >
                  {t.form.suspend}
                </Button>
                <Button
                  mode="contained"
                  buttonColor={palette.success}
                  loading={mutation.isPending}
                  disabled={mutation.isPending}
                  onPress={() => requestSave('submitted')}
                >
                  {t.form.submit}
                </Button>
              </>
            )}
          </View>
        </SafeAreaView>

        <Dialog visible={!!pendingSubmit} onDismiss={() => setPendingSubmit(null)}>
          <Dialog.Title>{t.form.unsavedChanges}</Dialog.Title>
          <Dialog.Content>
            <Text>{t.form.lastItemNotAdded}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => void addAndSubmit()}>{t.form.addAndSubmit}</Button>
            <Button
              textColor={palette.secondary}
              onPress={() => {
                const submitType = pendingSubmit!;
                setPendingSubmit(null);
                void save(submitType);
              }}
            >
              {t.form.submitWithoutAdd}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 6, paddingBottom: 32 },
  hint: { marginTop: -4, marginBottom: 4 },
  tabs: { marginTop: 12 },
  items: { gap: 10, marginTop: 8 },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
  },
});
