import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { memo, useCallback, useMemo, useState } from 'react';
import { Controller, useForm, type Control } from 'react-hook-form';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  ActivityIndicator,
  Button,
  Checkbox,
  HelperText,
  IconButton,
  Text,
  TextInput,
} from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  fuelVoucherInvoicesApi,
  type FuelVoucherInvoice,
  type FuelVoucherLine,
} from '../../../api/modules/fuelStations/fuelVoucherInvoices/services';
import { useAuth } from '../../../auth/AuthProvider';
import FullScreenDialog from '../../../components/common/FullScreenDialog';
import DateTimeInput from '../../../components/form/DateTimeInput';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { customerInvoiceKeys } from '../../accounts/customerInvoices/customerInvoiceQueries';
import { readableDate } from '../../dashboard/format';
import { useStakeholderOptionsQuery } from '../../masters/stakeholders/stakeholderQueries';
import TermsAndInstructionsField from '../../pos/counter/salesListItem/invoice/TermsAndInstructionsField';
import { useTermsAndInstructions } from '../../pos/counter/salesListItem/invoice/invoiceQueries';
import ReportNotice from '../../pos/reports/shared/ReportNotice';
import { useUserStations } from '../shared/fuelReferenceQueries';
import FuelVoucherInvoiceViewer from './FuelVoucherInvoiceViewer';

const t = dictionary.accountsExtra.billsInvoices.fuelVoucherInvoices;
const common = dictionary.accountsExtra.billsInvoices.common;

