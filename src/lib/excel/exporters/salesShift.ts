// Port of exportSalesShiftsToExcel in live-repo src/lib/excel/exporters/salesShifts.tsx: one
// sales shift as a workbook, the view the shift dialog shows (web's "Detailed" switch). Web builds
// it in a Next route from what the View dialog sends; mobile builds the same workbook on the
// device and returns the bytes for the share sheet. Load it lazily:
// `await import('…/exporters/salesShift')`.
//
// The sheet follows web's layout cell by cell (rows, merges, fills, number formats), with the
// labels translated. Where web crashes (a pump the station does not list, a product without a
// price, a payment whose ledger is not in the chart of accounts, a cashier without vouchers) the
// cell gets a fallback instead.

import type { Alignment, Borders, CellValue, Font, Worksheet } from 'exceljs';
import type {
  FuelPump,
  SalesShiftDetail,
  ShiftCashier,
} from '../../../api/modules/fuelStations/types';
import type { Organization } from '../../../auth/types';
import { format } from '../../../i18n';
import type shiftDocument from '../../../i18n/en/fuelStations/shiftDocument';
import { readableDate } from '../../../screens/dashboard/format';
import {
  cashierTotals,
  detailedPumpRow,
  hideDippingTable,
  pumpDifference,
  pumpSalesByProduct,
  shiftTotals,
  sum,
  transactionsByLedger,
  type CountedAmount,
  type ShiftPayment,
} from '../../../screens/fuelStations/salesShifts/salesShiftAmounts';
import { addHeader, createWorkbook } from '../workBook';

/** The document's labels (dictionary.fuelStations.shiftDocument) and the form's start / end. */
export type SalesShiftExcelText = typeof shiftDocument & { shiftStart: string; shiftEnd: string };

// ---- Web's cell styles ----

const GRAY = 'FFD9D9D9';
const TOTAL_GRAY = 'FFC2C2C2';
const WHITE = 'FFFFFFFF';
const ALTERNATE = 'FFF8F8F8';
const GREEN = 'FF4A990E';
const RED = 'FFFF0000';

const AMOUNT = '#,###.00';
const AMOUNT_ZERO = '#,##0.00';
const SIGNED = '+#,##0.00;-#,##0.00;0.00';

const LEFT: Partial<Alignment> = { horizontal: 'left', vertical: 'middle' };
const RIGHT: Partial<Alignment> = { horizontal: 'right', vertical: 'middle' };
const CENTER: Partial<Alignment> = { horizontal: 'center', vertical: 'middle' };

const SMALL: Partial<Font> = { size: 10 };
const BOLD: Partial<Font> = { bold: true, size: 11 };
const BIG: Partial<Font> = { bold: true, size: 14 };

const thin = { style: 'thin', color: { argb: 'FF000000' } } as const;
const BORDER: Partial<Borders> = { top: thin, bottom: thin, left: thin, right: thin };

type CellStyle = {
  value?: CellValue;
  numFmt?: string;
  alignment?: Partial<Alignment>;
  font?: Partial<Font>;
  /** A solid fill in this ARGB colour. */
  fill?: string;
  /** Web's thin black border on every side. */
  border?: boolean;
};

// What web sets on one cell. A merged range's later cells pass their value to the first one.
function put(ws: Worksheet, address: string, style: CellStyle) {
  const cell = ws.getCell(address);
  if ('value' in style) cell.value = style.value;
  if (style.numFmt) cell.numFmt = style.numFmt;
  if (style.alignment) cell.alignment = style.alignment;
  if (style.font) cell.font = style.font;
  if (style.fill) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: style.fill } };
  if (style.border) cell.border = BORDER;
}

// A gray, bordered title cell (web's column titles and total labels).
const heading = (ws: Worksheet, address: string, value: string, font = BOLD) =>
  put(ws, address, { value, alignment: LEFT, font, fill: GRAY, border: true });

// The row after the sheet's last one (web `(ws.lastRow?.number ?? 0) + 1`).
const nextRow = (ws: Worksheet) => (ws.lastRow?.number ?? 0) + 1;

// Column letter: 0 → A.
const column = (index: number) => String.fromCharCode(65 + index);

