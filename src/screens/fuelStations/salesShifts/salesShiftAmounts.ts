// Port of the sums live-repo's shift document repeats in every file (shifts/preview/
// SalesShiftOnScreen, SalesShiftPDF, CashierListSummaryOnScreen / PDF and the salesShifts Excel
// exporter each carry their own calculateCashierTotals). One copy here, with web's rules:
// - a product's price is the shift's fuel price for it, 0 when there is none;
// - a "-" tank adjustment adds its value to what the cashier owes, a "+" one takes it off;
// - expected = pump sales + adjustments - fuel vouchers - other transactions;
// - short/over = collected - expected.
// Web crashes or shows NaN where a price, a ledger or a collected amount is missing; these
// helpers count such a value as 0 instead.

import type {
  SalesShiftDetail,
  ShiftCashier,
  ShiftOtherTransaction,
  ShiftPaymentReceived,
  ShiftPumpReading,
  ShiftTank,
} from '../../../api/modules/fuelStations/types';

/** A ledger of the chart of accounts, as the shift document reads it. */
export type ShiftLedger = { id: number; name: string; ledger_group_id?: number | null };

/** A payment received with its ledgers found in the chart of accounts (web credit/debitLedger). */
export type ShiftPayment = ShiftPaymentReceived & {
  creditLedger?: ShiftLedger;
  debitLedger?: ShiftLedger;
};

/** One line of a "Description | Count | Amount" summary. */
export type CountedAmount = { type: string; count: number; totalAmount: number };

/** Web's cash ledgers: a payment received into one of them is a cash payment. */
export const CASH_LEDGER_GROUP_ID = 13;

export const sum = <T>(items: readonly T[] | null | undefined, value: (item: T) => number) =>
  (items ?? []).reduce((total, item) => total + value(item), 0);

/** The shift's price of a product (web `fuel_prices.find(...)?.price || 0`). */
export const priceOf = (shift: SalesShiftDetail, productId: number) =>
  shift.fuel_prices?.find((fuelPrice) => fuelPrice.product_id === productId)?.price || 0;

/** Litres a pump sold: closing - opening. */
export const pumpDifference = (reading: ShiftPumpReading) =>
  (reading.closing || 0) - (reading.opening || 0);

/**
 * Web SalesShiftsItemAction: the payments received with their ledgers, and the cash ones among
 * them (paid into a ledger of group 13).
 */
export function shiftPayments(shift: SalesShiftDetail, ledgers: readonly ShiftLedger[]) {
  const byId = new Map(ledgers.map((ledger) => [ledger.id, ledger]));
  const payments: ShiftPayment[] = (shift.payments_received ?? []).map((payment) => ({
    ...payment,
    creditLedger: byId.get(payment.credit_ledger_id),
    debitLedger: byId.get(payment.debit_ledger_id),
  }));
  const cashPayments = payments.filter(
    (payment) => payment.debitLedger?.ledger_group_id === CASH_LEDGER_GROUP_ID
  );
  return { payments, cashPayments };
}

/** Web calculateCashierTotals, with the cashier's expected cash and short/over. */
export function cashierTotals(shift: SalesShiftDetail, cashier: ShiftCashier) {
  const totalProductsAmount = sum(
    cashier.pump_readings,
    (reading) => pumpDifference(reading) * priceOf(shift, reading.product_id)
  );
  const adjustmentsAmount = sum(cashier.tank_adjustments, (adjustment) => {
    const value = adjustment.quantity * priceOf(shift, adjustment.product_id);
    if (adjustment.operator === '-') return value;
    if (adjustment.operator === '+') return -value;
    return 0;
  });
  const totalFuelVouchersAmount = sum(
    cashier.fuel_vouchers,
    (voucher) => voucher.quantity * priceOf(shift, voucher.product_id)
  );
  const otherTransactionsTotal = sum(
    cashier.other_transactions,
    (transaction) => transaction.amount || 0
  );
  const expectedAmount =
    totalProductsAmount + adjustmentsAmount - totalFuelVouchersAmount - otherTransactionsTotal;
  const collectedAmount = cashier.collected_amount ?? 0;

  return {
    totalProductsAmount,
    adjustmentsAmount,
    totalFuelVouchersAmount,
    otherTransactionsTotal,
    expectedAmount,
    collectedAmount,
    shortOrOver: collectedAmount - expectedAmount,
  };
}

