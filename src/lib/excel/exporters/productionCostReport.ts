// Port of live-repo src/lib/excel/exporters/productionCostReport.tsx (web: POST /api/exports/excel/
// ProductionCostReport, called by productionReportsServices.ExportProductionCostReportToExcel from
// the cost report's preview dialog with the report on screen). Web runs it inside a Next route;
// mobile runs the same exceljs code on the device and returns the bytes for shareExcel(). Load it
// lazily: `await import('…/exporters/productionCostReport')`. The sheet text is English on web
// too.
//
// The sheet uses columns A–F throughout: the head, the meta strip, the KPI figures (Net
// Production Cost on its own row), then the Cost Breakdown, Material Consumptions, Ledger Expenses
// and (when there are any) By-Products Offset sections, each row followed by its batches.

import type { Cell, CellValue, Worksheet } from 'exceljs';
import type { ProductionCostReport } from '../../../api/modules/manufacturing/types';
import { readableDate } from '../../../screens/dashboard/format';
import { applyCellStyle, CELL_STYLES, COLORS, FILLS } from '../styles';
import { createWorkbook } from '../workBook';

// ─── Number formats ────────────────────────────────────────────────────────────
const AMT_FMT = '#,###.00';
const QTY_FMT = '#,###.00';

// ─── Column layout: A–F (6 columns) ────────────────────────────────────────────
const FIRST_COL_CODE = 65; // 'A'
const LAST_COL_CODE = 70; // 'F'
const col = (code: number) => String.fromCharCode(code);

const THIN = { style: 'thin', color: { argb: COLORS.BLACK } } as const;

type Figure = number | string | null | undefined;

// ─── Shared row helpers ────────────────────────────────────────────────────────

const nextRow = (ws: Worksheet) => (ws.lastRow?.number ?? 0) + 1;

/** The table header style on all 6 columns of a row. */
function styleHeaderRow(ws: Worksheet, rowNum: number) {
  for (let c = FIRST_COL_CODE; c <= LAST_COL_CODE; c++) {
    applyCellStyle(ws.getCell(`${col(c)}${rowNum}`), CELL_STYLES.tableHeader);
  }
}

/** The data row style (thin borders) on all 6 columns of a row. */
function styleBorderRow(ws: Worksheet, rowNum: number) {
  for (let c = FIRST_COL_CODE; c <= LAST_COL_CODE; c++) {
    applyCellStyle(ws.getCell(`${col(c)}${rowNum}`), CELL_STYLES.dataRowText);
  }
}

/** A figure in a cell, right-aligned with `fmt`; always after styleBorderRow / styleHeaderRow. */
function setNum(cell: Cell, value: Figure, fmt: string) {
  cell.value = value ?? null;
  if (value != null) {
    cell.numFmt = fmt;
    cell.alignment = { horizontal: 'right', vertical: 'middle' };
  }
}

/** A full-width section banner (A:F merged, header style, centred), as the PDF's headings. */
function writeSectionBanner(ws: Worksheet, label: string) {
  const rowNum = nextRow(ws);
  ws.addRow([label, ' ', ' ', ' ', ' ', ' ']);
  ws.mergeCells(`A${rowNum}:F${rowNum}`);
  styleHeaderRow(ws, rowNum);
  ws.getCell(`A${rowNum}`).alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(rowNum).height = 20;
  return rowNum;
}

/** A grey italic label above a row's batches (A:F merged), as the PDF's sub-headings. */
function writeSubLabel(ws: Worksheet, label: string) {
  const rowNum = nextRow(ws);
  ws.addRow([label, ' ', ' ', ' ', ' ', ' ']);
  ws.mergeCells(`A${rowNum}:F${rowNum}`);
  for (let c = FIRST_COL_CODE; c <= LAST_COL_CODE; c++) {
    const cell = ws.getCell(`${col(c)}${rowNum}`);
    cell.fill = FILLS.alternateRow;
    cell.border = { top: THIN, bottom: THIN, left: THIN, right: THIN };
  }
  ws.getCell(`A${rowNum}`).font = {
    bold: true,
    size: 8,
    italic: true,
    color: { argb: COLORS.GRAY },
  };
  ws.getCell(`A${rowNum}`).alignment = { horizontal: 'left', vertical: 'middle' };
  ws.getRow(rowNum).height = 14;
}

