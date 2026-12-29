import type {
  SalesManifestData,
  SalesManifestItem,
  SalesManifestTransaction,
} from '../../../../api/modules/pos/reports/types';

// The Sales Manifest figures, shared by the on-screen report and the PDF. Same formulas as live-repo
// pos/reports/salesManifest/SalesManifest.tsx (SalesManifestPDF) and SalesManifestOnScreen.tsx.

// The overall Summary blends every transaction, which can be in different currencies, so revenue
// is converted into the base currency there. cost is always in base currency.
const baseRate = (rate: number, exchangeRate: number) => rate * (exchangeRate || 1);

// Each transaction shows its own figures in its sale currency, so there cost is converted into it.
export const saleCurrencyCost = (cost: number, exchangeRate: number) => cost / (exchangeRate || 1);

const itemVatOf = (item: SalesManifestItem, sale: SalesManifestTransaction) =>
  item.product.vat_exempted ? 0 : item.quantity * item.rate * sale.vat_percentage * 0.01;

export function manifestSummary(reportData: SalesManifestData) {
  const totalSalesVatInclusive = reportData.transactions.reduce(
    (total, sale) =>
      total +
      sale.items.reduce((amount, item) => {
        const rate = baseRate(item.rate, sale.exchange_rate);
        return item.product.vat_exempted
          ? amount + item.quantity * rate
          : amount + item.quantity * rate * (1 + sale.vat_percentage * 0.01);
      }, 0),
    0
  );
  const totalCoGS = reportData.transactions.reduce(
    (total, sale) => total + sale.items.reduce((cost, item) => cost + item.cost, 0),
    0
  );
  const totalSales = reportData.transactions.reduce(
    (total, sale) =>
      total +
      sale.items.reduce(
        (amount, item) => amount + item.quantity * baseRate(item.rate, sale.exchange_rate),
        0
      ),
    0
  );
  const totalCollectedAmount = reportData.collection_distribution
    ? reportData.collection_distribution.reduce((total, cd) => total + (cd.amount || 0), 0)
    : 0;
  // Web: Total Profit is the VAT-exclusive sales less CoGS.
  return {
    totalSalesVatInclusive,
    totalSales,
    totalCoGS,
    totalProfit: totalSales - totalCoGS,
    totalCollectedAmount,
  };
}

// One sale line, in the sale's currency.
export function manifestItem(
  item: SalesManifestItem,
  sale: SalesManifestTransaction,
  separateVAT: boolean
) {
  const rate = item.rate;
  const price = separateVAT
    ? rate
    : rate + (item.product.vat_exempted ? 0 : rate * sale.vat_percentage * 0.01);
  const amount = separateVAT ? item.quantity * rate : item.quantity * rate + itemVatOf(item, sale);
  const cost = saleCurrencyCost(item.cost, sale.exchange_rate);
  return {
    price,
    amount,
    // WEB-QUIRK: a VAT-exempted line shows a bare 0 in the VAT column, not 0.00.
    vatExempted: !!item.product.vat_exempted,
    vat: itemVatOf(item, sale),
    unitCost: cost / item.quantity,
    cost,
    profit: amount - cost,
  };
}

// A transaction's totals, in its own currency.
export function manifestSaleTotals(sale: SalesManifestTransaction, separateVAT: boolean) {
  const lines = sale.items.map((item) => manifestItem(item, sale, separateVAT));
  return {
    // The header figure is always VAT inclusive.
    vatInclusive: sale.items.reduce(
      (total, item) => total + item.rate * item.quantity + itemVatOf(item, sale),
      0
    ),
    amount: lines.reduce((total, line) => total + line.amount, 0),
    vat: lines.reduce((total, line) => total + line.vat, 0),
    cogs: lines.reduce((total, line) => total + line.cost, 0),
    profit: lines.reduce((total, line) => total + line.profit, 0),
  };
}