// Excel refuses some characters in a sheet name and allows 31 characters.
const sheetName = (name: string) => name.replace(/[\\/*?:[\]]/g, '-').slice(0, 31);

/** What every part of the sheet reads. */
type Sheet = {
  ws: Worksheet;
  shift: SalesShiftDetail;
  text: SalesShiftExcelText;
  productName: (productId: number) => string;
  pumpName: (pumpId: number) => string;
  fuelPrices: { name: string; price: number }[];
  payments: readonly ShiftPayment[];
  cashPayments: readonly ShiftPayment[];
  totals: ReturnType<typeof shiftTotals>;
};

export async function exportSalesShiftExcel({
  shift,
  organization,
  stationName,
  detailed,
  pumps,
  productName,
  payments,
  cashPayments,
  text,
}: {
  shift: SalesShiftDetail;
  organization: Organization;
  stationName: string;
  detailed: boolean;
  pumps: readonly FuelPump[];
  /** Web productOptions: a product's name, or "Product {id}". */
  productName: (productId: number) => string;
  /** Every payment received (web allPaymentsReceived) and the cash ones (web paymentReceived). */
  payments: readonly ShiftPayment[];
  cashPayments: readonly ShiftPayment[];
  text: SalesShiftExcelText;
}): Promise<ArrayBuffer> {
  const wb = createWorkbook();
  const ws = wb.addWorksheet(sheetName(text.excel.sheetName));
  const sheet: Sheet = {
    ws,
    shift,
    text,
    productName,
    pumpName: (pumpId) =>
      pumps.find((pump) => pump.id === pumpId)?.name || format(text.pumpFallback, { id: pumpId }),
    fuelPrices: (shift.fuel_prices ?? []).map((fuelPrice) => ({
      name: productName(fuelPrice.product_id),
      price: fuelPrice.price,
    })),
    payments,
    cashPayments,
    totals: shiftTotals(shift, cashPayments, payments),
  };

  // ---- Header: organization and title, station and shift number ----
  ws.columns = [18, 12, 15, 15, 25, 12, 35, 35, 35, 35].map((width) => ({ width }));
  // Web's shared addHeader sets every column back to width 20, as here.
  addHeader(ws, [organization.name, ' ', ' ', ' ', ' ', text.title, ' ', ' ', ' ', ' ']);
  addHeader(ws, [stationName, ' ', ' ', ' ', ' ', shift.shiftNo]);
  ws.addRow([]);

  writeShiftInfo(sheet);
  if (detailed) writeDetails(sheet);
  else writeSummary(sheet);
  if (detailed) {
    writePayments(sheet);
    writeCollectionSummary(sheet);
  }
  writeDipping(sheet);

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

// ---- The shift: team, start, end, who recorded it and the fuel prices (rows 4 and 5) ----
function writeShiftInfo({ ws, shift, text, fuelPrices }: Sheet) {
  const titleRow = ws.addRow([
    text.excel.shiftName,
    text.shiftStart,
    text.shiftEnd,
    text.excel.recordedBy,
    ...fuelPrices.map((fuelPrice) => fuelPrice.name),
  ]);
  titleRow.height = 20;
  titleRow.font = BOLD;
  titleRow.alignment = LEFT;
  titleRow.eachCell((cell) => {
    cell.border = BORDER;
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GRAY } };
  });

  const dataRow = ws.addRow([
    shift.shift?.name,
    readableDate(shift.shift_start, true),
    readableDate(shift.shift_end, true),
    shift.creator?.name || '',
    ...fuelPrices.map((fuelPrice) => fuelPrice.price),
  ]);
  dataRow.font = SMALL;
  dataRow.alignment = LEFT;
  dataRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: WHITE } };
  dataRow.eachCell((cell) => {
    cell.border = BORDER;
  });

  // The prices start in column E.
  fuelPrices.forEach((_, index) => {
    put(ws, `${column(4 + index)}5`, { alignment: { horizontal: 'right' }, numFmt: AMOUNT });
  });
}

