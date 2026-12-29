// Port of live-repo fuelStation/shifts/SaleShiftForm/tabs/fuelVouchers/FuelVouchers.jsx: the form
// that adds a fuel voucher, or edits one row: a client (or 'Calibration/Internal use') or an
// expense ledger, the fuel, litres and amount (each computed from the other at the shift price),
// a reference and a narration. With an expense ledger, the discount calculator sets the litres.

import { yupResolver } from '@hookform/resolvers/yup';
import React, { useMemo, useState } from 'react';
import { type Resolver, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton, ProgressBar, Text } from 'react-native-paper';
import * as yup from 'yup';
import type { LedgerOption } from '../../../../../../api/modules/accounts/ledgers/services';
import type { ProductSellingPrice } from '../../../../../../api/modules/fuelStations/types';
import type { Stakeholder } from '../../../../../../api/modules/masters/types';
import { useAuth } from '../../../../../../auth/AuthProvider';
import InlineAlert from '../../../../../../components/common/InlineAlert';
import { PERMISSIONS } from '../../../../../../constants/permissions';
import { dictionary } from '../../../../../../i18n';
import { useAppTheme } from '../../../../../../theme/ThemeProvider';
import StakeholderQuickAdd from '../../../../../masters/stakeholders/StakeholderQuickAdd';
import { useStakeholderOptionsQuery } from '../../../../../masters/stakeholders/stakeholderQueries';
import FuelLedgerSelect from '../../../../shared/FuelLedgerSelect';
import ChoiceField from '../../fields/ChoiceField';
import NumberField from '../../fields/NumberField';
import TextValueField from '../../fields/TextValueField';
import { useShiftForm } from '../../ShiftFormContext';
import type { ShiftVoucherValue, VoucherStakeholder } from '../../shiftForm';
import { type CashierPumpProduct, priceOf } from '../../shiftMath';
import DiscountCalculatorDialog from './DiscountCalculatorDialog';

const t = dictionary.fuelStations.shifts;
const v = t.validation;
const tips = dictionary.tooltips;

/** Web's `iu` option. Its name is what the validation checks, so it stays in English. */
export const INTERNAL_USE_NAME = 'Calibration/Internal use';
const INTERNAL_USE: VoucherStakeholder = { id: null, name: INTERNAL_USE_NAME };
const INTERNAL_USE_VALUE = 'internal-use';

type Values = {
  stakeholder: VoucherStakeholder | null;
  stakeholder_id: number | null;
  expense_ledger: { id: number; name: string } | null;
  expense_ledger_id: number | null;
  product_id: number | null;
  quantity: number | null;
  amount: number | null;
  reference: string | null;
  narration: string | null;
};

const schema = yup
  .object({
    product_id: yup.number().required(v.productRequired).typeError(v.productRequired),
    quantity: yup
      .number()
      .required(v.quantityRequired)
      .positive(v.quantityRequired)
      .typeError(v.quantityRequired),
    stakeholder_id: yup.mixed().nullable(),
    expense_ledger_id: yup.mixed().nullable(),
  })
  .test('stakeholder-or-expense-required', v.stakeholderOrExpense, function (value) {
    const values = value as unknown as Values;
    if (values.stakeholder && values.stakeholder.name === INTERNAL_USE_NAME) return true;
    if (!!values.stakeholder_id || !!values.expense_ledger_id) return true;
    return this.createError({ path: 'clientOrExpense', message: v.stakeholderOrExpense });
  });

const resolver = yupResolver(schema) as unknown as Resolver<Values>;

const EMPTY: Values = {
  stakeholder: null,
  stakeholder_id: null,
  expense_ledger: null,
  expense_ledger_id: null,
  product_id: null,
  quantity: null,
  amount: null,
  reference: null,
  narration: null,
};

// Web defaultValues for a row being edited. A row without client and expense ledger is an
// internal-use voucher, so it opens with that option picked.
function defaultsOf(voucher: ShiftVoucherValue | undefined, prices: ProductSellingPrice[]): Values {
  if (!voucher) return EMPTY;
  const stakeholderId = voucher.stakeholder?.id ?? voucher.stakeholder_id ?? null;
  const expenseLedgerId = voucher.expense_ledger?.id ?? voucher.expense_ledger_id ?? null;
  return {
    stakeholder: voucher.stakeholder ?? (!stakeholderId && !expenseLedgerId ? INTERNAL_USE : null),
    stakeholder_id: stakeholderId,
    expense_ledger: voucher.expense_ledger ?? null,
    expense_ledger_id: expenseLedgerId,
    product_id: voucher.product_id,
    quantity: voucher.quantity,
    amount: priceOf(prices, voucher.product_id) * voucher.quantity,
    reference: voucher.reference ?? null,
    narration: voucher.narration ?? null,
  };
}

const stakeholderLabel = (stakeholder: { name: string; phone?: string | null }) =>
  `${stakeholder.name}${stakeholder.phone ? ` (${stakeholder.phone})` : ''}`;

