import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useRef, useState } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, Checkbox, Dialog, Divider, IconButton, Portal, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../api/client';
import type { Stakeholder } from '../../../../api/modules/masters/types';
import { proformasApi } from '../../../../api/modules/pos/proformas/services';
import type {
  Proforma,
  ProformaItem,
  ProformaPayload,
  ProformaPayloadItem,
} from '../../../../api/modules/pos/proformas/types';
import { useAuth } from '../../../../auth/AuthProvider';
import FormDialog from '../../../../components/common/FormDialog';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../components/common/ScreenState';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import NumberInput from '../../../../components/form/NumberInput';
import { SelectInput, type SelectOption } from '../../../../components/form/SelectField';
import TextField from '../../../../components/form/TextField';
import { MODULE_SETTINGS } from '../../../../constants/moduleSettings';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { useCurrencies } from '../../../masters/currencies/currencyQueries';
import StakeholderQuickAdd from '../../../masters/stakeholders/StakeholderQuickAdd';
import FreeSoloField from '../../../procurement/products/FreeSoloField';
import { useSalesOutlet } from '../../outlet/OutletProvider';
import {
  currencyLabel,
  keepTimeOf,
  proformaKeys,
  stakeholderLabel,
  useCustomerOptions,
  useOrganizationId,
  useProformaDetails,
  useProformaRemarks,
} from '../proformaQueries';
import ProformaItemForm, { type ProformaItemFormHandle } from './ProformaItemForm';
import ProformaItemRow from './ProformaItemRow';

const t = dictionary.pos.forms.proformaInvoices;
const v = t.validation;
const tips = dictionary.tooltips;
const extra = dictionary.posExtra.proformas;

// Web ProformaFormValues.
type FormValues = {
  id?: number;
  proforma_date: string;
  expiry_date: string | null;
  currency_id: number;
  exchange_rate: number;
  vat_registered: boolean;
  vat_percentage: number;
  reference?: string;
  stakeholder_id?: number;
  sales_outlet_id?: number | string;
  items: ProformaPayloadItem[];
  remarks?: string;
};

// Fields a backend validation error can be shown under.
const FORM_FIELDS = new Set<string>([
  'proforma_date',
  'expiry_date',
  'currency_id',
  'exchange_rate',
  'stakeholder_id',
  'reference',
  'remarks',
  'items',
]);

// Same rules as web ProformaForm's validationSchema.
const schema = yup.object({
  proforma_date: yup
    .string()
    .required(v.proformaDateRequired)
    // WEB-QUIRK: a date that is not text reports the sales date message.
    .typeError(v.salesDateRequired),
  stakeholder_id: yup.number().required(v.clientRequired).typeError(v.clientRequired),
  currency_id: yup
    .number()
    .positive(v.currencyRequired)
    .required(v.currencyRequired)
    .typeError(v.currencyRequired),
  exchange_rate: yup
    .number()
    .positive(v.exchangeRateRequired)
    .required(v.exchangeRateRequired)
    .typeError(v.exchangeRateRequired),
  items: yup
    .array()
    .min(1, v.itemMin)
    .typeError(v.itemMin)
    .of(
      yup.object().shape({
        product_id: yup
          .number()
          .required(v.productRequired)
          .positive(v.productRequired)
          .typeError(v.productRequired),
        quantity: yup
          .number()
          .required(v.quantityRequired)
          .positive(v.quantityRequired)
          .typeError(v.quantityRequired),
        rate: yup
          .number()
          .required(v.priceRequired)
          .positive(v.priceRequired)
          .typeError(v.priceRequired),
      })
    ),
});

// Web orderTotalAmount(): what each line sends.
const toPayloadItems = (lines: ProformaItem[]): ProformaPayloadItem[] =>
  lines.map((line) => ({
    product_id: line.product?.id ?? line.product_id,
    description: line.description,
    ...(line.product?.type ? { product_type: line.product.type } : {}),
    quantity: line.quantity,
    ...(line.measurement_unit_id || line.measurement_unit?.id
      ? { measurement_unit_id: (line.measurement_unit_id ?? line.measurement_unit?.id) as number }
      : {}),
    rate: line.rate,
    ...(line.store_id ? { store_id: line.store_id } : {}),
  }));

