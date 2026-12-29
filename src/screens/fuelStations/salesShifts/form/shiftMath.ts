// Port of the sums in live-repo fuelStation/shifts/SaleShiftForm: CashierAccordion's
// cashierPumpProducts, CashReconciliation's per-cashier totals and ShiftSummary's shift totals.
// Pure functions over the form values, so the tabs, the summary and the request body agree.

import type {
  FuelPump,
  FuelProduct,
  FuelStation,
  ProductSellingPrice,
} from '../../../../api/modules/fuelStations/types';
import type { ShiftCashierValue, ShiftPaymentValue } from './shiftForm';

/** A ledger of the chart of accounts as the summary reads it (cash ledgers have group 13). */
export type SummaryLedger = { id: number; name: string; ledger_group_id?: number | null };

/** Web's cash ledgers: the ledger group the summary and the reconciliation look for. */
export const CASH_LEDGER_GROUP_ID = 13;

type Prices = readonly ProductSellingPrice[] | null | undefined;

/** Web getProductPrice: the shift price of a product, 0 without one. */
export const priceOf = (prices: Prices, productId: number | null | undefined) =>
  (prices ?? []).find((price) => price?.product_id === productId)?.price || 0;

/** ShiftSummary's sanitizedNumber: null, undefined, '' and NaN count as 0. */
export const toAmount = (value: unknown) => {
  if (value === null || value === undefined || value === '') return 0;
  const number = Number(value);
  return Number.isNaN(number) ? 0 : number;
};

// ---------- CashierAccordion ----------

/** A station product the cashier has pumps for, with the tanks of those pumps. */
export type CashierPumpProduct = FuelProduct & { tankIds: number[] };

/** Web cashierPumpProducts: the station products among the cashier's selected pumps. */
export function cashierPumpProducts(
  station: FuelStation,
  selectedPumps: readonly number[]
): CashierPumpProduct[] {
  const pumps = station.fuel_pumps ?? [];
  return (station.products ?? []).flatMap((product) => {
    const productPumps = selectedPumps
      .map((pumpId) => pumps.find((pump) => pump.id === pumpId && pump.product_id === product.id))
      .filter((pump): pump is FuelPump => !!pump);
    if (productPumps.length === 0) return [];
    return [{ ...product, tankIds: productPumps.map((pump) => pump.tank_id).filter(Boolean) }];
  });
}

// ---------- CashReconciliation ----------

export type CashierRecon = {
  products: CashierPumpProduct[];
  /** Litres per product: pump sales, plus "-" adjustments, minus "+" adjustments. */
  productTotals: Record<number, number>;
  /** Voucher value per product. */
  voucherTotals: Record<number, number>;
  grandProductsTotal: number;
  grandFuelVoucherTotal: number;
  cashRemaining: number;
  otherTransactionsTotal: number;
  /** What the main ledger receives: cash remaining less the other transactions. */
  calculatedMainLedgerAmount: number;
};

/** Web CashReconciliation's totals for one cashier. */
export function cashierRecon(
  cashier: ShiftCashierValue,
  station: FuelStation,
  prices: Prices
): CashierRecon {
  const products = cashierPumpProducts(station, cashier.selected_pumps ?? []);
  const readings = cashier.pump_readings ?? [];
  const vouchers = cashier.fuel_vouchers ?? [];

  const voucherTotals: Record<number, number> = {};
  if (vouchers.length && (prices ?? []).length) {
    vouchers.forEach((voucher) => {
      const productId = voucher?.product_id;
      if (!productId) return;
      const quantity = voucher?.quantity || 0;
      voucherTotals[productId] =
        (voucherTotals[productId] || 0) + quantity * priceOf(prices, productId);
    });
  }

  const productTotals: Record<number, number> = {};
  (station.fuel_pumps ?? []).forEach((pump) => {
    const productId = pump?.product_id;
    if (!productId) return;
    const reading = readings.find((item) => item?.fuel_pump_id === pump.id);
    const sold = (reading?.closing || 0) - (reading?.opening || 0) || 0;
    productTotals[productId] = (productTotals[productId] || 0) + sold;
  });
  (cashier.adjustments ?? []).forEach((adjustment) => {
    const productId = adjustment?.product_id;
    if (!productId) return;
    const quantity = adjustment?.quantity || 0;
    if (adjustment.operator === '-') {
      productTotals[productId] = (productTotals[productId] || 0) + quantity;
    } else if (adjustment.operator === '+') {
      productTotals[productId] = (productTotals[productId] || 0) - quantity;
    }
  });

  const grandFuelVoucherTotal = Object.values(voucherTotals).reduce(
    (sum, value) => sum + (value || 0),
    0
  );
  const grandProductsTotal = products.reduce(
    (sum, product) => sum + (productTotals[product.id] || 0) * priceOf(prices, product.id),
    0
  );
  const cashRemaining = grandProductsTotal - grandFuelVoucherTotal;
  const otherTransactionsTotal = (cashier.other_transactions ?? []).reduce(
    (sum, transaction) => sum + toAmount(transaction?.amount),
    0
  );

  return {
    products,
    productTotals,
    voucherTotals,
    grandProductsTotal,
    grandFuelVoucherTotal,
    cashRemaining,
    otherTransactionsTotal,
    calculatedMainLedgerAmount: cashRemaining - otherTransactionsTotal,
  };
}

