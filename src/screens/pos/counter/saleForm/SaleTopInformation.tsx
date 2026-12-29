import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Card,
  HelperText,
  IconButton,
  ProgressBar,
  SegmentedButtons,
  Text,
  TextInput,
} from 'react-native-paper';
import type { Currency, Stakeholder } from '../../../../api/modules/masters/types';
import { useAuth } from '../../../../auth/AuthProvider';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { SelectInput, type SelectOption } from '../../../../components/form/SelectField';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import StakeholderQuickAdd from '../../../masters/stakeholders/StakeholderQuickAdd';
import NumberField from './NumberField';
import SalesPersonField from './SalesPersonField';
import { useSalesPeople, useSaleStakeholders } from './saleFormQueries';
import type {
  EditableSale,
  LedgerOption,
  PaymentMethod,
  SaleErrors,
  SaleHeader,
} from './saleFormTypes';

const t = dictionary.pos.forms.counter.saleTop;
const tips = dictionary.tooltips;
const extra = dictionary.posExtra.saleForm;

// The "Walk-in Customer" option web's StakeholderSelector gets as initialOptions ({ id: null }).
const WALK_IN = 'walk-in';
export type StakeholderChoice = Stakeholder | { id: null; name: string; tin?: never; vrn?: never };

type Props = {
  sale: EditableSale | null;
  header: SaleHeader;
  errors: SaleErrors;
  majorInfoOnly: boolean;
  currencies: Currency[];
  addedStakeholder: Stakeholder | null;
  stakeholderQuickAddDisplay: boolean;
  counterLedgers: LedgerOption[];
  receivableLedgers: LedgerOption[];
  isLoadingReceivableLedgers: boolean;
  debitLedger: LedgerOption | null;
  onChange: (patch: Partial<SaleHeader>) => void;
  onCurrencyChange: (currency: Currency) => void;
  onStakeholderChange: (stakeholder: StakeholderChoice) => void;
  onPaymentMethodChange: (paymentMethod: PaymentMethod) => void;
  onDebitLedgerChange: (ledger: LedgerOption) => void;
  onQuickAddOpen: () => void;
  onQuickAddCancel: () => void;
  onStakeholderAdded: (stakeholder: Stakeholder) => void;
  onNotice: (message: string) => void;
};

const currencyLabel = (currency: Currency) => `${currency.name_plural} (${currency.symbol})`;
const stakeholderLabel = (stakeholder: { name: string; phone?: string | null }) =>
  `${stakeholder.name}${stakeholder.phone ? ` (${stakeholder.phone})` : ''}`;

