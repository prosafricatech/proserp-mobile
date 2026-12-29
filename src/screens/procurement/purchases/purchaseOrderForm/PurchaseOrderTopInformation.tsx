import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { HelperText, IconButton, TextInput } from 'react-native-paper';
import type { Currency, Stakeholder } from '../../../../api/modules/masters/types';
import type { PurchaseOrder } from '../../../../api/modules/procurement/purchaseOrders/services';
import { useAuth } from '../../../../auth/AuthProvider';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../../components/form/CostCenterMultiSelect';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import NumberInput from '../../../../components/form/NumberInput';
import { SelectInput, type SelectOption } from '../../../../components/form/SelectField';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import StakeholderQuickAdd from '../../../masters/stakeholders/StakeholderQuickAdd';
import { useCurrencies } from '../../../masters/currencies/currencyQueries';
import { useOrderStakeholders } from '../purchaseOrderQueries';
import type { OrderErrors, OrderHeader } from './purchaseOrderFormTypes';

const t = dictionary.procurement.forms.purchases.orderForm.labels;
const tips = dictionary.tooltips;
const extra = dictionary.procurementExtra.purchases.form;

const CASH_PURCHASE = 'cash-purchase';

type Props = {
  order: PurchaseOrder | null;
  header: OrderHeader;
  errors: OrderErrors;
  // What is submitted: a supplier account with a currency locks both (web isCurrencyLocked).
  currencyId: number;
  exchangeRate: number | null;
  currencyLocked: boolean;
  addedStakeholder: Stakeholder | null;
  onChange: (patch: Partial<OrderHeader>) => void;
  onCurrencyChange: (currency: Currency) => void;
  // null is "Cash Purchase".
  onStakeholderChange: (stakeholder: Stakeholder | null) => void;
  onStakeholderAdded: (stakeholder: Stakeholder) => void;
  onNotice: (message: string) => void;
};

const currencyLabel = (currency: Currency) => `${currency.name_plural} (${currency.symbol})`;

// Web CostCenterSelector allowSameType={false}: one cost center per type, the first one kept.
const oneCostCenterPerType = (costCenters: CostCenterOption[]) =>
  costCenters.filter(
    (costCenter, index, list) => list.findIndex((other) => other.type === costCenter.type) === index
  );