/** The main ledger amount the reconciliation shows (web main_ledger_amount). */
export const calculateMainLedgerAmount = (
  cashier: ShiftCashierValue,
  station: FuelStation,
  prices: Prices
) => cashierRecon(cashier, station, prices).calculatedMainLedgerAmount;

// ---------- ShiftSummary ----------

export type ShiftSummaryInput = {
  cashiers: ShiftCashierValue[];
  prices: Prices;
  payments: ShiftPaymentValue[];
};

/** Web ShiftSummary's figures, in the order its cards use them. */
export function shiftSummary(
  { cashiers, prices, payments }: ShiftSummaryInput,
  station: FuelStation,
  ledgers: readonly SummaryLedger[]
) {
  const pumps = station.fuel_pumps ?? [];
  const products = station.products ?? [];
  const ledgerOf = (id: unknown) => ledgers.find((ledger) => ledger.id === id);

  // Web reads main_ledger_amount, which CashReconciliation keeps while a main ledger is set.
  const mainLedgerAmountOf = (cashier: ShiftCashierValue) =>
    cashier.main_ledger ? calculateMainLedgerAmount(cashier, station, prices) : undefined;

  // Sales of the cashier's selected pumps (web counts them this way in the summary).
  const pumpSales = (cashier: ShiftCashierValue, each: (productId: number, sold: number) => void) =>
    (cashier.selected_pumps ?? []).forEach((pumpId) => {
      const pump = pumps.find((item) => item.id === pumpId);
      if (!pump) return;
      const reading = (cashier.pump_readings ?? []).find((item) => item?.fuel_pump_id === pumpId);
      if (reading)
        each(pump.product_id, toAmount(reading.closing) - toAmount(reading.opening) || 0);
    });

  const isCashDebitPayment = (payment: ShiftPaymentValue) =>
    Number(
      payment?.debit_ledger?.ledger_group_id || ledgerOf(payment?.debit_ledger_id)?.ledger_group_id
    ) === CASH_LEDGER_GROUP_ID;

  const totalCollectedAmount =
    cashiers.reduce((sum, cashier) => sum + toAmount(cashier.collected_amount), 0) +
    payments.filter(isCashDebitPayment).reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  // Main ledgers, one line per cashier that has one.
  const mainLedgers = cashiers.flatMap((cashier) => {
    const mainLedger = cashier.main_ledger;
    if (!mainLedger) return [];
    return [
      {
        cashierName: cashier.name,
        ledgerName: ledgerOf(mainLedger.id)?.name || mainLedger.name,
        amount: mainLedgerAmountOf(cashier) || 0,
      },
    ];
  });
  const totalMainLedgerAmount = mainLedgers.reduce((sum, line) => sum + line.amount, 0);

  // Other transactions, grouped by ledger (the main ledger left out).
  const otherMap = new Map<unknown, { ledgerName?: string; amount: number; count: number }>();
  cashiers.forEach((cashier) => {
    const mainLedgerId = cashier.main_ledger?.id;
    (cashier.other_transactions ?? []).forEach((transaction) => {
      const ledgerId = transaction.ledger_id;
      if (ledgerId === mainLedgerId) return;
      const existing = otherMap.get(ledgerId);
      const amount = toAmount(transaction.amount);
      otherMap.set(ledgerId, {
        ledgerName: existing?.ledgerName ?? ledgerOf(ledgerId)?.name,
        amount: (existing?.amount ?? 0) + amount,
        count: (existing?.count ?? 0) + 1,
      });
    });
  });
  const otherLedgers = [...otherMap.values()];
  const totalOtherLedgerAmount = otherLedgers.reduce((sum, line) => sum + line.amount, 0);

  // Fuel vouchers, grouped by expense ledger or client.
  // WEB-QUIRK: the key is expense_ledger_id || stakeholder_id, so internal-use vouchers group under
  // "Voucher undefined" or "Voucher null" unless the row still holds its client object.
  const voucherMap = new Map<
    unknown,
    {
      key: unknown;
      name: string | null;
      productName?: string;
      quantity: number;
      amount: number;
      count: number;
    }
  >();
  cashiers.forEach((cashier) => {
    (cashier.fuel_vouchers ?? []).forEach((voucher) => {
      const key = voucher.expense_ledger_id || voucher.stakeholder_id;
      const quantity = toAmount(voucher.quantity);
      const amount = quantity * priceOf(prices, voucher.product_id);
      const existing = voucherMap.get(key);
      if (existing) {
        existing.quantity += quantity;
        existing.amount += amount;
        existing.count += 1;
      } else {
        voucherMap.set(key, {
          key,
          name: voucher.expense_ledger?.name || voucher.stakeholder?.name || null,
          productName: products.find((product) => product.id === voucher.product_id)?.name,
          quantity,
          amount,
          count: 1,
        });
      }
    });
  });
  const voucherGroups = [...voucherMap.values()];
  const totalVoucherAmount = voucherGroups.reduce((sum, line) => sum + line.amount, 0);
  const totalVoucherQuantity = voucherGroups.reduce((sum, line) => sum + line.quantity, 0);

  // Expected cash per cashier: the main ledger amount, else pump sales less vouchers.
  const expectedCashOf = (cashier: ShiftCashierValue) => {
    const mainLedgerAmount = mainLedgerAmountOf(cashier);
    if (mainLedgerAmount !== undefined && mainLedgerAmount !== null) {
      return toAmount(mainLedgerAmount);
    }
    let productsTotal = 0;
    pumpSales(cashier, (productId, sold) => {
      productsTotal += sold * priceOf(prices, productId);
    });
    (cashier.adjustments ?? []).forEach((adjustment) => {
      const value = toAmount(adjustment.quantity) * priceOf(prices, adjustment.product_id);
      if (adjustment.operator === '+') productsTotal -= value;
      else if (adjustment.operator === '-') productsTotal += value;
    });
    const vouchersTotal = (cashier.fuel_vouchers ?? []).reduce(
      (sum, voucher) =>
        voucher.product_id
          ? sum + toAmount(voucher.quantity) * priceOf(prices, voucher.product_id)
          : sum,
      0
    );
    return productsTotal - vouchersTotal;
  };

  const totalExpectedCash = cashiers.reduce((sum, cashier) => sum + expectedCashOf(cashier), 0);

  let totalProfit = 0;
  let totalLoss = 0;
  const cashierResults = cashiers.map((cashier) => {
    const expectedCash = expectedCashOf(cashier);
    const collectedAmount = toAmount(cashier.collected_amount);
    const profitLoss = collectedAmount - expectedCash;
    if (profitLoss >= 0) totalProfit += profitLoss;
    else totalLoss += Math.abs(profitLoss);
    return {
      name: cashier.name,
      expectedCash,
      collectedAmount,
      profitLoss,
      isBalanced: Math.abs(profitLoss) < 0.01,
    };
  });
  const netProfitLoss = totalProfit - totalLoss;

  // Litres per product: pump sales, adjustments, and both together.
  const pumpTotals: Record<number, number> = {};
  cashiers.forEach((cashier) =>
    pumpSales(cashier, (productId, sold) => {
      pumpTotals[productId] = (pumpTotals[productId] || 0) + sold;
    })
  );
  const adjustmentTotals: Record<number, number> = {};
  const adjustmentsByOperator = { '+': 0, '-': 0 };
  cashiers.forEach((cashier) =>
    (cashier.adjustments ?? []).forEach((adjustment) => {
      const quantity = toAmount(adjustment.quantity);
      const productId = adjustment.product_id;
      if (adjustment.operator === '+') {
        adjustmentsByOperator['+'] += quantity;
        adjustmentTotals[productId] = (adjustmentTotals[productId] || 0) - quantity;
      } else if (adjustment.operator === '-') {
        adjustmentsByOperator['-'] += quantity;
        adjustmentTotals[productId] = (adjustmentTotals[productId] || 0) + quantity;
      }
    })
  );
  const combinedTotals: Record<number, number> = { ...pumpTotals };
  Object.keys(adjustmentTotals).forEach((key) => {
    const productId = Number(key);
    combinedTotals[productId] = (combinedTotals[productId] || 0) + adjustmentTotals[productId];
  });

  const voucherQuantities: Record<number, number> = {};
  let voucherAmountByProduct = 0;
  cashiers.forEach((cashier) =>
    (cashier.fuel_vouchers ?? []).forEach((voucher) => {
      const productId = voucher.product_id;
      if (!productId) return;
      const quantity = toAmount(voucher.quantity);
      voucherQuantities[productId] = (voucherQuantities[productId] || 0) + quantity;
      voucherAmountByProduct += quantity * priceOf(prices, productId);
    })
  );

  const totalProductsAmount = products.reduce(
    (sum, product) => sum + (combinedTotals[product.id] || 0) * priceOf(prices, product.id),
    0
  );
  const totalVouchersAmount = totalVoucherAmount || voucherAmountByProduct;

  // Payments received, grouped by the ledger they were paid to.
  const paidTo = new Map<number, { name: string; total: number; payers: Set<number> }>();
  payments.forEach((item) => {
    const debitLedger = ledgerOf(item.debit_ledger_id);
    const creditLedger = ledgerOf(item.credit_ledger_id);
    if (!debitLedger) return;
    const line = paidTo.get(debitLedger.id) ?? {
      name: debitLedger.name,
      total: 0,
      payers: new Set<number>(),
    };
    line.total += Number(item.amount) || 0;
    if (creditLedger) line.payers.add(creditLedger.id);
    paidTo.set(debitLedger.id, line);
  });
  const totalPayments = payments.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  const sumOf = (totals: Record<number, number>) =>
    Object.values(totals).reduce((sum, value) => sum + (value || 0), 0);

  return {
    totalCollectedAmount,
    mainLedgers,
    totalMainLedgerAmount,
    otherLedgers,
    totalOtherLedgerAmount,
    voucherGroups,
    totalVoucherAmount,
    totalVoucherQuantity,
    totalExpectedCash,
    cashierResults,
    totalProfit,
    totalLoss,
    netProfitLoss,
    pumpTotals,
    adjustmentTotals,
    adjustmentsByOperator,
    combinedTotals,
    pumpTotal: sumOf(pumpTotals),
    adjustmentTotal: sumOf(adjustmentTotals),
    combinedTotal: sumOf(combinedTotals),
    voucherQuantities,
    voucherQuantityTotal: sumOf(voucherQuantities),
    totalProductsAmount,
    totalVouchersAmount,
    paidTo: [...paidTo.values()],
    totalPayments,
    totalCashiers: cashiers.length,
    totalPumpsAssigned: cashiers.reduce(
      (sum, cashier) => sum + (cashier.selected_pumps?.length || 0),
      0
    ),
    totalFuelVoucherItems: cashiers.reduce(
      (sum, cashier) => sum + (cashier.fuel_vouchers?.length || 0),
      0
    ),
    totalAdjustmentItems: cashiers.reduce(
      (sum, cashier) => sum + (cashier.adjustments?.length || 0),
      0
    ),
  };
}

export type ShiftSummaryFigures = ReturnType<typeof shiftSummary>;
