// Port of live-repo fuelStation/reports/tankAdjustmentsReport/summarizeAdjustments.js: the
// signed value of an adjustment, the totals per product, the summary per station, tank and product,
// the rows per station and the figure formats. The on-screen list, the PDF and the Excel file all
// read these.

import type { TankAdjustmentRow } from '../../../../api/modules/fuelStations/types';
import { fixed2 } from '../shared/reportHelpers';

export const signedValue = (row: TankAdjustmentRow) =>
  row.operator === '+' ? row.value : -row.value;

export const signedQuantity = (row: TankAdjustmentRow) =>
  row.operator === '+' ? row.quantity : -row.quantity;

export const totalValue = (rows: TankAdjustmentRow[]) =>
  rows.reduce((sum, row) => sum + signedValue(row), 0);

export type AdjustmentSummary = {
  key: string;
  station: string;
  tank: string;
  product: string;
  unit?: string | null;
  added: number;
  removed: number;
  netValue: number;
  net: number;
};

/** Added, removed and net quantity (and net value) per station, tank and product. */
export function summarizeAdjustments(rows: TankAdjustmentRow[]): AdjustmentSummary[] {
  const groups = new Map<string, Omit<AdjustmentSummary, 'net'>>();
  rows.forEach((row) => {
    const key = `${row.station}|${row.tank}|${row.product}`;
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        station: row.station,
        tank: row.tank,
        product: row.product,
        unit: row.unit,
        added: 0,
        removed: 0,
        netValue: 0,
      });
    }
    const group = groups.get(key)!;
    if (row.operator === '+') group.added += row.quantity;
    else group.removed += row.quantity;
    group.netValue += signedValue(row);
  });

  return Array.from(groups.values())
    .map((group) => ({ ...group, net: group.added - group.removed }))
    .sort((a, b) => a.key.localeCompare(b.key));
}

export type ProductAdjustmentTotal = {
  product: string;
  unit?: string | null;
  added: number;
  removed: number;
  netValue: number;
  net: number;
};

/** Totals per product: litres of different fuels are never added together. */
export function totalsByProduct(rows: TankAdjustmentRow[]): ProductAdjustmentTotal[] {
  const products = new Map<string, Omit<ProductAdjustmentTotal, 'net'>>();
  rows.forEach((row) => {
    if (!products.has(row.product)) {
      products.set(row.product, {
        product: row.product,
        unit: row.unit,
        added: 0,
        removed: 0,
        netValue: 0,
      });
    }
    const product = products.get(row.product)!;
    if (row.operator === '+') product.added += row.quantity;
    else product.removed += row.quantity;
    product.netValue += signedValue(row);
  });

  return Array.from(products.values()).map((product) => ({
    ...product,
    net: product.added - product.removed,
  }));
}

/** The rows per station, the stations in alphabetical order. */
export function groupByStation(rows: TankAdjustmentRow[]) {
  const stations = new Map<string, TankAdjustmentRow[]>();
  rows.forEach((row) => {
    if (!stations.has(row.station)) stations.set(row.station, []);
    stations.get(row.station)!.push(row);
  });

  return Array.from(stations.entries())
    .sort(([a], [b]) => String(a).localeCompare(String(b)))
    .map(([station, items]) => ({ station, items }));
}

export const formatQuantity = (value: number | null | undefined) => fixed2(value);

export const formatSigned = (value: number) =>
  `${value > 0 ? '+' : value < 0 ? '-' : ''}${formatQuantity(Math.abs(value))}`;
