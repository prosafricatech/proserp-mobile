// Port of the rules live-repo FuelVoucherReportOnScreen.tsx, FuelVouchersReportPDF.tsx and
// exporters/fuelVouchers.tsx repeat inline: which columns show for the chosen filters, what the
// client / expense header line says, the running balance and the totals. The on-screen table, the
// PDF and the Excel file all read these.

import type { FuelVouchersReportRow } from '../../../../api/modules/fuelStations/types';
import { dictionary } from '../../../../i18n';
import { fixed2 } from '../shared/reportHelpers';

const t = dictionary.fuelStations.reports.fuelVouchers;

/** Web pdfFilters: the filters the report was run with, as the documents print them. */
export type FuelVouchersFilters = {
  /** readableDate of the period's ends. */
  from: string;
  to: string;
  stationName: string;
  stakeholder_name: string;
  expense_ledger_ids: number[] | null;
  with_receipts: 0 | 1;
};

/** The Client / Expense column shows unless one client or exactly one expense is picked. */
export const showsStakeholderColumn = (filters: FuelVouchersFilters) =>
  filters.stakeholder_name === '' &&
  (filters.expense_ledger_ids?.length !== 1 || !filters.expense_ledger_ids);

/** Credit and Running Balance show for one client's vouchers with their receipts. */
export const showsReceiptColumns = (filters: FuelVouchersFilters) =>
  filters.with_receipts === 1 && !!filters.stakeholder_name;

/** The Client / Expense column's heading: "Client/Expense" with no expense picked, else "Expense". */
export const stakeholderColumnLabel = (filters: FuelVouchersFilters) => {
  const ledgerCount = filters.expense_ledger_ids?.length ?? 0;
  if (!filters.stakeholder_name && ledgerCount < 1) return t.clientExpense;
  if (!filters.stakeholder_name && ledgerCount > 1) return t.expense;
  return '';
};

/**
 * The header's client or expense line, [label, value]: the client's name, or the single expense
 * picked (named after the first voucher's ledger, as on web). Null for neither.
 */
export const subjectLine = (
  filters: FuelVouchersFilters,
  rows: FuelVouchersReportRow[]
): [string, string] | null => {
  if (filters.stakeholder_name) return [t.clientName, filters.stakeholder_name];
  if (filters.expense_ledger_ids?.length === 1) {
    return [t.expense, rows[0]?.expense_ledger?.name ?? ''];
  }
  return null;
};

/** A voucher's client or expense, for the Client / Expense column. */
export const stakeholderOf = (row: FuelVouchersReportRow) =>
  row.expense_ledger?.name || row.stakeholder?.name || '';

/** The Amount column: the voucher's amount, or its debit when the receipts are included. */
export const amountOf = (row: FuelVouchersReportRow, filters: FuelVouchersFilters) =>
  filters.with_receipts === 0 ? row.amount : row.debit;

/** Web runningBalance: debit − credit added up, row by row. */
export const runningBalances = (rows: FuelVouchersReportRow[]) => {
  let balance = 0;
  return rows.map((row) => {
    balance += Number(row.debit) - Number(row.credit);
    return balance;
  });
};

/**
 * The TOTAL row: the litres, and the amount as litres × price.
 */
// WEB-QUIRK: the amount total is Σ quantity × price, not the sum of the Amount (or Debit) column.
export const fuelVouchersTotals = (rows: FuelVouchersReportRow[]) => ({
  totalLts: rows.reduce((sum, row) => sum + row.quantity, 0),
  totalAmount: rows.reduce((sum, row) => sum + row.quantity * row.price, 0),
});

/** Web formatNumber: two decimals, nothing when the figure is missing. */
export const optionalFigure = (value: number | null | undefined) =>
  value === null || value === undefined ? '' : fixed2(value);