// ---- Detailed off: the cashiers summary and its totals ----
function writeSummary(sheet: Sheet) {
  const { ws, shift, text, productName, cashPayments, totals } = sheet;
  const cashiers = shift.cashiers ?? [];

  ['G', 'H', 'I', 'J'].forEach((letter) => {
    ws.getColumn(letter).width = 20;
  });

  ws.mergeCells('A7:J7');
  put(ws, 'A7', { value: text.cashiersSummary, alignment: CENTER, font: BIG });

  heading(ws, 'A8', text.name);
  ws.mergeCells('B8:D8');
  heading(ws, 'B8', text.pumpDetails);
  put(ws, 'C8', { border: true, fill: GRAY });
  put(ws, 'D8', { border: true, fill: GRAY });
  ws.mergeCells('E8:G8');
  heading(ws, 'E8', text.cashDistributions);
  put(ws, 'F8', { border: true, fill: GRAY });
  put(ws, 'G8', { border: true, fill: GRAY });
  ws.mergeCells('H8:J8');
  heading(ws, 'H8', text.cashCollection);
  put(ws, 'I8', { border: true, fill: GRAY });
  put(ws, 'J8', { border: true, fill: GRAY });

  const subtitlesRow = ws.addRow([
    '',
    text.name,
    text.fuel,
    text.amount,
    text.description,
    text.count,
    text.amount,
    text.expected,
    text.collected,
    text.shortOver,
  ]);
  subtitlesRow.height = 20;
  subtitlesRow.font = BOLD;
  subtitlesRow.alignment = LEFT;
  subtitlesRow.eachCell((cell) => {
    cell.border = BORDER;
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GRAY } };
  });

  if (!cashiers.length) return;

  // ---- One block per cashier: pump details | cash distributions | cash collection ----
  let currentRow = ws.lastRow?.number ?? 0;
  cashiers.forEach((cashier, rowIndex) => {
    const summary = cashierSummary(sheet, cashier);
    const maxLen = Math.max(summary.pumpDetails.length, summary.cashDistributions.length) + 1;
    const startRow = currentRow + 1;
    const lastRow = startRow + maxLen - 1;
    const rowColor = rowIndex % 2 === 0 ? WHITE : ALTERNATE;
    const plain = { font: SMALL, fill: rowColor, border: true };

    // The cashier's name, over all their rows.
    ws.mergeCells(`A${startRow}:A${lastRow}`);
    put(ws, `A${startRow}`, { value: cashier.name, alignment: LEFT, ...plain });

    // Pump details, then their TOTAL.
    summary.pumpDetails.forEach((pump, index) => {
      const row = startRow + index;
      put(ws, `B${row}`, { value: pump.pumpName, alignment: LEFT, ...plain });
      put(ws, `C${row}`, { value: pump.productName, alignment: LEFT, ...plain });
      put(ws, `D${row}`, { value: pump.amount, numFmt: AMOUNT, alignment: RIGHT, ...plain });
    });
    const pumpTotalRow = startRow + summary.pumpDetails.length;
    ws.mergeCells(`B${pumpTotalRow}:C${pumpTotalRow}`);
    put(ws, `B${pumpTotalRow}`, { value: text.totalCaps, fill: TOTAL_GRAY, border: true });
    put(ws, `D${pumpTotalRow}`, {
      value: summary.totalPumpAmount,
      numFmt: AMOUNT,
      alignment: { horizontal: 'right' },
      fill: TOTAL_GRAY,
      border: true,
    });

    // Cash distributions, then their TOTAL.
    summary.cashDistributions.forEach((line, index) => {
      const row = startRow + index;
      put(ws, `E${row}`, { value: line.type, alignment: LEFT, ...plain });
      put(ws, `F${row}`, { value: line.count, alignment: RIGHT, ...plain });
      put(ws, `G${row}`, { value: line.totalAmount, numFmt: AMOUNT, alignment: RIGHT, ...plain });
    });
    const distributionsTotalRow = startRow + summary.cashDistributions.length;
    ws.mergeCells(`E${distributionsTotalRow}:F${distributionsTotalRow}`);
    put(ws, `E${distributionsTotalRow}`, { value: text.totalCaps, fill: TOTAL_GRAY, border: true });
    put(ws, `G${distributionsTotalRow}`, {
      value: sum(summary.cashDistributions, (line) => line.totalAmount),
      numFmt: AMOUNT,
      alignment: { horizontal: 'right' },
      fill: TOTAL_GRAY,
      border: true,
    });

    // Cash collection: expected, collected and short/over over all the cashier's rows.
    ['H', 'I', 'J'].forEach((letter) => {
      ws.mergeCells(`${letter}${startRow}:${letter}${lastRow}`);
    });
    ['H', 'I', 'J'].forEach((letter) => {
      put(ws, `${letter}${startRow}`, { alignment: RIGHT, ...plain });
    });
    put(ws, `H${startRow}`, { value: summary.expected, numFmt: AMOUNT });
    put(ws, `I${startRow}`, { value: summary.collected, numFmt: AMOUNT });
    put(ws, `J${startRow}`, {
      value: summary.shortOver,
      numFmt: SIGNED,
      font: { ...BIG, color: { argb: summary.shortOver > 0 ? GREEN : RED } },
    });

    currentRow = lastRow;
  });

  // ---- TOTALS: sales per product, every distribution, the shift's cash ----
  const others = transactionsByLedger(
    cashiers.flatMap((cashier) => cashier.other_transactions ?? [])
  );
  const pumpSummary = pumpSalesByProduct(shift, productName);
  const totalVouchersAmount = sum(
    cashiers,
    (cashier) => cashierTotals(shift, cashier).totalFuelVouchersAmount
  );
  // WEB-QUIRK: the Excel's main ledgers leave out the tank adjustments' value, which the
  // document adds to them; the grand total follows.
  const totalMainLedger = sum(cashiers, (cashier) => cashier.main_ledger?.amount || 0);
  const distributions: CountedAmount[] = [
    { type: text.mainLedger, count: cashiers.length, totalAmount: totalMainLedger },
    ...others,
    {
      type: text.fuelVouchers,
      count: sum(cashiers, (cashier) => cashier.fuel_vouchers?.length ?? 0),
      totalAmount: totalVouchersAmount,
    },
  ];
  const grandTotal =
    totalVouchersAmount + sum(others, (line) => line.totalAmount) + totalMainLedger;

  const first = nextRow(ws);
  put(ws, `A${first}`, { value: text.total, font: BOLD, alignment: LEFT, border: true });
  put(ws, `B${first}`, { value: '', border: true });

  pumpSummary.forEach((line, index) => {
    const row = first + index;
    put(ws, `C${row}`, { value: line.type, font: BOLD, alignment: LEFT, border: true });
    put(ws, `D${row}`, {
      value: line.totalAmount,
      numFmt: AMOUNT_ZERO,
      font: BOLD,
      alignment: RIGHT,
      border: true,
    });
  });
  const pumpGrandTotalRow = first + pumpSummary.length;
  put(ws, `C${pumpGrandTotalRow}`, {
    value: text.totalCaps,
    font: BOLD,
    alignment: LEFT,
    border: true,
  });
  put(ws, `D${pumpGrandTotalRow}`, {
    value: sum(pumpSummary, (line) => line.totalAmount),
    numFmt: AMOUNT,
    font: BOLD,
    alignment: RIGHT,
    border: true,
  });

  distributions.forEach((line, index) => {
    const row = first + index;
    put(ws, `E${row}`, { value: line.type, font: BOLD, alignment: LEFT, border: true });
    put(ws, `F${row}`, { value: line.count, font: BOLD, alignment: RIGHT, border: true });
    put(ws, `G${row}`, {
      value: line.totalAmount || 0,
      numFmt: AMOUNT,
      font: BOLD,
      alignment: RIGHT,
      border: true,
    });
  });

  const big = { numFmt: AMOUNT, font: BIG, alignment: RIGHT, fill: GRAY, border: true };
  put(ws, `H${first}`, { value: totals.totalExpectedAmount, ...big });
  put(ws, `I${first}`, { value: totals.totalCollectedAmount, ...big });
  put(ws, `J${first}`, {
    value: totals.totalShortOrOver,
    numFmt: SIGNED,
    font: { ...BIG, color: { argb: 'FFFFFF' } },
    alignment: RIGHT,
    fill: totals.totalShortOrOver > 0 ? GREEN : RED,
    border: true,
  });

  if (cashPayments.length) {
    const sized = { font: { size: 14 }, border: true };
    put(ws, `H${first + 1}`, { value: text.cashPayments, alignment: LEFT, ...sized });
    put(ws, `I${first + 1}`, {
      value: totals.paymentsReceivedTotal,
      numFmt: AMOUNT_ZERO,
      alignment: RIGHT,
      ...sized,
    });
    put(ws, `J${first + 1}`, { value: '', alignment: LEFT, ...sized });

    const grand = { font: BIG, fill: GRAY, border: true };
    put(ws, `H${first + 2}`, { value: text.grandTotal, alignment: LEFT, ...grand });
    put(ws, `I${first + 2}`, {
      value: totals.paymentsReceivedTotal + totals.totalCollectedAmount,
      numFmt: AMOUNT,
      alignment: RIGHT,
      ...grand,
    });
    put(ws, `J${first + 2}`, { value: '', alignment: LEFT, ...grand });
  }

  const grandTotalRow = ws.addRow(['', '', '', '', text.grandTotal, '', grandTotal, '', '', '']);
  grandTotalRow.height = 22;
  grandTotalRow.font = BOLD;
  grandTotalRow.alignment = LEFT;
  grandTotalRow.eachCell((cell, columnNumber) => {
    cell.border = BORDER;
    cell.alignment = columnNumber >= 6 ? RIGHT : LEFT;
  });
}