const backendMessage = (error: unknown) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message;

type Props = {
  // The list row being edited; omitted for a new proforma.
  proforma?: Proforma | null;
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo pos/proformaInvoices/form/ProformaForm.tsx (with the EditProforma wrapper of
// ProformaItemAction): loads the proforma's details and the earlier remarks, then the form.
export default function ProformaForm({ proforma = null, onClose, onNotice }: Props) {
  const editing = !!proforma;
  const detailsQuery = useProformaDetails(proforma?.id);
  const remarksQuery = useProformaRemarks();
  const details = detailsQuery.data;

  // Web shows a skeleton while the details load and a progress bar while the remarks load.
  if ((editing && !details) || remarksQuery.isPending) {
    const failed = editing && detailsQuery.isError;
    return (
      <FullScreenDialog
        title={editing ? format(t.title.edit, { name: proforma?.proformaNo ?? '' }) : t.title.new}
        closeLabel={t.buttons.cancel}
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
    <ProformaFormBody
      proforma={editing ? (details ?? null) : null}
      remarks={remarksQuery.data ?? []}
      onClose={onClose}
      onNotice={onNotice}
    />
  );
}

type BodyProps = {
  proforma: Proforma | null;
  remarks: string[];
  onClose: () => void;
  onNotice: (message: string) => void;
};

function ProformaFormBody({ proforma, remarks, onClose, onNotice }: BodyProps) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission, moduleSetting } = useAuth();
  const organization = authOrganization?.organization;
  const organizationId = useOrganizationId();
  const queryClient = useQueryClient();
  // Read here, in the screen tree: the dialog's Portal content can't reach the OutletProvider,
  // so the item forms get the outlet as a prop.
  const { activeOutlet } = useSalesOutlet();
  const customers = useCustomerOptions();
  const currencies = useCurrencies();
  const editing = !!proforma;

  // ---------- State ----------
  const [items, setItems] = useState<ProformaItem[]>(proforma?.items ?? []);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [addedStakeholder, setAddedStakeholder] = useState<Stakeholder | null>(null);
  const [showWarning, setShowWarning] = useState(false);
  // Web re-keys the add form to clear it.
  const [clearFormKey, setClearFormKey] = useState(0);
  const [notice, setNotice] = useState('');
  const addForm = useRef<ProformaItemFormHandle | null>(null);
  const rowForms = useRef(new Map<number, ProformaItemFormHandle>());
  // While "Add and Submit" runs, every line change is also recorded here, because the proforma
  // is saved in the same press, before React re-renders with the new list.
  const pendingItems = useRef<ProformaItem[] | null>(null);

  // Web defaultValues.
  const [defaultValues] = useState<FormValues>(() => ({
    proforma_date: (proforma ? dayjs(proforma.proforma_date) : dayjs()).toISOString(),
    expiry_date: proforma?.expiry_date ? dayjs(proforma.expiry_date).toISOString() : null,
    currency_id: Number(proforma?.currency_id ?? proforma?.currency?.id ?? 1),
    exchange_rate: proforma?.exchange_rate ?? 1,
    vat_registered: organization?.settings?.vat_registered ?? false,
    vat_percentage:
      proforma?.vat_percentage ??
      (moduleSetting(MODULE_SETTINGS.POS_DEFAULT_VAT_INCLUSIVE)
        ? organization?.settings?.vat_registered
          ? organization.settings.vat_percentage
          : 0
        : 0),
    reference: proforma?.reference,
    id: proforma?.id,
    stakeholder_id: proforma?.stakeholder?.id as number | undefined,
    sales_outlet_id: activeOutlet?.id,
    items: toPayloadItems(proforma?.items ?? []),
    remarks: proforma?.remarks || undefined,
  }));

  const {
    control,
    setValue,
    setError,
    clearErrors,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues,
  });
  const [proformaDate, expiryDate, currencyId, exchangeRate, vatRegistered, vatValue, clientId] =
    useWatch({
      control,
      name: [
        'proforma_date',
        'expiry_date',
        'currency_id',
        'exchange_rate',
        'vat_registered',
        'vat_percentage',
        'stakeholder_id',
      ],
    });

  // ---------- Totals (web orderTotalAmount) ----------
  const vatPercentage = Number(vatValue || 0);
  const totalAmount = items.reduce((sum, line) => sum + line.rate * line.quantity, 0);
  const vatableAmount = items
    .filter((line) => line.product?.vat_exempted !== true)
    .reduce((sum, line) => sum + line.rate * line.quantity, 0);
  const vatAmount = (vatableAmount * vatPercentage) / 100;

  // ---------- Options ----------
  const currencyOptions = useMemo<SelectOption[]>(
    () =>
      currencies.map((currency) => ({
        value: String(currency.id),
        label: currencyLabel(currency),
      })),
    [currencies]
  );
  // Web StakeholderSelector: the customers, with a quick-added client at the end.
  const customerOptions = useMemo<SelectOption[]>(() => {
    const list = [
      ...customers.filter((customer) => customer.id !== addedStakeholder?.id),
      ...(addedStakeholder ? [addedStakeholder] : []),
    ];
    const current = proforma?.stakeholder;
    if (current && !list.some((customer) => String(customer.id) === String(current.id))) {
      list.push(current);
    }
    return list.map((customer) => ({
      value: String(customer.id),
      label: stakeholderLabel(customer),
    }));
  }, [customers, addedStakeholder, proforma?.stakeholder]);

  // ---------- Save ----------
  const saveMutation = useMutation({
    mutationFn: (values: FormValues) => {
      // Web sends no remarks for an emptied remarks field.
      const payload = { ...values, remarks: values.remarks || undefined } as ProformaPayload;
      return proforma?.id
        ? proformasApi.update({ ...payload, id: proforma.id })
        : proformasApi.create(payload);
    },
    onSuccess: (data) => {
      onClose();
      onNotice(data?.message || extra.messages.saved);
      void queryClient.invalidateQueries({ queryKey: proformaKeys.list(organizationId) });
      if (editing) {
        void queryClient.invalidateQueries({ queryKey: proformaKeys.allDetails(organizationId) });
      }
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) => {
        if (FORM_FIELDS.has(field)) {
          setError(field as keyof FormValues, { type: 'server', message });
        }
      });
      setNotice(backendMessage(error) || getErrorMessage(error));
    },
  });

  // Web handleSubmit((data) => saveMutation(data)) with the line list it held.
  const submitMain = (lines: ProformaItem[]) => {
    setValue('items', toPayloadItems(lines));
    void handleSubmit((values) => saveMutation.mutate(values))();
  };

  // The open item forms: the add form first, then the rows being edited.
  const openItemForms = () => [
    ...(addForm.current ? [addForm.current] : []),
    ...rowForms.current.values(),
  ];

  // Web Submit: handleSubmit(onSubmit), which warns about a line left in an item form.
  // Deviation (user decision, 2026-12-23): web keeps one isDirty flag that every item form sets,
  // so a row edit opened after typing a line clears it and the proforma is saved without that
  // line, unasked. Mobile asks each open item form.
  const submit = () => {
    setValue('items', toPayloadItems(items));
    void handleSubmit(() => {
      if (items.length === 0) {
        setError('items', { type: 'manual', message: v.itemMin });
        return;
      }
      if (openItemForms().some((form) => form.isDirty())) {
        setShowWarning(true);
        return;
      }
      submitMain(items);
    })();
  };

  // Web sets submitItemForm: every open item form validates and applies its line, and a line
  // added by the add form submits the proforma.
  // Deviation (user decisions, 2026-12-23): web then submits the line list it held before the
  // add (a stale closure), so the new line is not sent and a first line fails "at least one
  // item". An untouched add form also fails with "required" errors. Mobile applies the forms
  // that hold input and, when they are all valid, sends the updated list.
  const addAndSubmit = () => {
    setShowWarning(false);
    pendingItems.current = items;
    // The add form goes first and the first form with errors stops the run: finishing a row
    // edit re-keys the add form, which would clear its line and its errors.
    let allApplied = true;
    for (const form of openItemForms().filter((open) => open.isDirty())) {
      allApplied = form.submit();
      if (!allApplied) break;
    }
    const nextItems = pendingItems.current;
    pendingItems.current = null;
    if (allApplied) submitMain(nextItems);
  };

  const submitWithoutAdd = () => {
    submitMain(items);
    setShowWarning(false);
    setClearFormKey((key) => key + 1);
  };

  // ---------- Lines ----------
  // Changes the list, and the pending copy while "Add and Submit" runs.
  const updateItems = (update: (current: ProformaItem[]) => ProformaItem[]) => {
    if (pendingItems.current) pendingItems.current = update(pendingItems.current);
    setItems(update);
  };

  const addLine = (line: ProformaItem) => {
    updateItems((current) => [...current, line]);
    setClearFormKey((key) => key + 1);
  };

  const replaceLine = (index: number, line: ProformaItem) => {
    updateItems((current) =>
      current.map((existing, position) => (position === index ? line : existing))
    );
    // WEB-QUIRK: finishing a row edit re-keys the add form, which clears a line typed there.
    setClearFormKey((key) => key + 1);
  };

  const removeLine = (index: number) =>
    updateItems((current) => current.filter((_, position) => position !== index));

  const setRowForm = (index: number, handle: ProformaItemFormHandle | null) => {
    if (handle) rowForms.current.set(index, handle);
    else rowForms.current.delete(index);
  };

  // ---------- Header changes ----------
  const selectAddedStakeholder = (stakeholder: Stakeholder) => {
    setAddedStakeholder(stakeholder);
    // Web selects the new client without validating, and closes the quick add.
    setValue('stakeholder_id', Number(stakeholder.id));
    setQuickAddOpen(false);
  };

  const changeCurrency = (option: SelectOption) => {
    const currency = currencies.find((candidate) => String(candidate.id) === option.value);
    if (!currency) return;
    setValue('currency_id', Number(currency.id), { shouldDirty: true, shouldValidate: true });
    clearErrors('exchange_rate');
    setValue('exchange_rate', currency.exchangeRate ?? 1);
  };

  const toggleVat = () =>
    setValue('vat_percentage', vatPercentage ? 0 : (organization?.settings?.vat_percentage ?? 0), {
      shouldDirty: true,
      shouldValidate: true,
    });

  // Web shows the items message only while the list is empty. Mobile also names a line
  // problem, which web leaves unshown.
  const lineErrors = Array.isArray(errors.items) ? errors.items : [];
  const lineError = lineErrors
    .flatMap((line) => (line ? Object.values(line) : []))
    .map((error) => (error as { message?: string } | undefined)?.message)
    .find(Boolean);
  const itemsError = items.length < 1 ? errors.items?.message : lineError;

  // ---------- Render ----------
  return (
    <>
      <FormDialog
        title={editing ? format(t.title.edit, { name: proforma?.proformaNo ?? '' }) : t.title.new}
        cancelLabel={t.buttons.cancel}
        submitLabel={t.buttons.submit}
        submitting={saveMutation.isPending}
        errorMessage={notice}
        onErrorDismiss={() => setNotice('')}
        onDismiss={onClose}
        onSubmit={submit}
      >
        <View style={styles.fields}>
          <DateTimeInput
            label={t.labels.proformaDate}
            value={proformaDate}
            withTime={false}
            error={errors.proforma_date?.message}
            onChange={(value) =>
              setValue('proforma_date', keepTimeOf(value, proformaDate) ?? '', {
                shouldValidate: true,
                shouldDirty: true,
              })
            }
          />

          <DateTimeInput
            label={t.labels.expiryDate}
            value={expiryDate}
            withTime={false}
            minDate={proformaDate}
            clearLabel={dictionary.processApproval.clearDate}
            onChange={(value) =>
              setValue('expiry_date', keepTimeOf(value, expiryDate), {
                shouldValidate: true,
                shouldDirty: true,
              })
            }
          />

          <SelectInput
            label={extra.form.currency}
            options={currencyOptions}
            value={currencyId ? String(currencyId) : ''}
            error={errors.currency_id?.message}
            onChange={changeCurrency}
          />

          {currencyId > 1 ? (
            <NumberInput
              label={t.labels.exchangeRate}
              value={exchangeRate}
              error={errors.exchange_rate?.message}
              onChange={(value) =>
                // WEB-QUIRK: an emptied exchange rate becomes 1.
                setValue('exchange_rate', value === null ? 1 : value, {
                  shouldValidate: true,
                  shouldDirty: true,
                })
              }
            />
          ) : null}

          {quickAddOpen ? (
            <StakeholderQuickAdd
              createReceivable
              onCancel={() => setQuickAddOpen(false)}
              onAdded={selectAddedStakeholder}
              onNotice={setNotice}
            />
          ) : (
            <View style={styles.selectRow}>
              <View style={styles.flex}>
                <SelectInput
                  label={t.labels.client}
                  options={customerOptions}
                  value={clientId ? String(clientId) : ''}
                  error={errors.stakeholder_id?.message}
                  onChange={(option) =>
                    setValue('stakeholder_id', Number(option.value), {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }
                />
              </View>
              {checkOrganizationPermission(PERMISSIONS.STAKEHOLDERS_CREATE) ? (
                <IconButton
                  icon="plus"
                  mode="outlined"
                  accessibilityLabel={tips.addClient}
                  onPress={() => setQuickAddOpen(true)}
                />
              ) : null}
            </View>
          )}

          <TextField control={control} name="reference" label={t.labels.reference} />

          <FreeSoloField
            control={control}
            name="remarks"
            label={t.labels.remarks}
            options={remarks}
            multiline
          />
        </View>

        <View
          style={[styles.summary, { borderColor: palette.divider, backgroundColor: palette.paper }]}
        >
          <Text variant="titleMedium" style={[styles.center, { color: palette.textPrimary }]}>
            {t.labels.summary}
          </Text>
          <Divider />
          <View style={styles.summaryLine}>
            <Text style={{ color: palette.textSecondary }}>{`${t.labels.total}:`}</Text>
            <Text style={[styles.amount, { color: palette.textPrimary }]}>
              {totalAmount.toLocaleString('en-US')}
            </Text>
          </View>
          {vatRegistered ? (
            <>
              <View style={styles.summaryLine}>
                <Checkbox.Item
                  label={`${t.labels.vat}:`}
                  status={vatPercentage ? 'checked' : 'unchecked'}
                  position="trailing"
                  style={styles.checkbox}
                  labelStyle={{ color: palette.textSecondary }}
                  onPress={toggleVat}
                />
                <Text style={[styles.amount, { color: palette.textPrimary }]}>
                  {vatAmount.toLocaleString('en-US')}
                </Text>
              </View>
              <View style={styles.summaryLine}>
                <Text style={{ color: palette.textSecondary }}>{`${t.labels.grandTotal}:`}</Text>
                <Text style={[styles.amount, { color: palette.textPrimary }]}>
                  {(totalAmount + vatAmount).toLocaleString('en-US')}
                </Text>
              </View>
            </>
          ) : null}
        </View>

        <ProformaItemForm
          key={clearFormKey}
          ref={addForm}
          salesOutletId={activeOutlet?.id}
          vatPercentage={vatPercentage}
          onSubmit={addLine}
          onNotice={setNotice}
        />

        {itemsError ? (
          <View style={[styles.alert, { borderColor: palette.error }]}>
            <Text style={{ color: palette.error }}>{itemsError}</Text>
          </View>
        ) : null}

        {items.map((line, index) => (
          <ProformaItemRow
            // Web keys the rows by position.
            key={index}
            item={line}
            index={index}
            salesOutletId={activeOutlet?.id}
            vatPercentage={vatPercentage}
            onReplace={replaceLine}
            onRemove={removeLine}
            onNotice={setNotice}
            formRef={(handle) => setRowForm(index, handle)}
          />
        ))}
      </FormDialog>

      {/* Web's "Unsaved Changes" dialog: an item form still holds a line. */}
      <Portal>
        <Dialog visible={showWarning} onDismiss={() => setShowWarning(false)}>
          <View style={styles.warningTitle}>
            <Text variant="titleLarge" style={styles.flex}>
              {t.dialog.unsavedChanges}
            </Text>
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

const styles = StyleSheet.create({
  flex: { flex: 1 },
  fields: { gap: 4, marginBottom: 12 },
  selectRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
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
  alert: { borderWidth: 1, borderRadius: 10, padding: 12, marginTop: 12 },
  warningTitle: { flexDirection: 'row', alignItems: 'center', paddingLeft: 24, paddingTop: 12 },
});
