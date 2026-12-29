// Port of live-repo fuelStation/shifts/SaleShiftForm/tabs/CashReconciliation.jsx: the cashier's
// sales and fuel vouchers per fuel, the cash distribution (a main cash ledger that receives what
// is left after the other transactions), the collected amount with its collection ledger, and
// the cash summary with the cashier's over or short.

import React, { useState } from 'react';
import { useFormState, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, Dialog, Icon, IconButton, Portal, Text } from 'react-native-paper';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import ChoiceField from '../fields/ChoiceField';
import NumberField from '../fields/NumberField';
import SectionCard from '../fields/SectionCard';
import ShiftTable from '../fields/ShiftTable';
import TextValueField from '../fields/TextValueField';
import { useShiftForm } from '../ShiftFormContext';
import type { ShiftOtherTransactionValue } from '../shiftForm';
import { CASH_LEDGER_GROUP_ID, cashierRecon, priceOf } from '../shiftMath';

const t = dictionary.fuelStations.shifts;
const v = t.validation;
const tips = dictionary.tooltips;

const SET = { shouldValidate: true, shouldDirty: true } as const;

const isEmptyAmount = (value: unknown) =>
  value === undefined || value === null || value === '' || Number.isNaN(Number(value));

export default function CashReconciliation({ cashierIndex }: { cashierIndex: number }) {
  const { palette } = useAppTheme();
  const { form, station, markChanged } = useShiftForm();
  const { control, getValues, setValue } = form;
  const cashier = useWatch({ control, name: `cashiers.${cashierIndex}` });
  const productPrices = useWatch({ control, name: 'product_prices' }) ?? [];
  const { errors } = useFormState({ control, name: `cashiers.${cashierIndex}` });
  const cashierErrors = errors.cashiers?.[cashierIndex];
  const [leadingZeroOpen, setLeadingZeroOpen] = useState(false);

  if (!cashier) return null;

  const recon = cashierRecon(cashier, station, productPrices);
  const transactions = cashier.other_transactions ?? [];
  const collectedAmount = cashier.collected_amount;
  const collectionLedgerId = cashier.collection_ledger_id ?? null;

  // Web getCashierLedgers: the ledgers of this cashier at the station.
  const cashierLedgers = station.cashiers?.find((item) => item.id === cashier.id)?.ledgers ?? [];
  const mainLedgerOptions = cashierLedgers.filter(
    (ledger) => ledger.ledger_group_id === CASH_LEDGER_GROUP_ID
  );
  const mainLedgerId = cashier.main_ledger?.id ?? null;
  const availableLedgers = cashierLedgers.filter((ledger) => ledger.id !== mainLedgerId);
  const collectionLedgers = (station.collection_ledgers ?? []).filter(
    (ledger) => ledger.ledger_group_id === CASH_LEDGER_GROUP_ID
  );

  // Web main_ledger_amount: what the main ledger receives, kept while a main ledger is chosen.
  const mainLedgerAmount = cashier.main_ledger ? recon.calculatedMainLedgerAmount : 0;

  // Web: over / short against the calculated amount; a collected amount of exactly 0 is short.
  const collected = Number(collectedAmount) || 0;
  const profitLoss = collected - recon.calculatedMainLedgerAmount;
  const isShort = collectedAmount === 0 || profitLoss < 0;
  const profitLossColor = isShort ? palette.error : palette.success;

  // Web's two manual errors under the collection fields.
  const collectedError =
    collectionLedgerId && isEmptyAmount(collectedAmount) ? v.collectedAmountRequired : undefined;
  const ledgerError =
    collectedAmount !== undefined &&
    collectedAmount !== null &&
    collectedAmount !== '' &&
    !collectionLedgerId
      ? v.collectionLedgerRequired
      : undefined;

  const path = `cashiers.${cashierIndex}` as const;

  const setTransactions = (next: ShiftOtherTransactionValue[]) => {
    setValue(`${path}.other_transactions`, next, SET);
    markChanged();
  };

  const updateTransaction = (index: number, change: Partial<ShiftOtherTransactionValue>) => {
    const current = getValues(`${path}.other_transactions`) ?? [];
    setTransactions(current.map((item, i) => (i === index ? { ...item, ...change } : item)));
  };

  // Web handleCollectedAmountChange: no leading zero, '' when emptied, 0 kept with a ledger.
  const changeCollected = (value: number | null, raw: string) => {
    if (/^0[0-9]+/.test(raw)) {
      setValue(`${path}.collected_amount`, '', SET);
      markChanged();
      // Web uses the browser's alert(); mobile shows a dialog.
      setLeadingZeroOpen(true);
      return;
    }
    if (raw === '' || value === null) {
      setValue(`${path}.collected_amount`, '', SET);
    } else {
      setValue(`${path}.collected_amount`, value, SET);
    }
    markChanged();
  };

  const voucherQuantity = (productId: number) =>
    (cashier.fuel_vouchers ?? []).reduce(
      (sum, voucher) => (voucher?.product_id === productId ? sum + (voucher.quantity || 0) : sum),
      0
    );

  const amountColumns = [
    { label: t.labels.product, flex: 1.4 },
    { label: t.recon.qtyL, align: 'right' as const },
    { label: t.labels.amount, align: 'right' as const, flex: 1.3 },
  ];

  return (
    <View style={styles.container}>
      <SectionCard title={t.recon.productsSummary} centered>
        <ShiftTable
          columns={amountColumns}
          rows={recon.products.map((product) => {
            const quantity = recon.productTotals[product.id] || 0;
            const amount = quantity * priceOf(productPrices, product.id);
            return [product.name, quantity.toLocaleString(), amount.toLocaleString()];
          })}
          total={[t.recon.totalSales, '', recon.grandProductsTotal.toLocaleString()]}
        />
      </SectionCard>

      <SectionCard title={t.tabs.fuelVouchers} centered>
        <ShiftTable
          columns={amountColumns}
          rows={recon.products.map((product) => {
            const quantity = voucherQuantity(product.id);
            const amount = quantity * priceOf(productPrices, product.id);
            return [product.name, quantity.toLocaleString(), amount.toLocaleString()];
          })}
          total={[t.recon.totalVouchers, '', recon.grandFuelVoucherTotal.toLocaleString()]}
        />
      </SectionCard>

      <SectionCard title={t.recon.cashDistribution} centered>
        <ChoiceField
          label={t.labels.mainLedger}
          options={mainLedgerOptions.map((ledger) => ({
            value: String(ledger.id),
            label: ledger.name,
          }))}
          value={mainLedgerId ? String(mainLedgerId) : ''}
          clearable
          onChange={(option) => {
            const ledger = option
              ? mainLedgerOptions.find((item) => String(item.id) === option.value)
              : undefined;
            setValue(
              `${path}.main_ledger`,
              ledger
                ? { id: ledger.id, name: ledger.name, amount: recon.calculatedMainLedgerAmount }
                : null,
              SET
            );
            markChanged();
          }}
        />
        <NumberField
          label={t.labels.mainLedgerAmount}
          value={mainLedgerAmount}
          readOnly
          bold
          textColor={recon.calculatedMainLedgerAmount < 0 ? palette.error : palette.success}
        />

        {transactions.map((transaction, index) => {
          const transactionErrors = cashierErrors?.other_transactions?.[index];
          const ledgerId = transaction.ledger_id;
          const ledgerShown = availableLedgers.some((ledger) => ledger.id === ledgerId);
          return (
            <View
              // Web: `other-transaction-{cashier}-{index}-{ledger or 'new'}`.
              key={`other-transaction-${cashierIndex}-${index}-${ledgerId || 'new'}`}
              style={[styles.transaction, { borderColor: palette.divider }]}
            >
              <ChoiceField
                label={t.labels.otherLedger}
                options={availableLedgers.map((ledger) => ({
                  value: String(ledger.id),
                  label: ledger.name,
                }))}
                value={ledgerShown ? String(ledgerId) : ''}
                error={transactionErrors?.ledger_id?.message}
                clearable
                onChange={(option) =>
                  updateTransaction(index, { ledger_id: option ? Number(option.value) : null })
                }
              />
              <TextValueField
                label={t.labels.narration}
                value={transaction.narration ?? ''}
                placeholder={t.labels.enterTransactionDescription}
                onChange={(text) => updateTransaction(index, { narration: text })}
              />
              <View style={styles.amountRow}>
                <View style={styles.grow}>
                  <NumberField
                    label={t.labels.amount}
                    value={transaction.amount}
                    error={transactionErrors?.amount?.message}
                    onChange={(value) => updateTransaction(index, { amount: value ?? '' })}
                  />
                </View>
                <IconButton
                  icon="close-box"
                  iconColor={palette.error}
                  accessibilityLabel={tips.removeThisTransaction}
                  style={styles.remove}
                  onPress={() => {
                    const current = getValues(`${path}.other_transactions`) ?? [];
                    setTransactions(current.filter((_, i) => i !== index));
                  }}
                />
              </View>
            </View>
          );
        })}

        <View style={styles.addRow}>
          <Button
            mode="outlined"
            icon="plus"
            disabled={availableLedgers.length === 0}
            onPress={() => {
              const current = getValues(`${path}.other_transactions`) ?? [];
              setTransactions([...current, { ledger_id: '', amount: '', narration: '' }]);
            }}
          >
            {t.buttons.addOtherTransaction}
          </Button>
        </View>
      </SectionCard>

      <SectionCard title={t.labels.collectedAmount}>
        <ChoiceField
          label={t.labels.collectionLedger}
          options={collectionLedgers.map((ledger) => ({
            value: String(ledger.id),
            label: ledger.name,
          }))}
          value={collectionLedgerId ? String(collectionLedgerId) : ''}
          error={cashierErrors?.collection_ledger_id?.message || ledgerError}
          clearable
          onChange={(option) => {
            setValue(`${path}.collection_ledger_id`, option ? Number(option.value) : null, SET);
            markChanged();
          }}
        />
        <NumberField
          label={t.labels.collectedAmount}
          value={collectedAmount}
          error={
            collectionLedgerId
              ? cashierErrors?.collected_amount?.message || collectedError
              : undefined
          }
          onChange={changeCollected}
        />
      </SectionCard>

      <SectionCard title={t.recon.cashSummary} centered>
        <View style={styles.summaryRow}>
          <Text style={{ color: palette.textPrimary }}>{t.recon.salesAmount}</Text>
          <Text style={{ color: palette.textPrimary }}>
            {recon.grandProductsTotal.toLocaleString()}
          </Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={{ color: palette.textPrimary }}>{t.tabs.fuelVouchers}</Text>
          <Text style={{ color: palette.textPrimary }}>
            {recon.grandFuelVoucherTotal.toLocaleString()}
          </Text>
        </View>
        <View style={[styles.summaryRow, styles.expectedRow, { borderColor: palette.divider }]}>
          <Text style={[styles.bold, { color: palette.textPrimary }]}>{t.recon.expectedCash}</Text>
          <Text style={[styles.bold, { color: palette.primary }]}>
            {mainLedgerAmount.toLocaleString()}
          </Text>
        </View>
        <View style={[styles.summaryRow, styles.overShortRow]}>
          <View style={styles.overShortLabel}>
            <Icon
              source={isShort ? 'trending-down' : 'trending-up'}
              size={18}
              color={profitLossColor}
            />
            <Text style={[styles.bold, { color: profitLossColor }]}>
              {isShort ? t.recon.short : t.recon.over}
            </Text>
          </View>
          <Text style={[styles.bold, { color: profitLossColor }]}>
            {Math.abs(profitLoss).toLocaleString()}
          </Text>
        </View>
      </SectionCard>

      <Portal>
        <Dialog visible={leadingZeroOpen} onDismiss={() => setLeadingZeroOpen(false)}>
          <Dialog.Content>
            <Text>{t.messages.collectedNoLeadingZero}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setLeadingZeroOpen(false)}>{t.mobile.ok}</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  transaction: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, gap: 8 },
  amountRow: { flexDirection: 'row', alignItems: 'flex-start' },
  grow: { flex: 1 },
  remove: { marginTop: 24 },
  addRow: { alignItems: 'flex-end' },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  expectedRow: { borderTopWidth: 2, paddingTop: 8 },
  overShortRow: { alignItems: 'center' },
  overShortLabel: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  bold: { fontFamily: fonts.bold },
});