// One cashier's summary lines (web's cashierSummary entry).
function cashierSummary(
  { shift, text, productName, pumpName, fuelPrices }: Sheet,
  cashier: ShiftCashier
) {
  const cashierTotal = cashierTotals(shift, cashier);
  const pumpDetails = (cashier.pump_readings ?? []).map((reading) => {
    const name = productName(reading.product_id);
    // Web finds the pump's price by its product's name.
    const price = fuelPrices.find((fuelPrice) => fuelPrice.name === name)?.price || 0;
    return {
      pumpName: pumpName(reading.fuel_pump_id),
      productName: name,
      amount: pumpDifference(reading) * price,
    };
  });
  // WEB-QUIRK: the Excel's main ledger line leaves out the tank adjustments' value, which the
  // document adds to it.
  const mainLedger = cashier.main_ledger;
  const cashDistributions: CountedAmount[] = [
    ...(mainLedger
      ? [{ type: mainLedger.name, count: 1, totalAmount: mainLedger.amount || 0 }]
      : []),
    ...transactionsByLedger(cashier.other_transactions ?? []),
    {
      type: text.fuelVouchers,
      count: cashier.fuel_vouchers?.length ?? 0,
      totalAmount: cashierTotal.totalFuelVouchersAmount,
    },
  ];

  return {
    pumpDetails,
    cashDistributions,
    totalPumpAmount: cashierTotal.totalProductsAmount,
    expected: cashierTotal.expectedAmount,
    collected: cashier.collected_amount ?? null,
    shortOver: cashierTotal.shortOrOver,
  };
}

