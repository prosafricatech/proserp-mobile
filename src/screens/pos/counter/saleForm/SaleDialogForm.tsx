import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Dialog, IconButton, Portal, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../api/client';
import type { Currency, Stakeholder } from '../../../../api/modules/masters/types';
import {
  posAssetBookingsApi,
  type AssetBookingPayload,
  type BookableAsset,
} from '../../../../api/modules/pos/assetBookings/services';
import type { Counter, UserOutlet } from '../../../../api/modules/pos/counter/types';
import { posSalesApi } from '../../../../api/modules/pos/sales/services';
import type { SalesOrder } from '../../../../api/modules/pos/sales/types';
import { useAuth } from '../../../../auth/AuthProvider';
import { ErrorState, Loading } from '../../../../components/common/ScreenState';
import { MODULE_SETTINGS } from '../../../../constants/moduleSettings';
import { MODULES } from '../../../../constants/modules';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { useCurrencies } from '../../../masters/currencies/currencyQueries';
import { useProductOptions } from '../../../procurement/shared/useProcurementOptions';
import { useCounter } from '../CounterProvider';
import { useSaleDetails } from '../counterQueries';
import AssetBookingQuickAddForm from './AssetBookingQuickAddForm';
import ProductsSaleSummary from './ProductsSaleSummary';
import SaleFormShell from './SaleFormShell';
import SaleItemForm, { type SaleItemFormHandle } from './SaleItemForm';
import SaleItemRow, { type SaleItemRowHandle } from './SaleItemRow';
import SaleTopInformation, { type StakeholderChoice } from './SaleTopInformation';
import { useReceivableLedgers } from './saleFormQueries';
import {
  saleFormKeys,
  type EditableSale,
  type LastPriceContext,
  type LedgerOption,
  type PaymentMethod,
  type PendingBooking,
  type SaleErrorKey,
  type SaleErrors,
  type SaleHeader,
  type SaleLine,
  type SaleProduct,
  type SubmitType,
} from './saleFormTypes';

const t = dictionary.pos.forms.counter.saleDialog;
const tips = dictionary.tooltips;
const extra = dictionary.posExtra.saleForm;

const NO_PRODUCTS: SaleProduct[] = [];
const NO_LEDGERS: LedgerOption[] = [];

type Props = {
  // A sale to edit; a new sale when absent.
  sale?: SalesOrder;
  onClose: () => void;
  // The success message (web's snackbar), shown by the screen once the dialog has closed.
  onNotice?: (message: string) => void;
};

type DialogContext = {
  activeCounter: Counter | null;
  outlet: UserOutlet | null;
  onClose: () => void;
  onNotice?: (message: string) => void;
};

// Port of live-repo pos/counter/saleForm/SaleDialogForm.jsx: the sale create/edit form.
// useCounter() is read here, in the screen tree: the dialog itself renders in a Portal, outside
// CounterProvider, so the counter and outlet travel down as props.
export function SaleDialogForm({ sale, onClose, onNotice }: Props) {
  const { activeCounter, outlet } = useCounter();
  const context: DialogContext = { activeCounter, outlet, onClose, onNotice };

  if (sale?.id) return <EditSale saleId={sale.id} saleNo={sale.saleNo} {...context} />;
  return <SaleForm sale={null} {...context} />;
}

// Web CounterSalesListItemAction EditSales: the form opens on the sale's latest details.
function EditSale({
  saleId,
  saleNo,
  ...context
}: DialogContext & { saleId: number; saleNo: string }) {
  const query = useSaleDetails(saleId);

  if (query.isFetchedAfterMount && query.data) {
    return <SaleForm sale={query.data as EditableSale} {...context} />;
  }
  return (
    <SaleFormShell
      title={format(t.title.edit, { saleNo })}
      closeLabel={tips.close}
      onDismiss={context.onClose}
      placeholder={
        query.isError && !query.isFetching ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : (
          <Loading />
        )
      }
    />
  );
}