/** A table header row; `numericCols` (0-based) are right-aligned. */
function writeTableHeader(ws: Worksheet, labels: string[], numericCols: number[] = []) {
  const rowNum = nextRow(ws);
  ws.addRow([...labels, ...Array<string>(6 - labels.length).fill(' ')]);
  styleHeaderRow(ws, rowNum);
  ws.getRow(rowNum).height = 18;
  numericCols.forEach((colIdx) => {
    ws.getCell(`${col(FIRST_COL_CODE + colIdx)}${rowNum}`).alignment = {
      horizontal: 'right',
      vertical: 'middle',
    };
  });
  return rowNum;
}

/** Adds a data row with the border style and returns its number. */
function writeDataRow(ws: Worksheet, values: CellValue[]) {
  const rowNum = nextRow(ws);
  ws.addRow(values);
  styleBorderRow(ws, rowNum);
  return rowNum;
}

// ─── Main exporter ─────────────────────────────────────────────────────────────

export async function exportProductionCostReportExcel({
  report,
  organizationName,
  userName,
}: {
  report: ProductionCostReport;
  organizationName: string;
  userName?: string;
}): Promise<ArrayBuffer> {
  try {
    const periodLabel = `${readableDate(report.period?.from, true)} - ${readableDate(report.period?.to, true)}`;
    const printedOn = readableDate(undefined, true);

    // ── Summary figures (as the PDF's cost breakdown) ────────────────────────
    const materialCost = Number(report.summary?.total_material_cost || 0);
    const expenseCost = Number(report.summary?.total_ledger_expense_cost || 0);
    const byProductOffset = Number(report.summary?.total_by_product_offset || 0);
    const breakdownTotal = materialCost + expenseCost + byProductOffset;
    const netCost = Number(report.summary?.net_production_cost || 0);

    const pct = (value: number) => (breakdownTotal > 0 ? (value / breakdownTotal) * 100 : 0);

    // ── Workbook & worksheet ─────────────────────────────────────────────────
    const wb = createWorkbook();
    const ws = wb.addWorksheet('Production Cost Report');

    ws.columns = [
      { width: 28 }, // A — S/N / label / batch no
      { width: 30 }, // B — Product / Ledger / Date
      { width: 16 }, // C — Unit / Currency / Qty
      { width: 22 }, // D — Total Qty / Rate / Market Value per Unit
      { width: 22 }, // E — Avg Unit Cost / Exchange Rate / Total
      { width: 32 }, // F — Total Cost / Remarks / Total Amount
    ];

    // ── Row 1: organization (A) and title (F) ────────────────────────────────
    ws.addRow([organizationName, ' ', ' ', ' ', ' ', 'Production Cost Report']);
    ws.getCell('A1').font = { bold: true, size: 12 };
    ws.getCell('F1').font = { bold: true, size: 12 };

    // ── Row 2: period (F) ────────────────────────────────────────────────────
    ws.addRow([' ', ' ', ' ', ' ', ' ', `Period: ${periodLabel}`]);
    ws.getCell('F2').font = { bold: true, size: 10 };

    // ── Row 3: spacer ────────────────────────────────────────────────────────
    ws.addRow([]);

    // ── Rows 4–5: Printed By | Printed On | Report Period (A:B | C:D | E:F) ──
    ws.addRow(['Printed By', ' ', 'Printed On', ' ', 'Report Period', ' ']);
    ws.mergeCells('A4:B4');
    ws.mergeCells('C4:D4');
    ws.mergeCells('E4:F4');
    styleHeaderRow(ws, 4);
    ws.getRow(4).height = 20;

    ws.addRow([userName || '', ' ', printedOn, ' ', periodLabel, ' ']);
    ws.mergeCells('A5:B5');
    ws.mergeCells('C5:D5');
    ws.mergeCells('E5:F5');
    for (let c = FIRST_COL_CODE; c <= LAST_COL_CODE; c++) {
      ws.getCell(`${col(c)}5`).border = { top: THIN, bottom: THIN, left: THIN, right: THIN };
    }
    ws.getRow(5).height = 18;

    // ── Row 6: spacer ────────────────────────────────────────────────────────
    ws.addRow([]);

    // ── KPI cards: three on one row (A:B | C:D | E:F), then Net Production Cost
    // on its own full-width row as the key figure ─────────────────────────────
    const kpiLabelRow = nextRow(ws);
    ws.addRow(['Total Material Cost', ' ', 'Total Expense Cost', ' ', 'By-Product Offset', ' ']);
    ws.mergeCells(`A${kpiLabelRow}:B${kpiLabelRow}`);
    ws.mergeCells(`C${kpiLabelRow}:D${kpiLabelRow}`);
    ws.mergeCells(`E${kpiLabelRow}:F${kpiLabelRow}`);
    ['A', 'C', 'E'].forEach((letter) => {
      const cell = ws.getCell(`${letter}${kpiLabelRow}`);
      cell.font = { bold: true, size: 9 };
      cell.alignment = { horizontal: 'left', vertical: 'middle' };
      cell.border = { top: THIN, left: THIN, right: THIN };
    });
    ws.getRow(kpiLabelRow).height = 16;

    const kpiValueRow = nextRow(ws);
    ws.addRow([materialCost, ' ', expenseCost, ' ', byProductOffset, ' ']);
    ws.mergeCells(`A${kpiValueRow}:B${kpiValueRow}`);
    ws.mergeCells(`C${kpiValueRow}:D${kpiValueRow}`);
    ws.mergeCells(`E${kpiValueRow}:F${kpiValueRow}`);
    ['A', 'C', 'E'].forEach((letter) => {
      const cell = ws.getCell(`${letter}${kpiValueRow}`);
      cell.numFmt = AMT_FMT;
      cell.font = { bold: true, size: 13 };
      cell.alignment = { horizontal: 'left', vertical: 'middle' };
      cell.border = { bottom: THIN, left: THIN, right: THIN };
    });
    ws.getRow(kpiValueRow).height = 26;

    const netLabelRow = nextRow(ws);
    ws.addRow(['Net Production Cost', ' ', ' ', ' ', ' ', ' ']);
    ws.mergeCells(`A${netLabelRow}:F${netLabelRow}`);
    styleHeaderRow(ws, netLabelRow);
    ws.getCell(`A${netLabelRow}`).font = { bold: true, size: 10 };
    ws.getCell(`A${netLabelRow}`).alignment = { horizontal: 'left', vertical: 'middle' };
    ws.getRow(netLabelRow).height = 16;

    const netValueRow = nextRow(ws);
    ws.addRow([netCost, ' ', ' ', ' ', ' ', ' ']);
    ws.mergeCells(`A${netValueRow}:F${netValueRow}`);
    ws.getCell(`A${netValueRow}`).value = netCost;
    ws.getCell(`A${netValueRow}`).numFmt = AMT_FMT;
    ws.getCell(`A${netValueRow}`).font = { bold: true, size: 16 };
    ws.getCell(`A${netValueRow}`).alignment = { horizontal: 'left', vertical: 'middle' };
    for (let c = FIRST_COL_CODE; c <= LAST_COL_CODE; c++) {
      ws.getCell(`${col(c)}${netValueRow}`).border = { bottom: THIN, left: THIN, right: THIN };
    }
    ws.getRow(netValueRow).height = 28;

    ws.addRow([]);

    // ── COST BREAKDOWN: Category | Amount | % Share ──────────────────────────
    writeSectionBanner(ws, 'COST BREAKDOWN');
    writeTableHeader(ws, ['Category', 'Amount', '% Share', ' ', ' ', ' '], [1, 2]);

    [
      { label: 'Materials', value: materialCost },
      { label: 'Ledger Expenses', value: expenseCost },
      { label: 'By-Product Offset', value: byProductOffset },
    ].forEach(({ label, value }) => {
      const rowNum = writeDataRow(ws, [label, null, null, ' ', ' ', ' ']);
      setNum(ws.getCell(`B${rowNum}`), value, AMT_FMT);
      // A fraction, so Excel shows it as a percentage with one decimal.
      setNum(ws.getCell(`C${rowNum}`), pct(value) / 100, '0.0%');
    });

    ws.addRow([]);

    // ── MATERIAL CONSUMPTIONS: S/N | Product | Unit | Total Qty | Avg Unit Cost | Total Cost
    writeSectionBanner(ws, 'MATERIAL CONSUMPTIONS');
    writeTableHeader(
      ws,
      ['S/N', 'Product', 'Unit', 'Total Qty', 'Avg Unit Cost', 'Total Cost'],
      [3, 4, 5]
    );

    (report.material_consumptions ?? []).forEach((item, idx) => {
      const rowNum = writeDataRow(ws, [
        `${idx + 1}.`,
        item.product?.name ?? '',
        item.measurement_unit?.symbol ?? '',
        null,
        null,
        null,
      ]);
      ws.getCell(`A${rowNum}`).alignment = { horizontal: 'center', vertical: 'middle' };
      setNum(ws.getCell(`D${rowNum}`), item.total_quantity, QTY_FMT);
      setNum(ws.getCell(`E${rowNum}`), item.average_unit_cost, AMT_FMT);
      setNum(ws.getCell(`F${rowNum}`), item.total_cost, AMT_FMT);

      // The batches that consumed this material: Batch | Date | Qty | Unit Cost | Total.
      const batches = item.batches ?? [];
      if (batches.length > 0) {
        writeSubLabel(ws, 'Batches that consumed this material');
        writeTableHeader(ws, ['Batch', 'Date', 'Qty', 'Unit Cost', 'Total', ' '], [2, 3, 4]);

        batches.forEach((batch) => {
          const bRowNum = writeDataRow(ws, [
            batch.batchNo ?? '',
            readableDate(batch.end_date, true),
            null,
            null,
            null,
            ' ',
          ]);
          setNum(ws.getCell(`C${bRowNum}`), batch.quantity, QTY_FMT);
          setNum(ws.getCell(`D${bRowNum}`), batch.unit_cost, AMT_FMT);
          setNum(ws.getCell(`E${bRowNum}`), batch.total_cost, AMT_FMT);
        });
      }
    });

    ws.addRow([]);

    // ── LEDGER EXPENSES: S/N | Ledger | Currency | Total Amount ──────────────
    writeSectionBanner(ws, 'LEDGER EXPENSES');
    writeTableHeader(ws, ['S/N', 'Ledger', 'Currency', 'Total Amount', ' ', ' '], [3]);

    (report.ledger_expenses ?? []).forEach((item, idx) => {
      const rowNum = writeDataRow(ws, [
        `${idx + 1}.`,
        item.ledger?.name ?? '',
        item.currency?.name ?? '',
        null,
        ' ',
        ' ',
      ]);
      ws.getCell(`A${rowNum}`).alignment = { horizontal: 'center', vertical: 'middle' };
      setNum(ws.getCell(`D${rowNum}`), item.total_amount, AMT_FMT);

      // The batches charged with this expense, with the exchange rate column only when one of
      // them was charged in another currency.
      const batches = item.batches ?? [];
      if (batches.length > 0) {
        const showExchangeRate = batches.some((batch) => Number(batch.exchange_rate || 1) !== 1);

        writeSubLabel(ws, 'Production batches receiving this expense allocation');

        if (showExchangeRate) {
          // WEB-QUIRK: six columns only, so the remarks are left out when the exchange rate shows
          // (the PDF has both).
          writeTableHeader(
            ws,
            ['Batch', 'Date', 'Qty', 'Rate', 'Exch. Rate', 'Total'],
            [2, 3, 4, 5]
          );
          batches.forEach((batch) => {
            const bRowNum = writeDataRow(ws, [
              batch.batchNo ?? '',
              readableDate(batch.end_date, true),
              null,
              null,
              null,
              null,
            ]);
            setNum(ws.getCell(`C${bRowNum}`), batch.quantity, QTY_FMT);
            setNum(ws.getCell(`D${bRowNum}`), batch.rate, AMT_FMT);
            setNum(ws.getCell(`E${bRowNum}`), batch.exchange_rate, QTY_FMT);
            setNum(ws.getCell(`F${bRowNum}`), batch.total, AMT_FMT);
          });
        } else {
          writeTableHeader(ws, ['Batch', 'Date', 'Qty', 'Rate', 'Total', 'Remarks'], [2, 3, 4]);
          batches.forEach((batch) => {
            const bRowNum = writeDataRow(ws, [
              batch.batchNo ?? '',
              readableDate(batch.end_date, true),
              null,
              null,
              null,
              batch.remarks || '',
            ]);
            setNum(ws.getCell(`C${bRowNum}`), batch.quantity, QTY_FMT);
            setNum(ws.getCell(`D${bRowNum}`), batch.rate, AMT_FMT);
            setNum(ws.getCell(`E${bRowNum}`), batch.total, AMT_FMT);
          });
        }
      }
    });

    // ── BY-PRODUCTS OFFSET (only when there are any): S/N | Product | Unit | Total Qty |
    // Cost Reduction ───────────────────────────────────────────────────────────
    const byProducts = report.by_products ?? [];
    if (byProducts.length > 0) {
      ws.addRow([]);

      writeSectionBanner(ws, 'BY-PRODUCTS OFFSET');
      writeTableHeader(ws, ['S/N', 'Product', 'Unit', 'Total Qty', 'Cost Reduction', ' '], [3, 4]);

      byProducts.forEach((item, idx) => {
        const rowNum = writeDataRow(ws, [
          `${idx + 1}.`,
          item.product?.name ?? '',
          item.measurement_unit?.symbol ?? '',
          null,
          null,
          ' ',
        ]);
        ws.getCell(`A${rowNum}`).alignment = { horizontal: 'center', vertical: 'middle' };
        setNum(ws.getCell(`D${rowNum}`), item.total_quantity, QTY_FMT);
        setNum(ws.getCell(`E${rowNum}`), item.total_market_value, AMT_FMT);

        // The batches that produced this by-product, when the server lists them.
        const batches = item.batches ?? [];
        if (batches.length > 0) {
          writeSubLabel(ws, 'Production batches producing this by-product offset');
          writeTableHeader(
            ws,
            ['Batch', 'Date', 'Qty', 'Market Value / Unit', 'Total Market Value', ' '],
            [2, 3, 4]
          );

          batches.forEach((batch) => {
            const bRowNum = writeDataRow(ws, [
              batch.batchNo ?? '',
              readableDate(batch.end_date, true),
              null,
              null,
              null,
              ' ',
            ]);
            setNum(ws.getCell(`C${bRowNum}`), batch.quantity, QTY_FMT);
            setNum(ws.getCell(`D${bRowNum}`), batch.market_value_per_unit, AMT_FMT);
            setNum(ws.getCell(`E${bRowNum}`), batch.total_market_value, AMT_FMT);
          });
        }
      });
    }

    return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
  } catch (e: any) {
    console.error('Error exporting the production cost report:', e);
    throw new Error(e?.message || 'Excel export failed during workbook generation');
  }
}