// ---- Detailed on: each cashier's pump readings, fuel vouchers and cash distributions ----
function writeDetails(sheet: Sheet) {
  const { ws, shift } = sheet;
  const cashiers = shift.cashiers ?? [];

  ws.getColumn('H').width = 20;
  if (!cashiers.length) return;
  ws.getColumn('G').width = 20;

  cashiers.forEach((cashier, cashierIndex) => {
    // Web sets this row's height; a row below the last one pushes what follows down.
    ws.getRow((ws.lastRow?.number ?? 0) + cashierIndex).height = 20;

    writePumpReadings(sheet, cashier);
    if (cashier.fuel_vouchers?.length) writeFuelVouchers(sheet, cashier);
    if (cashier.main_ledger || cashier.other_transactions?.length) {
      writeCashDistributions(sheet, cashier);
    }
  });
}

function writePumpReadings(
  { ws, shift, text, productName, pumpName }: Sheet,
  cashier: ShiftCashier
) {
  const readingsRow = ws.lastRow?.number ?? 0;
  ws.mergeCells(`A${readingsRow + 2}:G${readingsRow + 2}`);
  put(ws, `A${readingsRow + 2}`, {
    value: format(text.pumpReadingsOf, { name: cashier.name }),
    alignment: CENTER,
    font: { bold: true, size: 16 },
    fill: GRAY,
    border: true,
  });
  [
    text.pump,
    text.product,
    text.opening,
    text.closing,
    text.difference,
    text.price,
    text.amount,
  ].forEach((title, index) => {
    heading(ws, `${column(index)}${readingsRow + 3}`, title);
  });

  const number = (value: number) => ({ value, numFmt: AMOUNT, alignment: RIGHT, border: true });
  (cashier.pump_readings ?? []).forEach((reading) => {
    const line = detailedPumpRow(shift, cashier, reading);
    const row = nextRow(ws);
    put(ws, `A${row}`, { value: pumpName(reading.fuel_pump_id), alignment: LEFT, border: true });
    put(ws, `B${row}`, { value: productName(reading.product_id), alignment: LEFT, border: true });
    put(ws, `C${row}`, number(reading.opening || 0));
    put(ws, `D${row}`, number(reading.closing || 0));
    put(ws, `E${row}`, number(line.difference));
    put(ws, `F${row}`, number(line.price));
    put(ws, `G${row}`, number(line.totalAmount));
  });

  // WEB-QUIRK: each row adds the cashier's tank adjustments of its product, but the total is the
  // pump sales without them.
  const totalRow = nextRow(ws);
  ws.mergeCells(`A${totalRow}:F${totalRow}`);
  heading(ws, `A${totalRow}`, text.totalAmount);
  put(ws, `G${totalRow}`, {
    value: cashierTotals(shift, cashier).totalProductsAmount,
    numFmt: AMOUNT,
    alignment: RIGHT,
    font: BOLD,
    fill: GRAY,
    border: true,
  });
}