// ---------- validation (web validationSchema) ----------
function saleSchema() {
  const v = t.validation;
  return yup.object({
    sales_outlet_counter_id: yup
      .number()
      .required(v.salesOutletRequired)
      .typeError(v.salesOutletRequired),
    currency_id: yup
      .number()
      .positive(v.currencyRequired)
      .required(v.currencyRequired)
      .typeError(v.currencyRequired),
    transaction_date: yup.string().required(v.salesDateRequired).typeError(v.salesDateRequired),
    payment_method: yup.string().required(v.paymentMethodRequired),
    submitType: yup
      .string()
      .required(v.submitTypeRequired)
      .oneOf(['complete', 'pending'], v.submitTypeInvalid),
    debit_ledger_id: yup
      .number()
      .nullable()
      .when('submitType', {
        is: (value: string) => value === 'complete',
        then: (schema) => schema.required(v.debitAccountRequired).typeError(v.debitAccountRequired),
        otherwise: (schema) => schema.nullable(),
      }),
    items: yup
      .array()
      .min(1, v.itemMin)
      .of(
        yup.object({
          product_id: yup.number().required(v.productRequired).positive(v.productRequired),
          quantity: yup.number().required(v.quantityRequired).positive(v.quantityRequired),
          rate: yup.number().required(v.priceRequired).positive(v.priceRequired),
        })
      )
      .required(v.itemMin),
  });
}

type SaleValidation = { errors: SaleErrors; lineErrors: string[] };

// First error of each field, like react-hook-form. Web never displays the per-line errors;
// here they are listed by line so a blocked Checkout says why.
function validateSale(values: Record<string, unknown>, items: SaleLine[]): SaleValidation {
  try {
    saleSchema().validateSync(values, { abortEarly: false });
    return { errors: {}, lineErrors: [] };
  } catch (error) {
    if (!(error instanceof yup.ValidationError)) throw error;
    const errors: SaleErrors = {};
    const lineErrors: string[] = [];
    const seen = new Set<string>();
    (error.inner.length > 0 ? error.inner : [error]).forEach((entry) => {
      const path = entry.path ?? '';
      if (seen.has(path)) return;
      seen.add(path);
      const line = /^items\[(\d+)\]/.exec(path);
      if (line) {
        const index = Number(line[1]);
        lineErrors.push(`${index + 1}. ${items[index]?.product?.name ?? ''} — ${entry.message}`);
      } else {
        errors[path as SaleErrorKey] = entry.message;
      }
    });
    return { errors, lineErrors };
  }
}

// Fields whose errors SaleTopInformation shows (the read-only ones show none).
const shownHeaderFields = (majorInfoOnly: boolean): SaleErrorKey[] =>
  majorInfoOnly
    ? ['exchange_rate', 'reference', 'sales_person', 'remarks']
    : [
        'transaction_date',
        'currency_id',
        'exchange_rate',
        'stakeholder_id',
        'reference',
        'payment_method',
        'debit_ledger_id',
        'sales_person',
        'remarks',
      ];