// Port of live-repo procurement/purchases/purchaseOrderForm/PurchaseOrderTopInformation.jsx:
// order date, vendor (or Cash Purchase, with supplier quick add), reference, date required,
// currency, exchange rate and cost centers.
export default function PurchaseOrderTopInformation({
  order,
  header,
  errors,
  currencyId,
  exchangeRate,
  currencyLocked,
  addedStakeholder,
  onChange,
  onCurrencyChange,
  onStakeholderChange,
  onStakeholderAdded,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const canCashPurchase = checkOrganizationPermission(PERMISSIONS.PURCHASES_INSTANT_PAY);
  const canCreateStakeholder = checkOrganizationPermission(PERMISSIONS.STAKEHOLDERS_CREATE);
  const [quickAddVisible, setQuickAddVisible] = useState(false);
  const currencies = useCurrencies();
  const { stakeholders } = useOrderStakeholders();

  // ---------- options ----------
  const stakeholderList = useMemo(() => {
    const list = stakeholders.filter((stakeholder) => stakeholder.id !== addedStakeholder?.id);
    return addedStakeholder?.id ? [...list, addedStakeholder] : list;
  }, [stakeholders, addedStakeholder]);

  const stakeholderOptions: SelectOption[] = useMemo(() => {
    const options = stakeholderList.map((stakeholder) => ({
      value: String(stakeholder.id),
      label: `${stakeholder.name}${stakeholder.phone ? ` (${stakeholder.phone})` : ''}`,
    }));
    // The saved supplier stays visible while the list loads.
    const saved = order?.stakeholder;
    if (saved?.id && !options.some((option) => option.value === String(saved.id))) {
      options.unshift({ value: String(saved.id), label: saved.name ?? '' });
    }
    return canCashPurchase
      ? [{ value: CASH_PURCHASE, label: t.cashPurchase }, ...options]
      : options;
  }, [stakeholderList, order, canCashPurchase]);

  const stakeholderValue = header.stakeholder_id
    ? String(header.stakeholder_id)
    : canCashPurchase
      ? CASH_PURCHASE
      : '';

  const currencyOptions: SelectOption[] = useMemo(
    () =>
      currencies.map((currency) => ({
        value: String(currency.id),
        label: currencyLabel(currency),
      })),
    [currencies]
  );
  const selectedCurrency = currencies.find((currency) => Number(currency.id) === currencyId);

  // ---------- dates ----------
  const minDate = checkOrganizationPermission(PERMISSIONS.PURCHASES_BACKDATE)
    ? (organization?.recording_start_date ?? undefined)
    : dayjs().startOf('day').toISOString();
  const maxDate = checkOrganizationPermission(PERMISSIONS.PURCHASES_POSTDATE)
    ? dayjs().add(10, 'year').endOf('year').toISOString()
    : dayjs().endOf('day').toISOString();

  // ---------- handlers ----------
  const changeStakeholder = (option: SelectOption) => {
    if (option.value === CASH_PURCHASE) {
      onStakeholderChange(null);
      return;
    }
    const stakeholder =
      stakeholderList.find((candidate) => String(candidate.id) === option.value) ??
      (order?.stakeholder as Stakeholder | undefined);
    if (stakeholder) onStakeholderChange(stakeholder);
  };

  return (
    <View style={styles.container}>
      <DateTimeInput
        label={t.orderDate}
        value={header.order_date}
        minDate={minDate}
        maxDate={maxDate}
        error={errors.order_date}
        onChange={(order_date) => onChange({ order_date })}
      />

      {quickAddVisible ? (
        <StakeholderQuickAdd
          createPayable
          onCancel={() => setQuickAddVisible(false)}
          onAdded={(stakeholder) => {
            onStakeholderAdded(stakeholder);
            setQuickAddVisible(false);
          }}
          onNotice={onNotice}
        />
      ) : (
        <View style={styles.supplierRow}>
          <View style={styles.flex}>
            <SelectInput
              label={t.vendor}
              options={stakeholderOptions}
              value={stakeholderValue}
              // Web blocks the submit without a visible message; mobile shows it here.
              error={errors.stakeholder_ledger_id}
              onChange={changeStakeholder}
            />
          </View>
          {canCreateStakeholder ? (
            <IconButton
              icon="plus"
              mode="outlined"
              accessibilityLabel={tips.addSupplier}
              onPress={() => setQuickAddVisible(true)}
            />
          ) : null}
        </View>
      )}

      <TextInput
        mode="outlined"
        label={t.reference}
        value={header.reference ?? ''}
        onChangeText={(reference) => onChange({ reference })}
        style={{ backgroundColor: palette.paper }}
      />

      <DateTimeInput
        label={t.dateRequired}
        value={header.date_required}
        withTime={false}
        minDate={order ? order.order_date : undefined}
        // WEB-QUIRK: the date required picker shows the order date's error.
        error={errors.order_date}
        onChange={(date_required) => onChange({ date_required })}
      />

      {currencyLocked ? (
        <TextInput
          mode="outlined"
          label={extra.currency}
          value={selectedCurrency ? currencyLabel(selectedCurrency) : ''}
          disabled
        />
      ) : (
        <SelectInput
          label={extra.currency}
          options={currencyOptions}
          value={String(currencyId || 1)}
          error={errors.currency_id}
          onChange={(option) => {
            const currency = currencies.find((candidate) => String(candidate.id) === option.value);
            if (currency) onCurrencyChange(currency);
          }}
        />
      )}
      {currencyLocked && errors.currency_id ? (
        <HelperText type="error" visible>
          {errors.currency_id}
        </HelperText>
      ) : null}

      {/* WEB-QUIRK: any currency id above 1 is treated as a foreign currency. */}
      {currencyId > 1 ? (
        currencyLocked ? (
          <TextInput
            mode="outlined"
            label={t.exchangeRate}
            value={exchangeRate != null ? exchangeRate.toLocaleString('en-US') : ''}
            disabled
          />
        ) : (
          <NumberInput
            label={t.exchangeRate}
            value={exchangeRate}
            error={errors.exchange_rate}
            onChange={(value) => onChange({ exchange_rate: value })}
          />
        )
      ) : null}
      {currencyId > 1 && currencyLocked && errors.exchange_rate ? (
        <HelperText type="error" visible>
          {errors.exchange_rate}
        </HelperText>
      ) : null}

      <View>
        <CostCenterMultiSelect
          label={t.costCenters}
          value={header.cost_centers}
          onChange={(value) => onChange({ cost_centers: oneCostCenterPerType(value) })}
        />
        {errors.cost_centers ? (
          <HelperText type="error" visible>
            {errors.cost_centers}
          </HelperText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  flex: { flex: 1 },
  supplierRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