function writeFuelVouchers({ ws, shift, text, productName }: Sheet, cashier: ShiftCashier) {
  const vouchersRow = ws.lastRow?.number ?? 0;
  ws.mergeCells(`A${vouchersRow + 2}:G${vouchersRow + 2}`);
  put(ws, `A${vouchersRow + 2}`, {
    value: format(text.fuelVouchersOf, { name: cashier.name }),
    alignment: CENTER,
    font: BIG,
  });

  const head = vouchersRow + 3;
  heading(ws, `A${head}`, text.voucherNo);
  ws.mergeCells(`B${head}:C${head}`);
  heading(ws, `B${head}`, text.client);
  heading(ws, `D${head}`, text.narration);
  heading(ws, `E${head}`, text.product);
  heading(ws, `F${head}`, text.quantity);
  heading(ws, `G${head}`, text.amount);

  (cashier.fuel_vouchers ?? []).forEach((voucher, index) => {
    const row = nextRow(ws);
    const price =
      shift.fuel_prices?.find((fuelPrice) => fuelPrice.product_id === voucher.product_id)?.price ||
      0;
    const cell = (value: CellValue) => ({ value, alignment: LEFT, border: true });
    const number = (value: number) => ({ value, numFmt: AMOUNT, alignment: RIGHT, border: true });
    put(ws, `A${row}`, cell(voucher.voucherNo || `FV-${index + 1}`));
    ws.mergeCells(`B${row}:C${row}`);
    put(ws, `B${row}`, cell(voucher.stakeholder?.name || text.internalExpense));
    put(ws, `D${row}`, cell(voucher.narration || '-'));
    put(ws, `E${row}`, cell(productName(voucher.product_id)));
    put(ws, `F${row}`, number(voucher.quantity));
    put(ws, `G${row}`, number(voucher.quantity * price));
  });

  const totalRow = nextRow(ws);
  ws.mergeCells(`A${totalRow}:F${totalRow}`);
  heading(ws, `A${totalRow}`, text.totalFuelVouchers);
  put(ws, `G${totalRow}`, {
    value: cashierTotals(shift, cashier).totalFuelVouchersAmount,
    numFmt: AMOUNT,
    alignment: RIGHT,
    font: BOLD,
    fill: GRAY,
    border: true,
  });
}