const money = (value = 0) =>
  (value ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type Party = { id: number; name: string };

// The free-text invoice fields (web keeps each in its own useState).
type InvoiceTexts = {
  internal_reference: string;
  customer_reference: string;
  terms_and_instructions: string;
  narration: string;
};

const EMPTY_TEXTS: InvoiceTexts = {
  internal_reference: '',
  customer_reference: '',
  terms_and_instructions: '',
  narration: '',
};

// Port of live-repo fuelStation/reports/fuelVoucherInvoices/FuelVoucherInvoices.jsx, the
// "New Fuel Voucher Invoice" dialog of Customer Invoices: pick a customer (and optionally a
// station) and a period, find the vouchers not yet invoiced, tick the ones to bill and generate
// the invoice. The new invoice then opens in place, with a back arrow to raise another.
export default function FuelVoucherInvoices({ onClose }: { onClose: () => void }) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const organizationId = organization?.id;
  const queryClient = useQueryClient();

  const [invoiceToView, setInvoiceToView] = useState<FuelVoucherInvoice | null>(null);
  // Off: lines of the same product and price are grouped. On: every voucher is listed.
  const [openDetails, setOpenDetails] = useState(false);
  const [notice, setNotice] = useState('');

  // ---- New invoice -------------------------------------------------------------------------

  const [customer, setCustomer] = useState<Party | null>(null);
  const [station, setStation] = useState<Party | null>(null);
  const [from, setFrom] = useState(() => dayjs().startOf('month').toISOString());
  const [to, setTo] = useState(() => dayjs().endOf('day').toISOString());
  const [invoiceDate, setInvoiceDate] = useState<string | null>(() => dayjs().toISOString());
  const [dueDate, setDueDate] = useState<string | null>(null);
  const [vouchers, setVouchers] = useState<FuelVoucherLine[] | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  // Narrows the voucher list only; selections made while filtering are kept.
  const [voucherKeyword, setVoucherKeyword] = useState('');
  const { control, getValues, reset } = useForm<InvoiceTexts>({ defaultValues: EMPTY_TEXTS });

  // ---- Queries -----------------------------------------------------------------------------

  // The shared hook, so this screen keeps the saved copy of the user's stations (its meta);
  // a second useQuery on the same key without it would replace the query's options.
  const stationsQuery = useUserStations();

  // Web StakeholderSelectProvider (type 'all') under the dialog.
  const stakeholdersQuery = useStakeholderOptionsQuery('all');

  // Terms already used on Sales / Fuel invoices, offered as suggestions (free text also allowed).
  const termsQuery = useTermsAndInstructions();

  const customerOptions = useMemo(
    () =>
      (stakeholdersQuery.data ?? []).map((stakeholder) => ({
        value: String(stakeholder.id),
        label: `${stakeholder.name}${stakeholder.phone ? ` (${stakeholder.phone})` : ''}`,
      })),
    [stakeholdersQuery.data]
  );
  const stationOptions = useMemo(
    () => (stationsQuery.data ?? []).map((item) => ({ value: String(item.id), label: item.name })),
    [stationsQuery.data]
  );

  // ---- Mutations ---------------------------------------------------------------------------

  const findVouchers = useMutation({
    mutationFn: fuelVoucherInvoicesApi.uninvoicedVouchers,
    onSuccess: (data) => {
      setVouchers(data);
      setVoucherKeyword('');
      setSelectedIds(data.map((voucher) => voucher.id));
    },
    onError: (error) => setNotice(getErrorMessage(error, t.errorFallback)),
  });

  const createInvoice = useMutation({
    mutationFn: fuelVoucherInvoicesApi.create,
    onSuccess: (invoice) => {
      // The new invoice belongs in the Customer Invoices list this dialog was opened from.
      void queryClient.invalidateQueries({ queryKey: customerInvoiceKeys.all(organizationId) });
      setVouchers(null);
      setSelectedIds([]);
      setDueDate(null);
      reset(EMPTY_TEXTS);
      setInvoiceToView(invoice);
    },
    onError: (error) => setNotice(getErrorMessage(error, t.errorFallback)),
  });

  const loadVouchers = () => {
    if (!customer?.id) {
      setNotice(t.selectCustomerFirst);
      return;
    }
    findVouchers.mutate({
      stakeholder_id: customer.id,
      station_id: station?.id,
      from,
      to,
    });
  };

  const submit = () => {
    if (!customer || !invoiceDate) return;
    const texts = getValues();
    createInvoice.mutate({
      stakeholder_id: customer.id,
      voucher_ids: selectedIds,
      invoice_date: dayjs(invoiceDate).format('YYYY-MM-DD'),
      due_date: dueDate ? dayjs(dueDate).format('YYYY-MM-DD') : null,
      from_date: from,
      to_date: to,
      internal_reference: texts.internal_reference || null,
      customer_reference: texts.customer_reference || null,
      terms_and_instructions: texts.terms_and_instructions || null,
      narration: texts.narration || null,
    });
  };

  // ---- Voucher selection -------------------------------------------------------------------

  const toggle = useCallback(
    (id: number) =>
      setSelectedIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id])),
    []
  );

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const needle = voucherKeyword.trim().toLowerCase();
  const visibleVouchers = useMemo(
    () =>
      !needle
        ? (vouchers ?? [])
        : (vouchers ?? []).filter((voucher) =>
            [
              voucher.voucherNo,
              voucher.station,
              voucher.product,
              voucher.reference,
              voucher.narration,
              readableDate(voucher.date),
            ].some((value) => value && String(value).toLowerCase().includes(needle))
          ),
    [vouchers, needle]
  );
  const visibleSelectedCount = visibleVouchers.filter((voucher) =>
    selectedSet.has(voucher.id)
  ).length;

  // "Select all" acts on the vouchers being shown, so filtering then ticking it picks just those.
  const toggleVisible = (checked: boolean) => {
    const visibleIds = visibleVouchers.map((voucher) => voucher.id);
    setSelectedIds((ids) =>
      checked
        ? Array.from(new Set([...ids, ...visibleIds]))
        : ids.filter((id) => !visibleIds.includes(id))
    );
  };

  const selectedTotal = (vouchers ?? [])
    .filter((voucher) => selectedSet.has(voucher.id))
    .reduce((sum, voucher) => sum + voucher.amount, 0);

  const allVisibleSelected =
    visibleVouchers.length > 0 && visibleSelectedCount === visibleVouchers.length;

  // ---- The raised invoice ------------------------------------------------------------------

  if (invoiceToView) {
    return (
      <FuelVoucherInvoiceViewer
        invoice={invoiceToView}
        detailed={openDetails}
        onDetailedChange={setOpenDetails}
        onDismiss={onClose}
        onBack={() => setInvoiceToView(null)}
      />
    );
  }

  return (
    <FullScreenDialog
      title={t.newInvoice}
      closeLabel={dictionary.tooltips.close}
      onDismiss={onClose}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      footer={
        <>
          <Button onPress={onClose}>{t.cancel}</Button>
          <Button
            mode="contained"
            loading={createInvoice.isPending}
            disabled={
              createInvoice.isPending ||
              selectedIds.length === 0 ||
              !invoiceDate ||
              (!!dueDate && dayjs(dueDate).isBefore(invoiceDate, 'day'))
            }
            onPress={submit}
          >
            {t.generateInvoice}
          </Button>
        </>
      }
    >
      <SelectInput
        label={t.customer}
        options={customerOptions}
        value={customer ? String(customer.id) : ''}
        onChange={(option) => {
          const picked = stakeholdersQuery.data?.find(
            (stakeholder) => String(stakeholder.id) === option.value
          );
          setCustomer(picked ? { id: Number(picked.id), name: picked.name } : null);
          setVouchers(null);
        }}
      />

      <View style={styles.clearableRow}>
        <View style={styles.flex}>
          <SelectInput
            label={t.stationOptional}
            options={stationOptions}
            value={station ? String(station.id) : ''}
            onChange={(option) => {
              setStation({ id: Number(option.value), name: option.label });
              setVouchers(null);
            }}
          />
        </View>
        {station ? (
          <IconButton
            icon="close-circle-outline"
            accessibilityLabel={common.clear}
            onPress={() => {
              setStation(null);
              setVouchers(null);
            }}
          />
        ) : null}
      </View>

      <DateTimeInput
        label={t.from}
        value={from}
        minDate={organization?.recording_start_date}
        onChange={(value) => {
          if (!value) return;
          setFrom(value);
          setVouchers(null);
        }}
      />
      <DateTimeInput
        label={t.to}
        value={to}
        minDate={from}
        onChange={(value) => {
          if (!value) return;
          setTo(value);
          setVouchers(null);
        }}
      />
      <View style={styles.findRow}>
        <Button
          mode="contained"
          loading={findVouchers.isPending}
          disabled={findVouchers.isPending}
          onPress={loadVouchers}
        >
          {t.findVouchers}
        </Button>
      </View>

      {/* Invoice details come before the voucher list, as on the Sales invoice form. */}
      <DateTimeInput
        label={t.invoiceDate}
        value={invoiceDate}
        withTime={false}
        onChange={setInvoiceDate}
      />
      <DateTimeInput
        label={t.dueDate}
        value={dueDate}
        withTime={false}
        minDate={invoiceDate}
        clearLabel={common.clear}
        onChange={setDueDate}
      />
      <LimitedTextField
        control={control}
        name="internal_reference"
        label={t.internalReference}
        maxLength={191}
      />
      <LimitedTextField
        control={control}
        name="customer_reference"
        label={t.customerReference}
        maxLength={191}
      />
      <TermsAndInstructionsField
        control={control}
        name="terms_and_instructions"
        label={t.termsAndInstructions}
        suggestions={termsQuery.data ?? []}
      />
      <LimitedTextField
        control={control}
        name="narration"
        label={t.narration}
        maxLength={500}
        multiline
      />

      {findVouchers.isPending ? (
        <ActivityIndicator style={styles.loading} />
      ) : vouchers === null ? (
        <ReportNotice message={t.chooseCustomer} />
      ) : vouchers.length === 0 ? (
        <ReportNotice message={t.noUninvoiced} />
      ) : (
        <>
          {/* The figure being invoiced, right above the vouchers it comes from. */}
          <View style={[styles.totalBox, { backgroundColor: palette.primary }]}>
            <Text style={{ color: palette.primaryContrast }}>
              {format(t.vouchersSelected, {
                selected: selectedIds.length,
                total: vouchers.length,
              })}
            </Text>
            <Text style={[styles.totalAmount, { color: palette.primaryContrast }]}>
              {format(t.totalAmount, { amount: money(selectedTotal) })}
            </Text>
          </View>

          <View>
            <TextInput
              mode="outlined"
              dense
              value={voucherKeyword}
              onChangeText={setVoucherKeyword}
              placeholder={t.searchPlaceholder}
              accessibilityLabel={t.searchPlaceholder}
              outlineStyle={styles.outline}
              outlineColor={palette.divider}
              activeOutlineColor={palette.primary}
              textColor={palette.textPrimary}
              placeholderTextColor={palette.textSecondary}
              style={{ backgroundColor: palette.paper }}
              left={<TextInput.Icon icon="magnify" color={palette.textSecondary} size={20} />}
            />
            {needle ? (
              <HelperText type="info" visible>
                {format(t.showingOf, { shown: visibleVouchers.length, total: vouchers.length })}
              </HelperText>
            ) : null}
          </View>

          {needle && visibleVouchers.length === 0 ? (
            <ReportNotice message={format(t.noMatch, { keyword: voucherKeyword })} />
          ) : (
            <View style={[styles.list, { borderColor: palette.divider }]}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{
                  checked:
                    visibleSelectedCount > 0 && !allVisibleSelected ? 'mixed' : allVisibleSelected,
                }}
                onPress={() => toggleVisible(!allVisibleSelected)}
                style={[styles.selectAll, { borderColor: palette.divider }]}
              >
                <Checkbox.Android
                  status={
                    allVisibleSelected
                      ? 'checked'
                      : visibleSelectedCount > 0
                        ? 'indeterminate'
                        : 'unchecked'
                  }
                  onPress={() => toggleVisible(!allVisibleSelected)}
                />
                <Text style={[styles.flex, { color: palette.textPrimary }]}>
                  {t.selectAllShown}
                </Text>
              </Pressable>
              {visibleVouchers.map((voucher) => (
                <VoucherRow
                  key={voucher.id}
                  voucher={voucher}
                  checked={selectedSet.has(voucher.id)}
                  onToggle={toggle}
                />
              ))}
            </View>
          )}
        </>
      )}
    </FullScreenDialog>
  );
}