type Props = {
  cashierPumpProducts: CashierPumpProduct[];
  productPrices: ProductSellingPrice[];
  /** The row being edited; without it the form adds a voucher. */
  voucher?: ShiftVoucherValue;
  onSave: (voucher: ShiftVoucherValue) => void;
  onClose?: () => void;
};

export default function FuelVouchers({
  cashierPumpProducts,
  productPrices,
  voucher,
  onSave,
  onClose,
}: Props) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const { notify } = useShiftForm();
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [addedStakeholder, setAddedStakeholder] = useState<VoucherStakeholder | null>(null);
  const [discountOpen, setDiscountOpen] = useState(false);

  const {
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors },
  } = useForm<Values>({ resolver, defaultValues: defaultsOf(voucher, productPrices) });

  // Web StakeholderSelectProvider (['stakeholders', 'all']). Not saved on the device: offline the
  // list waits for the network, and a row keeps the client it already has.
  const stakeholdersQuery = useStakeholderOptionsQuery('all');

  const stakeholder = useWatch({ control, name: 'stakeholder' });
  const stakeholderId = useWatch({ control, name: 'stakeholder_id' });
  const expenseLedgerId = useWatch({ control, name: 'expense_ledger_id' });
  const productId = useWatch({ control, name: 'product_id' });
  const quantity = useWatch({ control, name: 'quantity' });
  const amount = useWatch({ control, name: 'amount' });
  const reference = useWatch({ control, name: 'reference' });
  const narration = useWatch({ control, name: 'narration' });
  const selectedProductPrice = priceOf(productPrices, productId);

  // Web StakeholderSelector options: the internal-use option, the clients, the client just added.
  const stakeholderChoices = useMemo(() => {
    const list: VoucherStakeholder[] = (stakeholdersQuery.data ?? [])
      .filter((item: Stakeholder) => Number(item.id) !== addedStakeholder?.id)
      .map((item: Stakeholder) => ({ id: Number(item.id), name: item.name, phone: item.phone }));
    if (addedStakeholder?.id) list.push(addedStakeholder);
    if (stakeholder?.id && !list.some((item) => item.id === stakeholder.id)) list.push(stakeholder);
    return list;
  }, [stakeholdersQuery.data, addedStakeholder, stakeholder]);

  const stakeholderOptions = [
    { value: INTERNAL_USE_VALUE, label: t.hardcoded.calibrationInternalUse },
    ...stakeholderChoices.map((item) => ({
      value: String(item.id),
      label: stakeholderLabel(item),
    })),
  ];
  const stakeholderValue = stakeholder
    ? stakeholder.id === null
      ? INTERNAL_USE_VALUE
      : String(stakeholder.id)
    : '';

  const productOptions = cashierPumpProducts.map((product) => ({
    value: String(product.id),
    label: product.name,
  }));

  const pickStakeholder = (next: VoucherStakeholder | null) => {
    setValue('stakeholder', next);
    setValue('stakeholder_id', next ? next.id : null, { shouldDirty: true, shouldValidate: true });
  };

  // Web calculateAndSetValues: litres and amount follow each other at the shift price.
  const fromQuantity = (value: number | null) => {
    setValue('quantity', value, { shouldValidate: true, shouldDirty: true });
    if (productId && productPrices.some((price) => price?.product_id === productId)) {
      setValue('amount', value === null ? null : value * selectedProductPrice);
    }
  };
  const fromAmount = (value: number | null) => {
    setValue('amount', value, { shouldValidate: true, shouldDirty: true });
    if (productId && productPrices.some((price) => price?.product_id === productId)) {
      setValue('quantity', value === null ? null : value / selectedProductPrice);
    }
  };

  // Web updateItems: the edited row keeps its id; the add form empties again.
  const apply = (values: Values) => {
    const item: ShiftVoucherValue = {
      stakeholder: values.stakeholder,
      stakeholder_id: values.stakeholder_id,
      expense_ledger: values.expense_ledger,
      expense_ledger_id: values.expense_ledger_id,
      product_id: values.product_id as number,
      quantity: values.quantity as number,
      amount: values.amount,
      reference: values.reference,
      narration: values.narration,
    };
    onSave(voucher?.id ? { ...item, id: voucher.id } : item);
    reset(EMPTY);
    setAddedStakeholder(null);
  };

  const canAddClient = checkOrganizationPermission(PERMISSIONS.STAKEHOLDERS_CREATE);
  const clientOrExpenseError = (errors as { clientOrExpense?: { message?: string } })
    .clientOrExpense?.message;

  return (
    <View style={[styles.form, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      {clientOrExpenseError ? (
        <InlineAlert severity="error">{clientOrExpenseError}</InlineAlert>
      ) : null}

      {!quickAddOpen && !expenseLedgerId ? (
        <View style={styles.row}>
          <View style={styles.grow}>
            <ChoiceField
              label={t.labels.client}
              options={stakeholderOptions}
              value={stakeholderValue}
              error={errors.stakeholder_id?.message}
              clearable
              onChange={(option) => {
                if (!option) pickStakeholder(null);
                else if (option.value === INTERNAL_USE_VALUE) pickStakeholder(INTERNAL_USE);
                else {
                  pickStakeholder(
                    stakeholderChoices.find((item) => String(item.id) === option.value) ?? null
                  );
                }
              }}
            />
            {stakeholdersQuery.isFetching ? (
              <ProgressBar indeterminate color={palette.primary} />
            ) : null}
            {stakeholdersQuery.data === undefined && stakeholdersQuery.fetchStatus === 'paused' ? (
              <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                {dictionary.offline.status.offline}
              </Text>
            ) : null}
          </View>
          {canAddClient ? (
            <IconButton
              icon="plus"
              accessibilityLabel={tips.addClient}
              style={styles.addClient}
              onPress={() => setQuickAddOpen(true)}
            />
          ) : null}
        </View>
      ) : null}

      {quickAddOpen ? (
        <StakeholderQuickAdd
          createReceivable
          onCancel={() => setQuickAddOpen(false)}
          onNotice={notify}
          onAdded={(added) => {
            const next = { id: Number(added.id), name: added.name, phone: added.phone };
            setAddedStakeholder(next);
            setValue('stakeholder_id', next.id);
            setValue('stakeholder', next);
            setQuickAddOpen(false);
          }}
        />
      ) : null}

      {!stakeholderId ? (
        <View style={styles.row}>
          <View style={styles.grow}>
            <FuelLedgerSelect
              label={t.labels.expenseLedger}
              allowedGroups={['Expenses']}
              value={expenseLedgerId}
              error={errors.expense_ledger_id?.message}
              onChange={(ledger: LedgerOption | null) => {
                setValue('expense_ledger', ledger ? { id: ledger.id, name: ledger.name } : null);
                setValue('expense_ledger_id', ledger ? ledger.id : null, {
                  shouldValidate: true,
                  shouldDirty: true,
                });
              }}
            />
          </View>
          {expenseLedgerId ? (
            <IconButton
              icon="close-circle-outline"
              size={22}
              iconColor={palette.textSecondary}
              accessibilityLabel={`${t.mobile.clear} ${t.labels.expenseLedger}`}
              style={styles.clear}
              onPress={() => {
                setValue('expense_ledger', null);
                setValue('expense_ledger_id', null, { shouldValidate: true, shouldDirty: true });
              }}
            />
          ) : null}
        </View>
      ) : null}

      <ChoiceField
        label={t.labels.fuel}
        options={productOptions}
        value={productId ? String(productId) : ''}
        error={errors.product_id?.message}
        clearable
        onChange={(option) => {
          // WEB-QUIRK: web runs calculateAndSetValues('amount', 0) before the new fuel is set, so
          // with a priced fuel already picked the litres go back to 0 and the amount stays.
          if (productId && productPrices.some((price) => price?.product_id === productId)) {
            setValue('quantity', 0);
          }
          setValue('product_id', option ? Number(option.value) : null, {
            shouldValidate: true,
            shouldDirty: true,
          });
        }}
      />
      <NumberField
        label={t.labels.quantity}
        value={quantity}
        disabled={!productId}
        error={errors.quantity?.message}
        onChange={(value) => fromQuantity(value)}
      />
      <View style={styles.row}>
        <View style={styles.grow}>
          <NumberField
            label={t.labels.amountTzs}
            value={amount ?? 0}
            onChange={(value) => fromAmount(value)}
          />
        </View>
        {expenseLedgerId ? (
          <IconButton
            icon="calculator-variant-outline"
            iconColor={palette.primary}
            accessibilityLabel={tips.openDiscountCalculator}
            style={styles.calculator}
            onPress={() => setDiscountOpen(true)}
          />
        ) : null}
      </View>
      <TextValueField
        label={t.labels.reference}
        value={reference}
        onChange={(text) =>
          setValue('reference', text ? text : null, { shouldValidate: true, shouldDirty: true })
        }
      />
      <TextValueField
        label={t.labels.narration}
        value={narration}
        multiline
        onChange={(text) =>
          setValue('narration', text ? text : null, { shouldValidate: true, shouldDirty: true })
        }
      />

      <View style={styles.actions}>
        {voucher && onClose ? (
          <IconButton
            icon="close-box"
            iconColor={palette.success}
            accessibilityLabel={tips.closeEdit}
            onPress={onClose}
          />
        ) : null}
        <Button
          mode="contained"
          icon={voucher ? 'check' : 'plus'}
          onPress={() => void handleSubmit(apply)()}
        >
          {voucher ? t.buttons.done : t.buttons.add}
        </Button>
      </View>

      <DiscountCalculatorDialog
        open={discountOpen}
        onClose={() => setDiscountOpen(false)}
        productPrice={selectedProductPrice}
        onSubmit={({ netAmount }) => {
          setValue('quantity', selectedProductPrice ? netAmount / selectedProductPrice : 0, {
            shouldValidate: true,
            shouldDirty: true,
          });
          setValue('amount', netAmount, { shouldValidate: true, shouldDirty: true });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  grow: { flex: 1 },
  addClient: { marginTop: 24 },
  clear: { marginTop: 26, marginRight: -4 },
  calculator: { marginTop: 22 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8 },
});