function SaleForm({
  sale,
  activeCounter,
  outlet,
  onClose,
  onNotice,
}: DialogContext & { sale: EditableSale | null }) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const {
    authOrganization,
    checkOrganizationPermission,
    organizationHasSubscribed,
    moduleSetting,
  } = useAuth();
  const organization = authOrganization?.organization;
  const organizationId = organization?.id;
  const saleId = sale?.id;
  // Web CurrencySelectProvider (CounterSalesList wraps the counter in it).
  const currencies = useCurrencies();
  const { data: productData } = useProductOptions();
  const productOptions = (productData as SaleProduct[] | undefined) ?? NO_PRODUCTS;
  const vatRegistered = !!organization?.settings?.vat_registered;
  // Asset bookings attach only to new sales of a real client.
  const bookingsSubscribed = organizationHasSubscribed(MODULES.ASSET_BOOKINGS);

  // ---------- web react-hook-form default values, worked out once when the dialog opens ----------
  const [locks] = useState(() => {
    if (!sale) return { majorInfoOnly: false, itemsLocked: false };
    return {
      // WEB-QUIRK: the back-date lock compares the raw date strings, and web's extra status
      // condition (`status !== 'Pending' || status !== 'Ordered'`) is always true.
      majorInfoOnly:
        !!sale.is_invoiced ||
        !!sale.has_delivery_notes ||
        !!sale.has_receipts ||
        (!checkOrganizationPermission(PERMISSIONS.SALES_BACKDATE) &&
          sale.transaction_date < dayjs().startOf('day').toISOString()),
      // After a deposit receipt the items stay editable only with Sales: Modify After Receipt.
      itemsLocked:
        !!sale.is_invoiced ||
        !!sale.has_delivery_notes ||
        (!!sale.has_receipts &&
          !checkOrganizationPermission(PERMISSIONS.SALES_MODIFY_AFTER_RECEIPT)),
    };
  });
  const { majorInfoOnly, itemsLocked } = locks;

  const [header, setHeader] = useState<SaleHeader>(() => ({
    transaction_date: (sale ? dayjs(sale.transaction_date) : dayjs()).toISOString(),
    // WEB-QUIRK: currency 1 is taken to be the base currency.
    currency_id: sale?.currency_id ? sale.currency_id : 1,
    currency: sale?.currency ? sale.currency : undefined,
    exchange_rate: sale?.exchange_rate ? sale.exchange_rate : 1,
    stakeholder_id: sale?.stakeholder?.id ? Number(sale.stakeholder.id) : null,
    reference: sale ? sale.reference : null,
    payment_method: sale && sale.payment_method === 'On Account' ? 'on_account' : 'instant',
    debit_ledger_id: sale?.debit_ledger?.id ? sale.debit_ledger.id : null,
    sales_person: sale?.sales_person,
    remarks: sale ? sale.remarks : null,
    vat_percentage: sale
      ? sale.vat_percentage
      : moduleSetting(MODULE_SETTINGS.POS_DEFAULT_VAT_INCLUSIVE)
        ? !!organization?.settings?.vat_registered && organization.settings.vat_percentage
        : 0,
    submitType: 'complete',
    instant_sale: sale ? !!sale.is_instant_sale : true,
  }));

  // A saved line keeps the store its stock left from.
  const [items, setItems] = useState<SaleLine[]>(() =>
    ((sale?.sale_items ?? []) as unknown as SaleLine[]).map((line) => ({
      ...line,
      store_id: line.inventory_movement?.store_id,
    }))
  );
  const [debitLedger, setDebitLedger] = useState<LedgerOption | null>(sale?.debit_ledger ?? null);
  const [stakeholderQuickAddDisplay, setStakeholderQuickAddDisplay] = useState(false);
  const [addedStakeholder, setAddedStakeholder] = useState<Stakeholder | null>(null);
  // The sale's own setting, but always on without a client.
  const [checkedForInstantSale, setCheckedForInstantSale] = useState(() =>
    sale?.stakeholder?.id ? !!sale.is_instant_sale : true
  );
  const [checkedForSuggestPrice, setCheckedForSuggestPrice] = useState(false);
  // Nothing is created until the sale saves, so an abandoned sale leaves no draft booking.
  const [showBookingQuickAdd, setShowBookingQuickAdd] = useState(false);
  const [pendingBooking, setPendingBooking] = useState<PendingBooking | null>(null);
  const [finalizingBooking, setFinalizingBooking] = useState(false);
  // An item form with unsaved input (web isDirty): Checkout asks before leaving it behind.
  const [showWarning, setShowWarning] = useState(false);
  const [clearFormKey, setClearFormKey] = useState(0);
  const [errors, setErrors] = useState<SaleErrors>({});
  const [lineErrors, setLineErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState('');

  const addFormRef = useRef<SaleItemFormHandle>(null);
  const rowHandles = useRef(new Map<number, SaleItemRowHandle>());
  const registerRow = useCallback((index: number, handle: SaleItemRowHandle | null) => {
    if (handle) rowHandles.current.set(index, handle);
    else rowHandles.current.delete(index);
  }, []);

  // ---------- queries ----------
  const { ledgers: receivableLedgers, isLoading: isLoadingReceivableLedgers } =
    useReceivableLedgers(header.stakeholder_id, !majorInfoOnly);

  const counterLedgers = activeCounter?.ledgers ?? NO_LEDGERS;
  const baseCurrency = currencies.find((currency) => currency.is_base === 1);
  const currency = header.currency !== undefined ? header.currency : baseCurrency;
  const lastPriceContext: LastPriceContext = {
    stakeholder_id: header.stakeholder_id,
    currency_id: header.currency_id,
    date: header.transaction_date,
  };

  // ---------- validation ----------
  const saleValues = (nextHeader: SaleHeader, nextItems: SaleLine[]) => ({
    ...nextHeader,
    sales_outlet_counter_id: activeCounter?.id,
    // ProductsSaleSummary copies each line's product id into the validated items.
    items: nextItems.map((line) => ({
      product_id: line?.product?.id ? line.product.id : line.product_id,
      quantity: line.quantity,
      rate: line.rate,
      store_id: line.store_id,
    })),
  });

  // Web's shouldValidate: re-check only the given fields.
  const revalidate = (fields: SaleErrorKey[], nextHeader: SaleHeader, cleared: SaleErrorKey[]) => {
    const result = validateSale(saleValues(nextHeader, items), items);
    setErrors((previous) => {
      const next = { ...previous };
      cleared.forEach((field) => delete next[field]);
      fields.forEach((field) => {
        if (result.errors[field]) next[field] = result.errors[field];
        else delete next[field];
      });
      return next;
    });
  };

  // Web handleSubmit. Errors of fields web never displays (the counter, the submit type and
  // fields hidden while only major info is editable) are shown as a notice.
  const checkSale = (nextHeader: SaleHeader, nextItems: SaleLine[]) => {
    const result = validateSale(saleValues(nextHeader, nextItems), nextItems);
    setErrors(result.errors);
    setLineErrors(result.lineErrors);
    const shown: SaleErrorKey[] = shownHeaderFields(majorInfoOnly);
    if (!itemsLocked) shown.push('items');
    const hidden = (Object.entries(result.errors) as [SaleErrorKey, string][])
      .filter(([field]) => !shown.includes(field))
      .map(([, message]) => message);
    if (itemsLocked) hidden.push(...result.lineErrors);
    if (hidden.length > 0) setNotice(hidden.join('\n'));
    return Object.keys(result.errors).length === 0 && result.lineErrors.length === 0;
  };

  // ---------- header changes (web setValue calls) ----------
  const changeHeader = (
    patch: Partial<SaleHeader>,
    validate: SaleErrorKey[] = [],
    cleared: SaleErrorKey[] = []
  ) => {
    const next = { ...header, ...patch };
    setHeader(next);
    if (validate.length > 0 || cleared.length > 0) revalidate(validate, next, cleared);
  };

  // Web's effect on stakeholder_id: without a client the sale is instant and recent prices are
  // off; another client keeps the suggestion only while it is switched on.
  const applyStakeholderChange = (nextId: number | null) => {
    if (nextId === header.stakeholder_id) return;
    if (!nextId || !checkedForSuggestPrice) {
      if (!nextId) setCheckedForInstantSale(true);
      setCheckedForSuggestPrice(false);
    }
  };

  const changeTopInformation = (patch: Partial<SaleHeader>) =>
    changeHeader(patch, 'transaction_date' in patch ? ['transaction_date'] : []);

  const changeCurrency = (picked: Currency) =>
    changeHeader(
      {
        currency_id: Number(picked.id),
        currency: picked,
        exchange_rate: picked.exchangeRate ? picked.exchangeRate : 1,
      },
      ['currency_id'],
      ['exchange_rate']
    );

  const changeStakeholder = (choice: StakeholderChoice) => {
    const nextId = choice.id === null ? null : Number(choice.id);
    const patch: Partial<SaleHeader> = { stakeholder_id: nextId, tin: choice.tin, vrn: choice.vrn };
    // WEB-QUIRK: a client clears the chosen account, Walk-in keeps it (and goes back to an
    // instant payment).
    if (choice.id !== null) {
      setDebitLedger(null);
      patch.debit_ledger_id = null;
    }
    if (!choice.id) patch.payment_method = 'instant';
    // WEB-QUIRK: the Instant Sale switch turns on, but the instant_sale value sent only follows
    // the switch itself.
    setCheckedForInstantSale(true);
    applyStakeholderChange(nextId);
    changeHeader(patch);
  };

  const changePaymentMethod = (payment_method: PaymentMethod) => {
    setDebitLedger(null);
    changeHeader({ payment_method, debit_ledger_id: null });
  };

  const changeDebitLedger = (ledger: LedgerOption) => {
    setDebitLedger(ledger);
    changeHeader({ debit_ledger_id: ledger.id }, ['debit_ledger_id']);
  };

  // WEB-QUIRK: opening the client quick add empties the client without resetting the payment
  // method or the account.
  const openStakeholderQuickAdd = () => {
    setStakeholderQuickAddDisplay(true);
    applyStakeholderChange(null);
    changeHeader({ stakeholder_id: null });
  };

  const stakeholderAdded = (stakeholder: Stakeholder) => {
    const nextId = Number(stakeholder.id);
    setAddedStakeholder(stakeholder);
    setStakeholderQuickAddDisplay(false);
    applyStakeholderChange(nextId);
    changeHeader({ stakeholder_id: nextId, tin: stakeholder.tin, vrn: stakeholder.vrn });
  };

  const changeInstantSale = (checked: boolean) => {
    setCheckedForInstantSale(checked);
    changeHeader({ instant_sale: checked });
  };

  const changeVat = (checked: boolean) =>
    changeHeader({ vat_percentage: checked ? organization?.settings?.vat_percentage : 0 });

  // ---------- cart lines ----------
  const appendLine = (line: SaleLine) => {
    setItems((current) => [...current, line]);
    setLineErrors([]);
  };

  // Web re-keys the add form after every added or edited line, clearing it.
  const addLine = (line: SaleLine) => {
    appendLine(line);
    setClearFormKey((key) => key + 1);
  };

  const editLine = (index: number, line: SaleLine) => {
    setItems((current) =>
      current.map((existing, position) => (position === index ? line : existing))
    );
    setLineErrors([]);
    setClearFormKey((key) => key + 1);
  };

  const removeLine = (index: number) => {
    setItems((current) => current.filter((_, position) => position !== index));
    setLineErrors([]);
  };

  const attachBooking = (payload: AssetBookingPayload, asset: BookableAsset) => {
    setPendingBooking({ payload, asset });
    setShowBookingQuickAdd(false);
    // Only with a rate: a line without a price would block Checkout and Suspend.
    const billingProduct = asset.billing_product_id
      ? productOptions.find((product) => product.id === asset.billing_product_id)
      : undefined;
    if (billingProduct && payload.rate) {
      appendLine({
        product: billingProduct,
        product_id: billingProduct.id,
        store_id: null,
        // WEB-QUIRK: web stores this description in English whatever the language.
        description: `Booking for ${asset.code}`,
        quantity: 1,
        rate: payload.rate,
        conversion_factor: 1,
        measurement_unit_id: billingProduct.measurement_unit_id,
        unit_symbol: billingProduct.unit_symbol,
        available_balance: 'N/A',
      });
    }
  };

  // ---------- save (web addSale / updateSale) ----------
  const saveSale = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      saleId ? posSalesApi.update({ ...payload, id: saleId }) : posSalesApi.create(payload),
    onSuccess: async (data) => {
      const messages: string[] = [];
      // The pending booking is created, confirmed and linked before the dialog closes, so the
      // sales list never shows the sale without it.
      if (!saleId && pendingBooking && data?.id) {
        setFinalizingBooking(true);
        try {
          const { booking } = await posAssetBookingsApi.create(pendingBooking.payload);
          await posAssetBookingsApi.confirm(booking);
          await posAssetBookingsApi.linkSale({ id: booking.id, sale_id: data.id });
          void queryClient.invalidateQueries({
            queryKey: saleFormKeys.assetBookings(organizationId),
          });
        } catch (bookingError) {
          messages.push(getErrorMessage(bookingError, t.messages.bookingFailed));
        } finally {
          setFinalizingBooking(false);
        }
      }

      void queryClient.invalidateQueries({ queryKey: saleFormKeys.counterSales(organizationId) });
      const savedId = saleId ?? data?.id;
      if (savedId) {
        void queryClient.invalidateQueries({
          queryKey: saleFormKeys.sale(organizationId, savedId),
        });
      }
      messages.push(data?.message || extra.messages.saved);
      onNotice?.(messages.join('\n'));
      onClose();
    },
    onError: (error) => {
      const shown = shownHeaderFields(majorInfoOnly) as string[];
      const fieldErrors = Object.fromEntries(
        Object.entries(getFieldErrors(error)).filter(([field]) => shown.includes(field))
      ) as SaleErrors;
      if (Object.keys(fieldErrors).length > 0) {
        setErrors((previous) => ({ ...previous, ...fieldErrors }));
      }
      setNotice(getErrorMessage(error));
    },
  });
  const saving = saveSale.isPending || finalizingBooking;

  const save = (nextHeader: SaleHeader, nextItems: SaleLine[]) =>
    saveSale.mutate({
      ...nextHeader,
      // Web's default is the base currency until another one is picked.
      currency: nextHeader.currency !== undefined ? nextHeader.currency : baseCurrency,
      vat_registered: vatRegistered,
      id: saleId ?? null,
      sales_outlet_counter_id: activeCounter?.id,
      major_info_only: majorInfoOnly,
      items_locked: itemsLocked,
      items: nextItems,
    });

  // Deviation (user decision, 2026-12-23): web keeps one isDirty flag that every item form sets,
  // so a row editor opened after typing a line clears it and the sale is saved without that
  // line, unasked. Mobile asks the add form and each open row editor.
  const hasUnaddedLine = () =>
    !!addFormRef.current?.isDirty() ||
    [...rowHandles.current.values()].some((row) => row.isDirty());

  // WEB-QUIRK: Suspend sets the submit type to 'pending' for good, so a later Checkout in the
  // same dialog also suspends; Checkout submits with the current submit type.
  const submit = (submitType: SubmitType) => {
    const nextHeader = submitType === header.submitType ? header : { ...header, submitType };
    if (nextHeader !== header) setHeader(nextHeader);
    if (!checkSale(nextHeader, items)) return;
    if (hasUnaddedLine()) {
      setShowWarning(true);
      return;
    }
    save(nextHeader, items);
  };

  // "Add and Submit": web sets submitItemForm, and every open item form submits; only a line
  // added by the add form saves the sale, so a row edit alone is not saved, and an untouched
  // add form shows "required" errors.
  // Deviation (user decision, 2026-12-23): mobile submits the forms that hold input and, when
  // they are all valid, saves the sale with the updated lines. The add form goes first and the
  // first form with errors stops the run: an edited row re-keys the add form, which would clear
  // its line and its errors.
  const addAndSubmit = () => {
    setShowWarning(false);
    let nextItems = items;
    let failed = false;
    if (addFormRef.current?.isDirty()) {
      const added = addFormRef.current.submit();
      if (added) nextItems = [...nextItems, added];
      else failed = true;
    }
    if (!failed) {
      for (const [index, row] of rowHandles.current) {
        if (!row.isDirty()) continue;
        const edited = row.submitOpenForm();
        if (!edited) {
          failed = true;
          break;
        }
        nextItems = nextItems.map((existing, position) => (position === index ? edited : existing));
      }
    }
    if (nextItems !== items) {
      setItems(nextItems);
      setLineErrors([]);
      setClearFormKey((key) => key + 1);
    }
    if (!failed && checkSale(header, nextItems)) save(header, nextItems);
  };

  const submitWithoutAdd = () => {
    if (checkSale(header, items)) save(header, items);
    setShowWarning(false);
    setClearFormKey((key) => key + 1);
  };

  const title = sale ? format(t.title.edit, { saleNo: sale.saleNo }) : t.title.new;

  return (
    <>
      <SaleFormShell
        title={title}
        closeLabel={tips.close}
        onDismiss={onClose}
        notice={notice}
        onNoticeDismiss={() => setNotice('')}
        footer={
          <>
            <Button onPress={onClose}>{t.buttons.cancel}</Button>
            {!stakeholderQuickAddDisplay ? (
              <>
                {!itemsLocked ? (
                  <Button
                    mode="contained"
                    loading={saving}
                    disabled={saving}
                    onPress={() => submit('pending')}
                  >
                    {t.buttons.suspend}
                  </Button>
                ) : null}
                {checkOrganizationPermission(PERMISSIONS.SALES_COMPLETE) ? (
                  <Button
                    mode="contained"
                    buttonColor={palette.success}
                    loading={saving}
                    disabled={saving}
                    onPress={() => submit(header.submitType)}
                  >
                    {t.buttons.checkout}
                  </Button>
                ) : null}
              </>
            ) : null}
          </>
        }
      >
        <SaleTopInformation
          sale={sale}
          header={header}
          errors={errors}
          majorInfoOnly={majorInfoOnly}
          currencies={currencies}
          addedStakeholder={addedStakeholder}
          stakeholderQuickAddDisplay={stakeholderQuickAddDisplay}
          counterLedgers={counterLedgers}
          receivableLedgers={receivableLedgers}
          isLoadingReceivableLedgers={isLoadingReceivableLedgers}
          debitLedger={debitLedger}
          onChange={changeTopInformation}
          onCurrencyChange={changeCurrency}
          onStakeholderChange={changeStakeholder}
          onPaymentMethodChange={changePaymentMethod}
          onDebitLedgerChange={changeDebitLedger}
          onQuickAddOpen={openStakeholderQuickAdd}
          onQuickAddCancel={() => setStakeholderQuickAddDisplay(false)}
          onStakeholderAdded={stakeholderAdded}
          onNotice={setNotice}
        />

        <ProductsSaleSummary
          items={items}
          vatPercentage={header.vat_percentage}
          vatRegistered={vatRegistered}
          majorInfoOnly={majorInfoOnly}
          currencyCode={currency?.code}
          instantSaleLocked={!!sale && !sale.is_instant_sale}
          showSaleSwitches={header.stakeholder_id !== null && !majorInfoOnly}
          checkedForInstantSale={checkedForInstantSale}
          onInstantSaleChange={changeInstantSale}
          checkedForSuggestPrice={checkedForSuggestPrice}
          onSuggestPriceChange={setCheckedForSuggestPrice}
          onVatChange={changeVat}
        />

        {bookingsSubscribed && !sale && header.stakeholder_id ? (
          <View style={styles.booking}>
            {pendingBooking ? (
              // WEB-QUIRK: removing the booking keeps the line it added.
              <Chip
                icon="calendar-month-outline"
                closeIcon="close"
                closeIconAccessibilityLabel={tips.close}
                onClose={() => setPendingBooking(null)}
              >
                {format(t.messages.bookingPending, { code: pendingBooking.asset.code })}
              </Chip>
            ) : showBookingQuickAdd ? (
              <AssetBookingQuickAddForm
                stakeholderId={header.stakeholder_id}
                currencyId={header.currency_id}
                costCenterId={
                  outlet?.cost_center?.id != null ? Number(outlet.cost_center.id) : null
                }
                onAttach={attachBooking}
                onCancel={() => setShowBookingQuickAdd(false)}
              />
            ) : (
              <Button icon="calendar-month-outline" onPress={() => setShowBookingQuickAdd(true)}>
                {t.buttons.attachAssetBooking}
              </Button>
            )}
          </View>
        ) : null}

        {!itemsLocked ? (
          <>
            <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
              <Card.Content>
                <SaleItemForm
                  key={clearFormKey}
                  ref={addFormRef}
                  outlet={outlet}
                  items={items}
                  vatPercentage={header.vat_percentage}
                  salesDate={header.transaction_date}
                  checkedForInstantSale={checkedForInstantSale}
                  checkedForSuggestPrice={checkedForSuggestPrice}
                  lastPriceContext={lastPriceContext}
                  onSubmit={addLine}
                  onQuickAdd={appendLine}
                />
              </Card.Content>
            </Card>

            {errors.items && items.length < 1 ? <ErrorNote message={errors.items} /> : null}
            {lineErrors.length > 0 ? <ErrorNote message={lineErrors.join('\n')} /> : null}

            {items.map((line, index) => (
              // Web keys the rows by position.
              <SaleItemRow
                key={index}
                ref={(handle) => registerRow(index, handle)}
                line={line}
                index={index}
                outlet={outlet}
                items={items}
                vatPercentage={header.vat_percentage}
                salesDate={header.transaction_date}
                checkedForInstantSale={checkedForInstantSale}
                checkedForSuggestPrice={checkedForSuggestPrice}
                lastPriceContext={lastPriceContext}
                onEdited={editLine}
                onRemove={removeLine}
              />
            ))}
          </>
        ) : null}
      </SaleFormShell>

      <Portal>
        <Dialog visible={showWarning} onDismiss={() => setShowWarning(false)}>
          <View style={styles.dialogTitle}>
            <Dialog.Title style={styles.flex}>{t.dialog.unsavedChanges}</Dialog.Title>
            <IconButton
              icon="close-circle-outline"
              iconColor={palette.primary}
              accessibilityLabel={tips.close}
              onPress={() => setShowWarning(false)}
            />
          </View>
          <Dialog.Content>
            <Text>{t.dialog.lastItemNotAdded}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={addAndSubmit}>{t.buttons.addAndSubmit}</Button>
            <Button textColor={palette.secondary} onPress={submitWithoutAdd}>
              {t.buttons.submitWithoutAdd}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}

// Web <Alert severity="error">.
function ErrorNote({ message }: { message: string }) {
  const { palette } = useAppTheme();
  return (
    <View style={[styles.errorNote, { borderColor: palette.error }]}>
      <Text style={{ color: palette.error }}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  booking: { alignItems: 'flex-start' },
  dialogTitle: { flexDirection: 'row', alignItems: 'center', paddingRight: 8 },
  errorNote: { borderWidth: 1, borderLeftWidth: 4, borderRadius: 8, padding: 10 },
});
