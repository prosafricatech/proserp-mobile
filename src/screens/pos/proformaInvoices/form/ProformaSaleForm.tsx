import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { useForm, useWatch, type Path, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import {
  ActivityIndicator,
  Checkbox,
  Divider,
  IconButton,
  ProgressBar,
  Switch,
  Text,
  TextInput,
} from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../api/client';
import { stakeholdersApi } from '../../../../api/modules/masters/stakeholders/services';
import type { Counter, CounterLedger } from '../../../../api/modules/pos/counter/types';
import type {
  Proforma,
  ProformaItemProduct,
  ProductStoreBalances,
} from '../../../../api/modules/pos/proformas/types';
import { posSalesApi } from '../../../../api/modules/pos/sales/services';
import { productsApi } from '../../../../api/modules/procurement/products/services';
import { useAuth } from '../../../../auth/AuthProvider';
import FormDialog from '../../../../components/common/FormDialog';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../components/common/ScreenState';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import NumberInput from '../../../../components/form/NumberInput';
import { SelectInput, type SelectOption } from '../../../../components/form/SelectField';
import TextField from '../../../../components/form/TextField';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { useCurrencies } from '../../../masters/currencies/currencyQueries';
import FreeSoloField from '../../../procurement/products/FreeSoloField';
import { useSalesOutlet } from '../../outlet/OutletProvider';
import ProductThumbnail from '../ProductThumbnail';
import {
  currencyLabel,
  proformaKeys,
  stakeholderLabel,
  useCustomerOptions,
  useOrganizationId,
  useProformaDetails,
  useSalesPeople,
} from '../proformaQueries';

const s = dictionary.pos.forms.proformaInvoices.saleForm;
const sv = s.validation;
const tips = dictionary.tooltips;
const extra = dictionary.posExtra.proformas;

type Store = { id: number; name: string };

// One sale line as web's items effect leaves it, plus what the store picker adds.
type SaleLine = {
  product_id: number;
  quantity: number;
  rate: number;
  store?: Store | null;
  store_id?: number | null;
  available_balance?: number;
};

// Web ProformaSaleForm's react-hook-form values (posted as they are).
type SaleValues = {
  transaction_date: string | null;
  sales_outlet_counter_id: number | string | null;
  currency_id: number | null;
  exchange_rate: number | null;
  vat_registered: boolean;
  vat_percentage?: number;
  stakeholder_id: number | null;
  payment_method: string;
  reference: string;
  remarks?: string | null;
  instant_sale: boolean;
  submitType: 'complete';
  items: SaleLine[];
  debit_ledger_id?: number | null;
  sales_person?: string | null;
};

// Fields a backend validation error can be shown under.
const FORM_FIELDS = new Set<string>([
  'transaction_date',
  'sales_outlet_counter_id',
  'currency_id',
  'exchange_rate',
  'stakeholder_id',
  'payment_method',
  'debit_ledger_id',
  'reference',
  'remarks',
  'sales_person',
]);
const LINE_FIELD = /^items\.\d+\.(quantity|store_id)$/;

// Same rules as web ProformaSaleForm's validationSchema; instant_sale comes in as context.
const schema = yup.object({
  sales_outlet_counter_id: yup
    .number()
    .required(sv.salesOutletRequired)
    .typeError(sv.salesOutletRequired),
  currency_id: yup
    .number()
    .positive(sv.currencyRequired)
    .required(sv.currencyRequired)
    .typeError(sv.currencyRequired),
  transaction_date: yup.string().required(sv.salesDateRequired).typeError(sv.salesDateRequired),
  payment_method: yup.string().required(sv.paymentMethodRequired),
  debit_ledger_id: yup
    .number()
    .required(sv.debitAccountRequired)
    .typeError(sv.debitAccountRequired),
  items: yup.array().of(
    yup.object().shape({
      // WEB-QUIRK: the store rule always passes. An instant sale still needs a store on every
      // line, because the balance check below compares with a balance only a store fills in.
      store_id: yup
        .number()
        .nullable()
        .test('required-if-instant', sv.storeRequired, () => true)
        .typeError(sv.storeRequired),
      quantity: yup
        .number()
        .required(sv.quantityRequired)
        .positive(sv.quantityPositive)
        .typeError(sv.quantityRequired)
        .test('maxQuantity', sv.quantityExceedsBalance, function (value) {
          const { instant_sale } = (this.options.context ?? {}) as { instant_sale?: boolean };
          if (!instant_sale) return true;
          // Web: value <= available_balance, false while the balance is unknown.
          return Number(value) <= Number((this.parent as SaleLine).available_balance);
        }),
    })
  ),
});

const backendMessage = (error: unknown) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message;

type Props = {
  proforma: Proforma;
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo pos/proformaInvoices/form/ProformaSaleForm.jsx (with the SaleProforma
// wrapper of ProformaItemAction): loads the proforma's details and the sales people, then the
// form that turns the proforma into a counter sale.
export default function ProformaSaleForm({ proforma, onClose, onNotice }: Props) {
  const detailsQuery = useProformaDetails(proforma.id);
  const salesPeopleQuery = useSalesPeople();
  const details = detailsQuery.data;

  if (!details || salesPeopleQuery.isPending) {
    const failed = detailsQuery.isError;
    return (
      <FullScreenDialog
        title={format(s.title, { name: proforma.proformaNo ?? '' })}
        closeLabel={s.buttons.cancel}
        onDismiss={onClose}
        loading={!failed}
      >
        {failed ? (
          <ErrorState error={detailsQuery.error} onRetry={() => void detailsQuery.refetch()} />
        ) : null}
      </FullScreenDialog>
    );
  }

  return (
    <SaleFormBody
      proforma={details}
      salesPeople={salesPeopleQuery.data ?? []}
      onClose={onClose}
      onNotice={onNotice}
    />
  );
}

type BodyProps = {
  proforma: Proforma;
  salesPeople: string[];
  onClose: () => void;
  onNotice: (message: string) => void;
};

function SaleFormBody({ proforma, salesPeople, onClose, onNotice }: BodyProps) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const organizationId = useOrganizationId();
  const queryClient = useQueryClient();
  // Read here, in the screen tree: the dialog's Portal content can't reach the OutletProvider.
  const { activeOutlet } = useSalesOutlet();
  const customers = useCustomerOptions();
  const currencies = useCurrencies();
  const proformaItems = useMemo(() => proforma.items ?? [], [proforma.items]);
  const counters = useMemo<Counter[]>(() => activeOutlet?.counters ?? [], [activeOutlet]);
  const stores = useMemo<Store[]>(() => activeOutlet?.stores ?? [], [activeOutlet]);

  // ---------- State ----------
  const [instantSale, setInstantSale] = useState(true);
  // Web selects the outlet's first counter when the form opens.
  const [selectedCounter, setSelectedCounter] = useState<Counter | null>(counters[0] ?? null);
  const [debitLedger, setDebitLedger] = useState<CounterLedger | null>(null);
  const [retrieving, setRetrieving] = useState<Record<number, boolean>>({});
  const [notice, setNotice] = useState('');
  const counterLedgers = selectedCounter?.ledgers ?? [];

  // Web defaultValues, with the lines web's items effect leaves.
  const [defaultValues] = useState<SaleValues>(() => ({
    transaction_date: dayjs().toISOString(),
    sales_outlet_counter_id: counters[0]?.id || null,
    currency_id: proforma.currency_id ? proforma.currency_id : 1,
    exchange_rate: proforma.exchange_rate ? proforma.exchange_rate : 1,
    vat_registered: !!organization?.settings?.vat_registered,
    vat_percentage: proforma.vat_percentage,
    stakeholder_id: proforma.stakeholder?.id ? Number(proforma.stakeholder.id) : null,
    payment_method: 'instant',
    reference: proforma.reference || '',
    remarks: proforma.remarks,
    instant_sale: true,
    submitType: 'complete',
    // WEB-QUIRK: web's items effect rebuilds each line as { product_id, quantity, rate }, so
    // available_balance stays unset until a store is picked.
    items: proformaItems.map((item) => ({
      product_id: item.product?.id ? item.product.id : item.product_id,
      quantity: item.quantity,
      rate: item.rate,
    })),
  }));

  const {
    control,
    setValue,
    setError,
    getValues,
    clearErrors,
    handleSubmit,
    formState: { errors },
  } = useForm<SaleValues>({
    resolver: yupResolver(schema) as unknown as Resolver<SaleValues>,
    defaultValues,
    context: { instant_sale: instantSale },
  });
  const [transactionDate, currencyId, exchangeRate, clientId, paymentMethod, vatRegistered] =
    useWatch({
      control,
      name: [
        'transaction_date',
        'currency_id',
        'exchange_rate',
        'stakeholder_id',
        'payment_method',
        'vat_registered',
      ],
    });
  const vatValue = useWatch({ control, name: 'vat_percentage' });
  const lines = useWatch({ control, name: 'items' });

  // ---------- Totals ----------
  // WEB-QUIRK: the totals come from the proforma's lines, not the quantities edited here, and
  // VAT is charged on the whole total (VAT-exempt products included).
  const totalAmount = proformaItems.reduce((sum, item) => sum + item.rate * item.quantity, 0);
  // WEB-QUIRK: parseFloat, so a proforma without a VAT rate shows NaN.
  const vatPercentage = parseFloat(String(vatValue));

  // ---------- Options ----------
  // Web stakeholderServices.getLedgers({ type: 'all' }) for the client.
  const ledgersQuery = useQuery({
    queryKey: proformaKeys.receivableLedgers(organizationId, clientId),
    queryFn: () => stakeholdersApi.ledgers({ stakeholder_id: clientId as number, type: 'all' }),
    enabled: !!clientId,
  });

  const currencyOptions = useMemo<SelectOption[]>(
    () =>
      currencies.map((currency) => ({
        value: String(currency.id),
        label: currencyLabel(currency),
      })),
    [currencies]
  );
  const customerOptions = useMemo<SelectOption[]>(() => {
    const list = [...customers];
    const current = proforma.stakeholder;
    if (current && !list.some((customer) => String(customer.id) === String(current.id))) {
      list.push(current);
    }
    return list.map((customer) => ({
      value: String(customer.id),
      label: stakeholderLabel(customer),
    }));
  }, [customers, proforma.stakeholder]);
  const counterOptions = counters.map((counter) => ({
    value: String(counter.id),
    label: counter.name || '',
  }));
  const paymentMethodOptions: SelectOption[] = [
    { value: 'instant', label: s.paymentMethods.instant },
    ...(clientId ? [{ value: 'on_account', label: s.paymentMethods.onAccount }] : []),
  ];
  const ledgers: { id: number; name: string }[] =
    paymentMethod === 'instant' ? counterLedgers : (ledgersQuery.data ?? []);
  // Web's Autocomplete keeps showing the chosen account even when the list changes under it.
  const accountOptions: SelectOption[] = [
    ...ledgers,
    ...(debitLedger && !ledgers.some((ledger) => ledger.id === debitLedger.id)
      ? [debitLedger]
      : []),
  ].map((ledger) => ({ value: String(ledger.id), label: ledger.name }));
  const storeOptions = stores.map((store) => ({ value: String(store.id), label: store.name }));

  // ---------- Checkout ----------
  const addSale = useMutation({
    mutationFn: (values: SaleValues) =>
      posSalesApi.create(values as unknown as Record<string, unknown>),
    onSuccess: (data) => {
      onClose();
      onNotice(data?.message || extra.messages.saleCreated);
      void queryClient.invalidateQueries({ queryKey: proformaKeys.list(organizationId) });
      // Web refreshes only the proformas; the new sale also belongs on the counter's list.
      void queryClient.invalidateQueries({ queryKey: proformaKeys.counterSales(organizationId) });
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) => {
        if (FORM_FIELDS.has(field) || LINE_FIELD.test(field)) {
          setError(field as Path<SaleValues>, { type: 'server', message });
        }
      });
      setNotice(backendMessage(error) || getErrorMessage(error));
    },
  });

  const checkout = () => void handleSubmit((values) => addSale.mutate(values))();

  // ---------- Handlers ----------
  const changeCurrency = (option: SelectOption) => {
    const currency = currencies.find((candidate) => String(candidate.id) === option.value);
    if (!currency) return;
    setValue('currency_id', Number(currency.id), { shouldDirty: true, shouldValidate: true });
    clearErrors('exchange_rate');
    setValue('exchange_rate', currency.exchangeRate ? currency.exchangeRate : 1);
  };

  const changeClient = (id: number | null) =>
    // WEB-QUIRK: the chosen account stays when the client changes.
    setValue('stakeholder_id', id, { shouldValidate: true, shouldDirty: true });

  const changeCounter = (option: SelectOption) => {
    const counter = counters.find((candidate) => String(candidate.id) === option.value) ?? null;
    setSelectedCounter(counter);
    setDebitLedger(null);
    setValue('sales_outlet_counter_id', counter ? counter.id : null, {
      shouldDirty: true,
      shouldValidate: true,
    });
    setValue('debit_ledger_id', null, { shouldDirty: true, shouldValidate: true });
  };

  const changePaymentMethod = (option: SelectOption) => {
    setValue('payment_method', option.value);
    setDebitLedger(null);
    setValue('debit_ledger_id', null);
  };

  const changeAccount = (option: SelectOption) => {
    const ledger =
      [...ledgers, ...(debitLedger ? [debitLedger] : [])].find(
        (candidate) => String(candidate.id) === option.value
      ) ?? null;
    if (!ledger) return;
    setValue('debit_ledger_id', ledger.id, { shouldDirty: true, shouldValidate: true });
    setDebitLedger(ledger);
  };

  const toggleVat = () =>
    setValue('vat_percentage', vatPercentage ? 0 : organization?.settings?.vat_percentage, {
      shouldDirty: true,
      shouldValidate: true,
    });

  const toggleInstantSale = (checked: boolean) => {
    setInstantSale(checked);
    setValue('instant_sale', checked, { shouldDirty: true, shouldValidate: true });
  };

  // Web retrieveBalances: the store's balance for the outlet's cost center.
  const retrieveBalances = async (
    product: ProformaItemProduct | undefined,
    storeId: number,
    index: number
  ) => {
    if (!product) {
      setValue(`items.${index}.available_balance`, 0);
      return;
    }
    setRetrieving((current) => ({ ...current, [index]: true }));
    try {
      const balances = (await productsApi.storeBalances({
        as_at: getValues('transaction_date'),
        productId: product.id,
        storeIds: [storeId],
        costCenterId: activeOutlet?.cost_center?.id,
        sales_outlet_id: activeOutlet?.id,
      })) as ProductStoreBalances;
      setValue(
        `items.${index}.available_balance`,
        balances?.stock_balances?.find(
          (balance) =>
            balance.store_id === storeId && balance.cost_center_id === activeOutlet?.cost_center?.id
        )?.balance || 0
      );
    } catch (error) {
      // Web keeps its progress bar after a failed lookup; mobile says why and lets the user retry.
      setNotice(getErrorMessage(error));
    } finally {
      setRetrieving((current) => ({ ...current, [index]: false }));
    }
  };

  const pickStore = (index: number, option: SelectOption) => {
    const store = stores.find((candidate) => String(candidate.id) === option.value);
    if (!store) return;
    setValue(`items.${index}.store`, store);
    setValue(`items.${index}.store_id`, store.id, { shouldValidate: true, shouldDirty: true });
    void retrieveBalances(proformaItems[index]?.product, store.id, index);
  };

  // ---------- Render ----------
  return (
    <FormDialog
      title={format(s.title, { name: proforma.proformaNo ?? '' })}
      cancelLabel={s.buttons.cancel}
      submitLabel={s.buttons.checkout}
      submitting={addSale.isPending}
      errorMessage={notice}
      onErrorDismiss={() => setNotice('')}
      onDismiss={onClose}
      onSubmit={checkout}
    >
      <View style={styles.fields}>
        <DateTimeInput
          label={s.labels.transactionDate}
          value={transactionDate}
          minDate={organization?.recording_start_date}
          error={errors.transaction_date?.message}
          onChange={(value) =>
            setValue('transaction_date', value, { shouldValidate: true, shouldDirty: true })
          }
        />

        <SelectInput
          label={extra.form.currency}
          options={currencyOptions}
          value={currencyId ? String(currencyId) : ''}
          error={errors.currency_id?.message}
          onChange={changeCurrency}
        />

        {Number(currencyId) > 1 ? (
          <NumberInput
            label={s.labels.exchangeRate}
            value={exchangeRate}
            error={errors.exchange_rate?.message}
            onChange={(value) =>
              // WEB-QUIRK: an emptied exchange rate is sent as null.
              setValue('exchange_rate', value, { shouldValidate: true, shouldDirty: true })
            }
          />
        ) : null}

        <View style={styles.selectRow}>
          <View style={styles.flex}>
            <SelectInput
              label={s.labels.client}
              options={customerOptions}
              value={clientId ? String(clientId) : ''}
              error={errors.stakeholder_id?.message}
              onChange={(option) => changeClient(Number(option.value))}
            />
          </View>
          {clientId ? (
            <IconButton
              icon="close"
              accessibilityLabel={extra.saleForm.clearClient}
              onPress={() => changeClient(null)}
            />
          ) : null}
        </View>

        <TextField control={control} name="reference" label={s.labels.reference} />

        <SelectInput
          label={s.labels.saleCounter}
          options={counterOptions}
          value={selectedCounter ? String(selectedCounter.id) : ''}
          error={errors.sales_outlet_counter_id?.message}
          onChange={changeCounter}
        />

        <SelectInput
          label={s.labels.paymentMethod}
          options={paymentMethodOptions}
          value={paymentMethod}
          error={errors.payment_method?.message}
          onChange={changePaymentMethod}
        />

        {ledgersQuery.isPending ? (
          // WEB-QUIRK: web shows its progress bar instead of the account picker while the
          // client's accounts are pending, which is always the case without a client.
          <View style={styles.pending}>
            <Text style={[styles.label, { color: palette.textSecondary }]}>{s.labels.account}</Text>
            <ProgressBar indeterminate color={palette.primary} />
          </View>
        ) : (
          <SelectInput
            label={s.labels.account}
            options={accountOptions}
            value={debitLedger ? String(debitLedger.id) : ''}
            error={errors.debit_ledger_id?.message}
            onChange={changeAccount}
          />
        )}

        <TextField control={control} name="remarks" label={s.labels.remarks} multiline />

        <FreeSoloField
          control={control}
          name="sales_person"
          label={s.labels.salesPerson}
          options={salesPeople}
        />
      </View>

      <View
        style={[styles.summary, { borderColor: palette.divider, backgroundColor: palette.paper }]}
      >
        <Text variant="titleMedium" style={[styles.center, { color: palette.textPrimary }]}>
          {s.labels.summary}
        </Text>
        <Divider />
        <View style={styles.summaryLine}>
          <Text style={{ color: palette.textSecondary }}>{`${s.labels.total}:`}</Text>
          <Text style={[styles.amount, { color: palette.textPrimary }]}>
            {totalAmount.toLocaleString('en-US')}
          </Text>
        </View>
        {vatRegistered ? (
          <>
            <View style={styles.summaryLine}>
              <Checkbox.Item
                label={`${s.labels.vat}:`}
                status={vatPercentage ? 'checked' : 'unchecked'}
                position="trailing"
                style={styles.checkbox}
                labelStyle={{ color: palette.textSecondary }}
                onPress={toggleVat}
              />
              <Text style={[styles.amount, { color: palette.textPrimary }]}>
                {((totalAmount * vatPercentage) / 100).toLocaleString('en-US')}
              </Text>
            </View>
            <View style={styles.summaryLine}>
              <Text style={{ color: palette.textSecondary }}>{`${s.labels.grandTotal}:`}</Text>
              <Text style={[styles.amount, { color: palette.textPrimary }]}>
                {((totalAmount * (100 + vatPercentage)) / 100).toLocaleString('en-US')}
              </Text>
            </View>
          </>
        ) : null}
        {clientId !== null ? (
          <>
            <Divider />
            <View style={styles.summaryLine}>
              <Text style={{ color: palette.textSecondary }}>{`${s.labels.instantSale}:`}</Text>
              <Switch
                value={instantSale}
                accessibilityLabel={s.labels.instantSale}
                onValueChange={toggleInstantSale}
              />
            </View>
          </>
        ) : null}
      </View>

      {proformaItems.map((item, index) => {
        const line = lines?.[index];
        const lineErrors = errors.items?.[index];
        const unit = item.measurement_unit?.symbol;
        return (
          <View key={item.id ?? index} style={styles.item}>
            <Divider />
            <View style={styles.itemHead}>
              <Text style={{ color: palette.textPrimary }}>{`${index + 1}.`}</Text>
              <ProductThumbnail
                uri={item.product?.main_photo?.full_path}
                name={item.product?.name}
              />
              <Text
                accessibilityHint={tips.product}
                style={[styles.productName, { color: palette.textPrimary }]}
              >
                {item.product?.name}
              </Text>
              {/* Web shows the unit before the quantity. */}
              <Text accessibilityHint={tips.quantity} style={{ color: palette.textPrimary }}>
                {`${unit ?? ''} ${item.quantity}`.trim()}
              </Text>
            </View>

            {instantSale ? (
              <>
                <SelectInput
                  label={s.labels.store}
                  options={storeOptions}
                  value={line?.store_id ? String(line.store_id) : ''}
                  error={lineErrors?.store_id?.message}
                  onChange={(option) => pickStore(index, option)}
                />
                {line?.store_id ? (
                  retrieving[index] ? (
                    <ActivityIndicator style={styles.retrieving} />
                  ) : (
                    <TextInput
                      mode="outlined"
                      dense
                      label={s.labels.availableBalance}
                      value={
                        line.available_balance === undefined ? '' : String(line.available_balance)
                      }
                      editable={false}
                      outlineStyle={styles.outline}
                      outlineColor={palette.divider}
                      style={{ backgroundColor: palette.paper }}
                      right={item.product && unit ? <TextInput.Affix text={unit} /> : undefined}
                    />
                  )
                ) : null}
              </>
            ) : null}

            <View style={styles.amountRow}>
              <NumberInput
                label={s.labels.quantity}
                value={line?.quantity}
                error={lineErrors?.quantity?.message}
                onChange={(value) =>
                  setValue(`items.${index}.quantity`, value ?? 0, {
                    shouldValidate: true,
                    shouldDirty: true,
                  })
                }
              />
              <View style={styles.flex}>
                <TextInput
                  mode="outlined"
                  dense
                  label={s.labels.price}
                  value={line?.rate?.toLocaleString('en-US') ?? ''}
                  editable={false}
                  outlineStyle={styles.outline}
                  outlineColor={palette.divider}
                  style={{ backgroundColor: palette.paper }}
                />
              </View>
            </View>
          </View>
        );
      })}
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  fields: { gap: 4, marginBottom: 12 },
  selectRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  pending: { paddingVertical: 8, marginBottom: 12 },
  summary: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 6, marginBottom: 12 },
  center: { textAlign: 'center', fontFamily: fonts.semiBold },
  summaryLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  amount: { fontFamily: fonts.semiBold },
  checkbox: { paddingHorizontal: 0, paddingVertical: 0 },
  item: { gap: 6, paddingBottom: 8 },
  itemHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 8 },
  productName: { flex: 1, fontFamily: fonts.medium },
  retrieving: { marginVertical: 8 },
  amountRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  outline: { borderRadius: 10 },
});