// A voucher as a selectable card (web table row). Memoised so ticking one voucher does not
// re-render the whole list.
const VoucherRow = memo(function VoucherRow({
  voucher,
  checked,
  onToggle,
}: {
  voucher: FuelVoucherLine;
  checked: boolean;
  onToggle: (id: number) => void;
}) {
  const { palette } = useAppTheme();
  const quantity = `${voucher.quantity?.toLocaleString('en-US')}${voucher.unit ? ` ${voucher.unit}` : ''}`;

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={() => onToggle(voucher.id)}
      style={[styles.voucher, { borderColor: palette.divider }]}
    >
      <Checkbox.Android
        status={checked ? 'checked' : 'unchecked'}
        onPress={() => onToggle(voucher.id)}
      />
      <View style={styles.voucherBody}>
        <View style={styles.voucherRow}>
          <Text style={[styles.strong, styles.flex, { color: palette.textPrimary }]}>
            {voucher.voucherNo}
          </Text>
          <Text style={[styles.strong, { color: palette.textPrimary }]}>
            {money(voucher.amount)}
          </Text>
        </View>
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {readableDate(voucher.date)}
        </Text>
        <Text variant="bodySmall" style={{ color: palette.textPrimary }}>
          {[voucher.station, voucher.product].filter(Boolean).join(' • ')}
        </Text>
        {voucher.reference ? (
          <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
            {`${t.reference}: ${voucher.reference}`}
          </Text>
        ) : null}
        {voucher.narration ? (
          <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
            {`${t.narration}: ${voucher.narration}`}
          </Text>
        ) : null}
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {`${t.qty}: ${quantity}   ${t.price}: ${money(voucher.price)}`}
        </Text>
      </View>
    </Pressable>
  );
});

