// Port of the figures live-repo ShiftsSummaryReportOnScreen.tsx and ShiftsSummaryReportPDF.tsx
// work out inline: the fuel sold pivoted to one row per station with Qty / Avg Price / Amount per
// product, and the TOTAL rows of the three tables. The on-screen tables and the PDF read these.

import type {
  ShiftsSummaryCashCreditRow,
  ShiftsSummaryFuelSoldRow,
  ShiftsSummaryReport,
  ShiftsSummaryShiftRow,
} from '../../../../api/modules/fuelStations/types';
import { dictionary } from '../../../../i18n';

const t = dictionary.fuelStations.reports.shiftsSummary;

export type FuelSoldProduct = { product_id: number; product_name: string; unit_symbol: string };
export type FuelSoldStation = { station_id: number; station_name: string };

/** The fuel sold per station and product, in the order the server lists them. */
export function pivotFuelSold(rows: ShiftsSummaryFuelSoldRow[]) {
  const products: FuelSoldProduct[] = [];
  const stations: FuelSoldStation[] = [];
  const pivot: Record<number, Record<number, ShiftsSummaryFuelSoldRow>> = {};
  const productTotals: Record<number, { quantity: number; value: number }> = {};

  rows.forEach((row) => {
    if (!products.some((product) => product.product_id === row.product_id)) {
      products.push({
        product_id: row.product_id,
        product_name: row.product_name,
        unit_symbol: row.unit_symbol,
      });
      productTotals[row.product_id] = { quantity: 0, value: 0 };
    }
    if (!stations.some((station) => station.station_id === row.station_id)) {
      stations.push({ station_id: row.station_id, station_name: row.station_name });
    }
    pivot[row.station_id] = { ...pivot[row.station_id], [row.product_id]: row };
    productTotals[row.product_id].quantity += row.quantity || 0;
    productTotals[row.product_id].value += row.value || 0;
  });

  /** A station's Total Amount: its products' amounts. */
  const stationTotal = (stationId: number) =>
    products.reduce(
      (sum, product) => sum + (pivot[stationId]?.[product.product_id]?.value || 0),
      0
    );
  const grandTotal = products.reduce(
    (sum, product) => sum + productTotals[product.product_id].value,
    0
  );

  return { products, stations, pivot, productTotals, stationTotal, grandTotal };
}

export const cashCreditTotals = (rows: ShiftsSummaryCashCreditRow[]) =>
  rows.reduce(
    (acc, row) => ({
      shifts: acc.shifts + (row.shifts || 0),
      total_fuel_value: acc.total_fuel_value + (row.total_fuel_value || 0),
      credit_sales: acc.credit_sales + (row.credit_sales || 0),
      mpesa_bank_collected: acc.mpesa_bank_collected + (row.mpesa_bank_collected || 0),
      cash_expected: acc.cash_expected + (row.cash_expected || 0),
      cash_collected: acc.cash_collected + (row.cash_collected || 0),
      short_over: acc.short_over + (row.short_over || 0),
      payments_received: acc.payments_received + (row.payments_received || 0),
    }),
    {
      shifts: 0,
      total_fuel_value: 0,
      credit_sales: 0,
      mpesa_bank_collected: 0,
      cash_expected: 0,
      cash_collected: 0,
      short_over: 0,
      payments_received: 0,
    }
  );

export const shiftDetailTotals = (rows: ShiftsSummaryShiftRow[]) =>
  rows.reduce(
    (acc, row) => ({
      total_fuel_value: acc.total_fuel_value + (row.total_fuel_value || 0),
      credit_sales: acc.credit_sales + (row.credit_sales || 0),
      cash_expected: acc.cash_expected + (row.cash_expected || 0),
      cash_collected: acc.cash_collected + (row.cash_collected || 0),
      short_over: acc.short_over + (row.short_over || 0),
    }),
    { total_fuel_value: 0, credit_sales: 0, cash_expected: 0, cash_collected: 0, short_over: 0 }
  );

/** Web's status chip: Over, Short, or Balanced for anything else. */
export const balanceStatusLabel = (status: ShiftsSummaryShiftRow['balance_status']) =>
  status === 'over' ? t.statusOver : status === 'short' ? t.statusShort : t.statusBalanced;

/** Whether the report has anything to show (any of its three tables). */
export const hasShiftsSummaryData = (report: ShiftsSummaryReport | null | undefined) =>
  !!report &&
  ((report.fuel_sold_by_product?.length ?? 0) > 0 ||
    (report.cash_credit_summary?.length ?? 0) > 0 ||
    (report.shift_detail?.length ?? 0) > 0);