/** The whole shift's expected and collected cash, and the payments received totals. */
export function shiftTotals(
  shift: SalesShiftDetail,
  cashPayments: readonly ShiftPayment[],
  payments: readonly ShiftPayment[]
) {
  const cashiers = shift.cashiers ?? [];
  const totalExpectedAmount = sum(
    cashiers,
    (cashier) => cashierTotals(shift, cashier).expectedAmount
  );
  const totalCollectedAmount = sum(cashiers, (cashier) => cashier.collected_amount ?? 0);

  return {
    totalExpectedAmount,
    totalCollectedAmount,
    totalShortOrOver: totalCollectedAmount - totalExpectedAmount,
    paymentsReceivedTotal: sum(cashPayments, (payment) => payment.amount || 0),
    allPaymentsTotal: sum(payments, (payment) => payment.amount || 0),
  };
}

/** Other transactions grouped by their ledger's name (web's cashDistributionSummary). */
export function transactionsByLedger(transactions: readonly ShiftOtherTransaction[]) {
  const groups = new Map<string, CountedAmount>();
  transactions.forEach((transaction) => {
    const type = transaction.debit_ledger?.name ?? '';
    const group = groups.get(type) ?? { type, count: 0, totalAmount: 0 };
    group.count += 1;
    group.totalAmount += transaction.amount || 0;
    groups.set(type, group);
  });
  return [...groups.values()];
}

/** Every cashier's pump sales by product name, as an amount (web pumpSummary). */
export function pumpSalesByProduct(
  shift: SalesShiftDetail,
  productName: (productId: number) => string
) {
  const groups = new Map<string, { type: string; totalAmount: number }>();
  (shift.cashiers ?? [])
    .flatMap((cashier) => cashier.pump_readings ?? [])
    .forEach((reading) => {
      const type = productName(reading.product_id);
      const group = groups.get(type) ?? { type, totalAmount: 0 };
      group.totalAmount += pumpDifference(reading) * priceOf(shift, reading.product_id);
      groups.set(type, group);
    });
  return [...groups.values()];
}

/**
 * A cashier's tank adjustments summed by tank (web groupedAdjustments): litres ("-" adds, any
 * other operator takes off) and their value at the price of the tank's product. Tanks the shift
 * does not list are left out, as on web.
 */
export function adjustmentsByTank(shift: SalesShiftDetail, cashier: ShiftCashier) {
  const quantities = new Map<number, number>();
  (cashier.tank_adjustments ?? []).forEach((adjustment) => {
    const quantity = adjustment.operator === '-' ? adjustment.quantity : -adjustment.quantity;
    quantities.set(adjustment.tank_id, (quantities.get(adjustment.tank_id) ?? 0) + quantity);
  });

  return [...quantities.entries()].flatMap(([tankId, totalQuantity]) => {
    const tank = shift.shift_tanks?.find((shiftTank) => shiftTank.id === tankId);
    if (!tank) return [];
    const price = tank.product ? priceOf(shift, tank.product.id) : 0;
    return [{ tankName: tank.name ?? '', totalQuantity, totalAmount: totalQuantity * price }];
  });
}

/**
 * One row of a cashier's detailed pump readings. Web prices it by the reading's product and adds
 * the cashier's tank adjustments of that product to the litres ("+" takes off, "-" adds).
 */
export function detailedPumpRow(
  shift: SalesShiftDetail,
  cashier: ShiftCashier,
  reading: ShiftPumpReading
) {
  const productId = reading.product?.id ?? reading.product_id;
  const price = priceOf(shift, productId);
  const adjustmentsQuantity = sum(
    (cashier.tank_adjustments ?? []).filter((adjustment) => adjustment.product_id === productId),
    (adjustment) => {
      if (adjustment.operator === '+') return -adjustment.quantity;
      if (adjustment.operator === '-') return adjustment.quantity;
      return 0;
    }
  );
  const difference = pumpDifference(reading);
  return { difference, price, totalAmount: (difference + adjustmentsQuantity) * price };
}

// JavaScript's `value < 1`: true for null (0 < 1), false for a missing value.
const belowOne = (value: number | null | undefined) => value !== undefined && Number(value) < 1;

/** Web hides the dipping table when a tank has no opening or closing dipping (below 1). */
export const hideDippingTable = (shift: SalesShiftDetail) =>
  (shift.shift_tanks ?? []).some(
    (tank: ShiftTank) => belowOne(tank.opening_reading) || belowOne(tank.closing_reading)
  );