// Port of live-repo pos/counter/saleForm/SaleTopInformation.jsx: transaction date, currency,
// exchange rate, client (with quick add), reference, payment method, account, sales person
// and remarks. Fields web makes read-only once only major info is editable are shown as text.
export default function SaleTopInformation({
  sale,
  header,
  errors,
  majorInfoOnly,
  currencies,
  addedStakeholder,
  stakeholderQuickAddDisplay,
  counterLedgers,
  receivableLedgers,
  isLoadingReceivableLedgers,
  debitLedger,
  onChange,
  onCurrencyChange,
  onStakeholderChange,
  onPaymentMethodChange,
  onDebitLedgerChange,
  onQuickAddOpen,
  onQuickAddCancel,
  onStakeholderAdded,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const stakeholders = useSaleStakeholders();
  const { salesPeople, isLoading: isFetchingSalesPeople } = useSalesPeople();
  const canCreateStakeholder = checkOrganizationPermission(PERMISSIONS.STAKEHOLDERS_CREATE);

  // ---------- dates ----------
  // Web: dayjs(recording_start_date) when back-dating is allowed (now when the organization
  // has none), else today; up to ten years ahead when post-dating is allowed, else today.
  const [now] = useState(() => dayjs());
  const recordingStart = organization?.recording_start_date;
  const minDate = checkOrganizationPermission(PERMISSIONS.SALES_BACKDATE)
    ? (recordingStart ? dayjs(recordingStart) : now).toISOString()
    : now.startOf('day').toISOString();
  const maxDate = checkOrganizationPermission(PERMISSIONS.SALES_POSTDATE)
    ? now.add(10, 'year').endOf('year').toISOString()
    : now.endOf('day').toISOString();

  // ---------- options ----------
  const currencyOptions: SelectOption[] = useMemo(
    () =>
      currencies.map((currency) => ({
        value: String(currency.id),
        label: currencyLabel(currency),
      })),
    [currencies]
  );
  const selectedCurrency = currencies.find(
    (currency) => Number(currency.id) === header.currency_id
  );

  // Web StakeholderSelector: walk-in first, then the clients, the quick-added client last.
  const stakeholderList = useMemo(() => {
    const list = stakeholders.filter((stakeholder) => stakeholder.id !== addedStakeholder?.id);
    if (addedStakeholder?.id) list.push(addedStakeholder);
    // The sale's own client stays visible even when it is missing from the list.
    const saved = sale?.stakeholder;
    if (saved?.id && !list.some((stakeholder) => String(stakeholder.id) === String(saved.id))) {
      list.unshift(saved);
    }
    return list;
  }, [stakeholders, addedStakeholder, sale]);
  const stakeholderOptions: SelectOption[] = useMemo(
    () => [
      { value: WALK_IN, label: t.walkInCustomer },
      ...stakeholderList.map((stakeholder) => ({
        value: String(stakeholder.id),
        label: stakeholderLabel(stakeholder),
      })),
    ],
    [stakeholderList]
  );
  const stakeholderValue = header.stakeholder_id ? String(header.stakeholder_id) : WALK_IN;

  // Web: the counter's ledgers for an instant sale, else the client's ledgers. The chosen
  // account stays shown even when the list no longer offers it (MUI keeps its value).
  const ledgerList = header.payment_method === 'instant' ? counterLedgers : receivableLedgers;
  const ledgerOptions: SelectOption[] = useMemo(() => {
    const options = ledgerList.map((ledger) => ({ value: String(ledger.id), label: ledger.name }));
    if (debitLedger && !options.some((option) => option.value === String(debitLedger.id))) {
      options.push({ value: String(debitLedger.id), label: debitLedger.name });
    }
    return options;
  }, [ledgerList, debitLedger]);

  // ---------- handlers ----------
  const changeStakeholder = (option: SelectOption) => {
    if (option.value === WALK_IN) {
      onStakeholderChange({ id: null, name: t.walkInCustomer });
      return;
    }
    const stakeholder = stakeholderList.find((candidate) => String(candidate.id) === option.value);
    if (stakeholder) onStakeholderChange(stakeholder);
  };

  const changeLedger = (option: SelectOption) => {
    const ledger =
      ledgerList.find((candidate) => String(candidate.id) === option.value) ??
      (debitLedger && String(debitLedger.id) === option.value ? debitLedger : null);
    if (ledger) onDebitLedgerChange(ledger);
  };

  return (
    <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
      <Card.Content style={styles.content}>
        {majorInfoOnly ? (
          <ReadOnlyField
            label={t.labels.transactionDate}
            value={header.transaction_date ? readableDate(header.transaction_date) : ''}
          />
        ) : (
          <DateTimeInput
            label={t.labels.transactionDate}
            value={header.transaction_date}
            minDate={minDate}
            maxDate={maxDate}
            error={errors.transaction_date}
            onChange={(transaction_date) => onChange({ transaction_date })}
          />
        )}

        {majorInfoOnly ? (
          <ReadOnlyField
            label={extra.labels.currency}
            value={selectedCurrency ? currencyLabel(selectedCurrency) : ''}
          />
        ) : (
          <View>
            <SelectInput
              label={extra.labels.currency}
              options={currencyOptions}
              value={header.currency_id ? String(header.currency_id) : ''}
              error={errors.currency_id}
              onChange={(option) => {
                const currency = currencies.find(
                  (candidate) => String(candidate.id) === option.value
                );
                if (currency) onCurrencyChange(currency);
              }}
            />
          </View>
        )}

        {/* WEB-QUIRK: any currency id above 1 counts as foreign, and the exchange rate stays
            editable even when only major info is (web's readOnly prop does not reach the input). */}
        {(header.currency_id ?? 0) > 1 ? (
          <NumberField
            label={t.labels.exchangeRate}
            value={header.exchange_rate}
            error={errors.exchange_rate}
            onChange={(exchange_rate) => onChange({ exchange_rate })}
          />
        ) : null}

        {stakeholderQuickAddDisplay ? (
          <StakeholderQuickAdd
            createReceivable
            onCancel={onQuickAddCancel}
            onAdded={onStakeholderAdded}
            onNotice={onNotice}
          />
        ) : majorInfoOnly ? (
          <ReadOnlyField
            label={t.labels.client}
            value={
              stakeholderOptions.find((option) => option.value === stakeholderValue)?.label ?? ''
            }
          />
        ) : (
          <View style={styles.clientRow}>
            <View style={styles.flex}>
              <SelectInput
                label={t.labels.client}
                options={stakeholderOptions}
                value={stakeholderValue}
                error={errors.stakeholder_id}
                onChange={changeStakeholder}
              />
            </View>
            {canCreateStakeholder ? (
              <IconButton
                icon="plus"
                mode="outlined"
                accessibilityLabel={tips.addClient}
                onPress={onQuickAddOpen}
              />
            ) : null}
          </View>
        )}

        <View>
          <TextInput
            mode="outlined"
            label={t.labels.reference}
            value={header.reference ?? ''}
            error={!!errors.reference}
            style={{ backgroundColor: palette.paper }}
            onChangeText={(reference) => onChange({ reference })}
          />
          <FieldError message={errors.reference} />
        </View>

        {!majorInfoOnly ? (
          <>
            <View>
              <Text style={[styles.label, { color: palette.textSecondary }]}>
                {t.labels.paymentMethod}
              </Text>
              <SegmentedButtons
                value={header.payment_method}
                onValueChange={(value) => onPaymentMethodChange(value as PaymentMethod)}
                buttons={[
                  { value: 'instant', label: t.paymentMethods.instant },
                  // Web lists "On Account" only once a client is picked.
                  ...(header.stakeholder_id
                    ? [{ value: 'on_account', label: t.paymentMethods.onAccount }]
                    : []),
                ]}
              />
              <FieldError message={errors.payment_method} />
            </View>

            {isLoadingReceivableLedgers ? (
              <ProgressBar indeterminate style={styles.progress} />
            ) : (
              <View>
                <SelectInput
                  label={t.labels.account}
                  options={ledgerOptions}
                  value={debitLedger ? String(debitLedger.id) : ''}
                  error={errors.debit_ledger_id}
                  onChange={changeLedger}
                />
              </View>
            )}
          </>
        ) : null}

        <View>
          <SalesPersonField
            label={t.labels.salesPerson}
            value={header.sales_person}
            options={salesPeople}
            loading={isFetchingSalesPeople}
            onChange={(sales_person) => onChange({ sales_person })}
          />
          <FieldError message={errors.sales_person} />
        </View>

        <View>
          <TextInput
            mode="outlined"
            label={t.labels.remarks}
            value={header.remarks ?? ''}
            multiline
            error={!!errors.remarks}
            style={{ backgroundColor: palette.paper }}
            onChangeText={(remarks) => onChange({ remarks })}
          />
          <FieldError message={errors.remarks} />
        </View>
      </Card.Content>
    </Card>
  );
}

function ReadOnlyField({ label, value }: { label: string; value: string }) {
  const { palette } = useAppTheme();
  return (
    <TextInput
      mode="outlined"
      label={label}
      value={value}
      editable={false}
      style={{ backgroundColor: palette.background }}
    />
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <HelperText type="error" visible>
      {message}
    </HelperText>
  );
}

const styles = StyleSheet.create({
  content: { gap: 10 },
  flex: { flex: 1 },
  clientRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  progress: { marginVertical: 20 },
});