function writeCashDistributions({ ws, shift, text }: Sheet, cashier: ShiftCashier) {
  const cashierTotal = cashierTotals(shift, cashier);
  const titleRow = nextRow(ws) + 1;
  ws.mergeCells(`A${titleRow}:G${titleRow}`);
  put(ws, `A${titleRow}`, {
    value: format(text.cashDistributionOf, { name: cashier.name }),
    alignment: CENTER,
    font: BIG,
  });

  const head = titleRow + 1;
  ws.mergeCells(`A${head}:B${head}`);
  heading(ws, `A${head}`, text.account);
  ws.mergeCells(`C${head}:E${head}`);
  heading(ws, `C${head}`, text.narration);
  ws.mergeCells(`F${head}:G${head}`);
  heading(ws, `F${head}`, text.amount);

  const mainLedger = cashier.main_ledger;
  if (mainLedger) {
    const row = head + 1;
    ws.mergeCells(`A${row}:B${row}`);
    put(ws, `A${row}`, {
      value: mainLedger.name || format(text.ledgerFallback, { id: mainLedger.id }),
      alignment: LEFT,
      border: true,
    });
    ws.mergeCells(`C${row}:E${row}`);
    put(ws, `C${row}`, { value: cashier.narration || '', alignment: LEFT, border: true });
    ws.mergeCells(`F${row}:G${row}`);
    // Web writes the amount through G, the merge's second cell (its format stays on G).
    put(ws, `G${row}`, {
      value: mainLedger.amount || 0,
      numFmt: AMOUNT,
      alignment: RIGHT,
      border: true,
    });
  }

  (cashier.other_transactions ?? []).forEach((transaction, index) => {
    // WEB-QUIRK: web first looks the transaction's id up among the cashier's ledgers, then
    // takes the transaction's own ledger.
    const ledgerName =
      cashier.ledgers?.find((ledger) => ledger.id === transaction.id)?.name ??
      (transaction.debit_ledger
        ? transaction.debit_ledger.name
        : format(text.transactionFallback, { number: index + 1 }));
    const row = nextRow(ws);
    ws.mergeCells(`A${row}:B${row}`);
    put(ws, `A${row}`, { value: ledgerName, alignment: LEFT, border: true });
    ws.mergeCells(`C${row}:E${row}`);
    put(ws, `C${row}`, { value: transaction.narration || '', alignment: LEFT, border: true });
    ws.mergeCells(`F${row}:G${row}`);
    put(ws, `F${row}`, {
      value: transaction.amount || 0,
      numFmt: AMOUNT,
      alignment: RIGHT,
      border: true,
    });
  });

  // Total distributed, cash collected and short/over: a gray label over A:E, the value in F:G.
  const totalLine = (
    row: number,
    label: string,
    value: number,
    labelFont: Partial<Font>,
    valueFont = labelFont,
    numFmt = AMOUNT
  ) => {
    ws.mergeCells(`A${row}:E${row}`);
    heading(ws, `A${row}`, label, labelFont);
    ws.mergeCells(`F${row}:G${row}`);
    put(ws, `F${row}`, {
      value,
      numFmt,
      alignment: RIGHT,
      font: valueFont,
      fill: GRAY,
      border: true,
    });
  };
  const totalRow = nextRow(ws);
  totalLine(
    totalRow,
    text.totalDistributed,
    cashierTotal.otherTransactionsTotal + (mainLedger?.amount || 0),
    BOLD
  );
  totalLine(totalRow + 1, text.cashCollected, cashier.collected_amount || 0, BIG);
  totalLine(
    totalRow + 2,
    text.shortOver,
    cashierTotal.shortOrOver,
    BIG,
    { ...BIG, color: { argb: cashierTotal.shortOrOver > 0 ? GREEN : RED } },
    SIGNED
  );
}