// A label-above outlined text field with web's character limit (inputProps maxLength), which
// the shared TextField does not take.
function LimitedTextField({
  control,
  name,
  label,
  maxLength,
  multiline,
}: {
  control: Control<InvoiceTexts>;
  name: keyof InvoiceTexts;
  label: string;
  maxLength: number;
  multiline?: boolean;
}) {
  const { palette } = useAppTheme();

  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, onChange, onBlur } }) => (
        <View>
          <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
          <TextInput
            mode="outlined"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            maxLength={maxLength}
            multiline={multiline}
            numberOfLines={multiline ? 2 : undefined}
            accessibilityLabel={label}
            outlineStyle={styles.outline}
            outlineColor={palette.divider}
            activeOutlineColor={palette.primary}
            textColor={palette.textPrimary}
            style={[{ backgroundColor: palette.paper }, multiline && styles.multiline]}
          />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  clearableRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  findRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
  multiline: { minHeight: 64 },
  loading: { marginVertical: 24 },
  totalBox: {
    borderRadius: 8,
    padding: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  totalAmount: { fontFamily: fonts.bold, fontSize: 17 },
  list: { borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  selectAll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingRight: 12,
    borderBottomWidth: 1,
    minHeight: 48,
  },
  voucher: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
    paddingVertical: 8,
    paddingRight: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  voucherBody: { flex: 1, gap: 2, paddingTop: 6 },
  voucherRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  strong: { fontFamily: fonts.semiBold },
});