// ---- Payments received (Detailed only) ----
function writePayments({ ws, text, payments, totals }: Sheet) {
  const paymentsRow = ws.lastRow?.number ?? 0;
  if (!payments.length) return;

  ws.mergeCells(`A${paymentsRow + 2}:G${paymentsRow + 2}`);
  put(ws, `A${paymentsRow + 2}`, { value: text.paymentsReceived, font: BIG, alignment: CENTER });

  const head = paymentsRow + 3;
  ws.mergeCells(`A${head}:B${head}`);
  heading(ws, `A${head}`, text.payFrom);
  ws.mergeCells(`C${head}:D${head}`);
  heading(ws, `C${head}`, text.payTo);
  ws.mergeCells(`E${head}:F${head}`);
  heading(ws, `E${head}`, text.narration);
  heading(ws, `G${head}`, text.amount);

  payments.forEach((payment, index) => {
    const row = paymentsRow + 4 + index;
    const cell = (value: CellValue) => ({ value, alignment: LEFT, border: true });
    ws.mergeCells(`A${row}:B${row}`);
    put(ws, `A${row}`, cell(payment.creditLedger?.name ?? ''));
    ws.mergeCells(`C${row}:D${row}`);
    put(ws, `C${row}`, cell(payment.debitLedger?.name ?? ''));
    ws.mergeCells(`E${row}:F${row}`);
    put(ws, `E${row}`, cell(payment.narration || ''));
    put(ws, `G${row}`, {
      value: payment.amount || 0,
      numFmt: AMOUNT,
      alignment: RIGHT,
      border: true,
    });
  });

  const totalRow = nextRow(ws);
  ws.mergeCells(`A${totalRow}:F${totalRow}`);
  heading(ws, `A${totalRow}`, text.totalPayments);
  put(ws, `G${totalRow}`, {
    value: totals.allPaymentsTotal,
    numFmt: AMOUNT,
    font: BOLD,
    alignment: RIGHT,
    fill: GRAY,
    border: true,
  });
}

// ---- Cash collection summary (Detailed only) ----
function writeCollectionSummary({ ws, text, cashPayments, totals }: Sheet) {
  const titleRow = (ws.lastRow?.number ?? 0) + 2;
  ws.mergeCells(`A${titleRow}:G${titleRow}`);
  put(ws, `A${titleRow}`, { value: text.cashCollectionSummary, font: BIG, alignment: CENTER });

  const line = (offset: number, label: string, value: number, numFmt = AMOUNT) => {
    const row = titleRow + offset;
    ws.mergeCells(`A${row}:F${row}`);
    put(ws, `A${row}`, { value: label, font: BOLD, alignment: LEFT, border: true });
    put(ws, `G${row}`, { value, numFmt, font: BOLD, alignment: RIGHT, border: true });
  };
  line(1, text.totalExpected, totals.totalExpectedAmount);
  line(2, text.totalCollected, totals.totalCollectedAmount);
  line(3, text.shortOver, totals.totalShortOrOver, SIGNED);
  put(ws, `G${titleRow + 3}`, {
    font: { ...BOLD, color: { argb: totals.totalShortOrOver > 0 ? GREEN : RED } },
  });

  if (cashPayments.length) {
    line(4, text.totalCashPayments, totals.paymentsReceivedTotal);
    line(
      5,
      text.grandTotalWithPayments,
      totals.totalCollectedAmount + totals.paymentsReceivedTotal
    );
  }
}

// ---- Dipping records (both views), unless a tank lacks a dipping ----
function writeDipping({ ws, shift, text }: Sheet) {
  if (hideDippingTable(shift)) return;

  const dippingRow = ws.lastRow?.number ?? 0;
  ws.mergeCells(`A${dippingRow + 2}:H${dippingRow + 2}`);
  put(ws, `A${dippingRow + 2}`, { value: text.dippingRecords, font: BIG, alignment: CENTER });

  [
    text.tank,
    text.opening,
    text.purchase,
    text.total,
    text.closing,
    text.tankDifference,
    text.actualSold,
    text.posNeg,
  ].forEach((title, index) => {
    heading(ws, `${column(index)}${dippingRow + 3}`, title);
  });

  (shift.shift_tanks ?? []).forEach((tank, index) => {
    const row = dippingRow + 4 + index;
    const rowColor = index % 2 === 0 ? WHITE : ALTERNATE;
    put(ws, `A${row}`, {
      value: tank.name || format(text.tankFallback, { id: tank.id }),
      alignment: LEFT,
      font: SMALL,
      fill: rowColor,
      border: true,
    });
    [
      tank.opening_reading || 0,
      tank.incoming || 0,
      (tank.opening_reading || 0) + (tank.incoming || 0),
      tank.closing_reading || 0,
      tank.tank_difference || 0,
      tank.actual_sold || 0,
      tank.deviation || 0,
    ].forEach((value, offset) => {
      put(ws, `${column(1 + offset)}${row}`, {
        value,
        numFmt: AMOUNT_ZERO,
        alignment: RIGHT,
        font: SMALL,
        fill: rowColor,
        border: true,
      });
    });
  });
}
