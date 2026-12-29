// Port of live-repo src/lib/excel/exporters/ProductionOutputReport.tsx (web: POST /api/exports/
// excel/ProductionOutputReport, called by productionReportsServices.
// ExportProductionOutputReportToExcel from the output report's preview dialog with the report on
// screen). Web runs it inside a Next route; mobile runs the same exceljs code on the device and
// returns the bytes for shareExcel(). Load it lazily:
// `await import('…/exporters/productionOutputReport')`. The sheet text is English on web too.
//
// The sheet uses columns A–F throughout (the PDF's 20% | 16% × 5 grid): the head, the meta strip,
// the KPI figures, the Product Summary, then Batch Detail: per batch a header row, its figures,
// its Outputs and, when it has any, its By-Products.

import type { Cell, CellValue, Worksheet } from 'exceljs';
import type { ProductionOutputReport } from '../../../api/modules/manufacturing/types';
import { readableDate } from '../../../screens/dashboard/format';
import { applyCellStyle, CELL_STYLES, COLORS, FILLS } from '../styles';
import { createWorkbook } from '../workBook';

// ─── Number formats ────────────────────────────────────────────────────────────
const AMT_FMT = '#,###.00';
const QTY_FMT = '#,###.00';

// ─── Column layout (A–F) ───────────────────────────────────────────────────────
const FIRST_COL_CODE = 65; // 'A'
const LAST_COL_CODE = 70; // 'F'
const col = (code: number) => String.fromCharCode(code);

const THIN = { style: 'thin', color: { argb: COLORS.BLACK } } as const;

type Figure = number | string | null | undefined;

// ─── Local helpers ─────────────────────────────────────────────────────────────

const nextRow = (ws: Worksheet) => (ws.lastRow?.number ?? 0) + 1;

/** The table header style across all 6 columns of a row. */
function styleFullHeaderRow(ws: Worksheet, rowNum: number) {
  for (let c = FIRST_COL_CODE; c <= LAST_COL_CODE; c++) {
    applyCellStyle(ws.getCell(`${col(c)}${rowNum}`), CELL_STYLES.tableHeader);
  }
}

/** The data row style (thin borders) across all 6 columns of a row. */
function borderFullRow(ws: Worksheet, rowNum: number) {
  for (let c = FIRST_COL_CODE; c <= LAST_COL_CODE; c++) {
    applyCellStyle(ws.getCell(`${col(c)}${rowNum}`), CELL_STYLES.dataRowText);
  }
}

/** A figure: the style first, then the value with `fmt`, right-aligned. */
function setNumCell(cell: Cell, value: Figure, fmt: string) {
  applyCellStyle(cell, CELL_STYLES.dataRowText);
  cell.value = value ?? null;
  if (value != null) {
    cell.numFmt = fmt;
    cell.alignment = { horizontal: 'right', vertical: 'middle' };
  }
}

/** A full-width section banner (A:F merged, header style). */
function writeSectionBanner(ws: Worksheet, label: string) {
  const rowNum = nextRow(ws);
  ws.addRow([label, ' ', ' ', ' ', ' ', ' ']);
  ws.mergeCells(`A${rowNum}:F${rowNum}`);
  styleFullHeaderRow(ws, rowNum);
  ws.getCell(`A${rowNum}`).alignment = { horizontal: 'left', vertical: 'middle' };
  ws.getRow(rowNum).height = 18;
  return rowNum;
}

/** A sub-section label (A:F merged, grey fill, smaller bold italic). */
function writeSubSectionBanner(ws: Worksheet, label: string) {
  const rowNum = nextRow(ws);
  ws.addRow([label, ' ', ' ', ' ', ' ', ' ']);
  ws.mergeCells(`A${rowNum}:F${rowNum}`);
  for (let c = FIRST_COL_CODE; c <= LAST_COL_CODE; c++) {
    const cell = ws.getCell(`${col(c)}${rowNum}`);
    cell.fill = FILLS.alternateRow;
    cell.border = { top: THIN, bottom: THIN, left: THIN, right: THIN };
  }
  ws.getCell(`A${rowNum}`).font = { bold: true, size: 9, italic: true };
  ws.getCell(`A${rowNum}`).alignment = { horizontal: 'left', vertical: 'middle' };
  ws.getRow(rowNum).height = 16;
}

/** A header row of labels; `aligned` columns get `horizontal`. */
function writeHeaderRow(
  ws: Worksheet,
  labels: string[],
  height: number,
  aligned: string[] = [],
  horizontal: 'left' | 'right' = 'left'
) {
  const rowNum = nextRow(ws);
  ws.addRow(labels);
  styleFullHeaderRow(ws, rowNum);
  ws.getRow(rowNum).height = height;
  aligned.forEach((letter) => {
    ws.getCell(`${letter}${rowNum}`).alignment = { horizontal, vertical: 'middle' };
  });
  return rowNum;
}

/** Adds a data row with the border style and returns its number. */
function writeDataRow(ws: Worksheet, values: CellValue[]) {
  const rowNum = nextRow(ws);
  ws.addRow(values);
  borderFullRow(ws, rowNum);
  return rowNum;
}

// ─── Main exporter ─────────────────────────────────────────────────────────────

export async function exportProductionOutputReportExcel({
  report,
  organizationName,
  userName,
}: {
  report: ProductionOutputReport;
  organizationName: string;
  userName?: string;
}): Promise<ArrayBuffer> {
  try {
    const { period, summary, batches } = report;

    const periodLabel = `${readableDate(period?.from, true)} – ${readableDate(period?.to, true)}`;
    const printedOn = readableDate(undefined, true);

    // ── Workbook & worksheet ─────────────────────────────────────────────────
    const wb = createWorkbook();
    const ws = wb.addWorksheet('Production Output Report');

    ws.columns = [
      { width: 32 }, // A — Product / Batch # / label
      { width: 27 }, // B — Unit / dates
      { width: 22 }, // C — Qty / Work Center
      { width: 22 }, // D — Avg Unit Cost / Cost Center
      { width: 22 }, // E — Total Value / Output Value
      { width: 22 }, // F — Batches / By-Product Value
    ];

    // ── Row 1: organization (A) and title (F) ────────────────────────────────
    ws.addRow([organizationName, ' ', ' ', ' ', ' ', 'Production Output Report']);
    ws.getCell('A1').font = { bold: true, size: 12 };
    ws.getCell('F1').font = { bold: true, size: 12 };

    // ── Row 2: period (F) ────────────────────────────────────────────────────
    ws.addRow([' ', ' ', ' ', ' ', ' ', `Period: ${periodLabel}`]);
    ws.getCell('F2').font = { bold: true, size: 10 };

    // ── Row 3: spacer ────────────────────────────────────────────────────────
    ws.addRow([]);

    // ── Rows 4–5: Report Period (A) | Printed By (D) | Printed On (F) ────────
    ws.addRow(['Report Period', ' ', ' ', 'Printed By', ' ', 'Printed On']);
    styleFullHeaderRow(ws, 4);
    ws.getRow(4).height = 20;

    ws.addRow([periodLabel, ' ', ' ', userName || '', ' ', printedOn]);
    for (let c = FIRST_COL_CODE; c <= LAST_COL_CODE; c++) {
      ws.getCell(`${col(c)}5`).border = { top: THIN, bottom: THIN, left: THIN, right: THIN };
    }
    ws.getRow(5).height = 18;

    // ── Row 6: spacer ────────────────────────────────────────────────────────
    ws.addRow([]);

    // ── KPI cards: Total Batches | Total Output Value | By-Product Value (A:B | C:D | E:F)
    const kpiLabelRow = nextRow(ws);
    ws.addRow(['Total Batches', ' ', 'Total Output Value', ' ', 'By-Product Value', ' ']);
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
    ws.addRow([
      summary?.total_batches ?? 0,
      ' ',
      summary?.total_output_value ?? 0,
      ' ',
      summary?.total_by_product_value ?? 0,
      ' ',
    ]);
    ws.mergeCells(`A${kpiValueRow}:B${kpiValueRow}`);
    ws.mergeCells(`C${kpiValueRow}:D${kpiValueRow}`);
    ws.mergeCells(`E${kpiValueRow}:F${kpiValueRow}`);
    ['A', 'C', 'E'].forEach((letter) => {
      const cell = ws.getCell(`${letter}${kpiValueRow}`);
      if (letter !== 'A') cell.numFmt = AMT_FMT;
      cell.font = { bold: true, size: 14 };
      cell.alignment = { horizontal: 'left', vertical: 'middle' };
      cell.border = { bottom: THIN, left: THIN, right: THIN };
    });
    ws.getRow(kpiValueRow).height = 28;

    ws.addRow([]);

    // ── PRODUCT SUMMARY: Finished Product | Unit | Qty Produced | Avg Unit Cost |
    // Total Value | Batches ──────────────────────────────────────────────────────
    writeSectionBanner(ws, 'PRODUCT SUMMARY');
    writeHeaderRow(
      ws,
      ['Finished Product', 'Unit', 'Qty Produced', 'Avg Unit Cost', 'Total Value', 'Batches'],
      20,
      ['C', 'D', 'E', 'F']
    );

    (summary?.products ?? []).forEach((item) => {
      const rowNum = writeDataRow(ws, [
        item.product?.name ?? '',
        item.measurement_unit?.symbol || item.measurement_unit?.name || '',
        item.total_quantity ?? null,
        item.average_unit_cost ?? null,
        item.total_value ?? null,
        item.batch_count ?? null,
      ]);
      setNumCell(ws.getCell(`C${rowNum}`), item.total_quantity, QTY_FMT);
      setNumCell(ws.getCell(`D${rowNum}`), item.average_unit_cost, QTY_FMT);
      setNumCell(ws.getCell(`E${rowNum}`), item.total_value, AMT_FMT);
      setNumCell(ws.getCell(`F${rowNum}`), item.batch_count, '#,###');
    });

    ws.addRow([]);

    // ── BATCH DETAIL ─────────────────────────────────────────────────────────
    writeSectionBanner(ws, 'BATCH DETAIL');

    // WEB-QUIRK: the second column is headed "Start Date" but holds the batch's whole period
    // (start – end).
    const BATCH_HEADER_LABELS = [
      'Batch #',
      'Start Date',
      'Work Center',
      'Cost Center',
      'Output Value',
      'By-Product Val',
    ];
    const OUTPUT_HEADER_LABELS = ['Product', 'Unit', 'Qty', 'Unit Cost', 'Total Value', 'Value %'];
    const BY_PRODUCT_HEADER_LABELS = [
      'Product',
      'Unit',
      'Qty',
      'Market Value / Unit',
      'Total Market Value',
      '',
    ];

    (batches ?? []).forEach((batch) => {
      // ── The batch's header row and figures ──
      writeHeaderRow(ws, BATCH_HEADER_LABELS, 20, ['E', 'F'], 'right');

      const batchDataRow = writeDataRow(ws, [
        batch.batchNo ?? '',
        `${readableDate(batch.start_date, true)} – ${readableDate(batch.end_date, true)}`,
        batch.work_center?.name ?? '',
        batch.work_center?.cost_center?.name ?? '',
        batch.total_output_value ?? null,
        batch.total_by_product_value ?? null,
      ]);
      setNumCell(ws.getCell(`E${batchDataRow}`), batch.total_output_value, AMT_FMT);
      setNumCell(ws.getCell(`F${batchDataRow}`), batch.total_by_product_value, AMT_FMT);
      ws.getRow(batchDataRow).height = 16;

      // ── Outputs ──
      writeSubSectionBanner(ws, 'OUTPUTS');
      writeHeaderRow(ws, OUTPUT_HEADER_LABELS, 18, ['C', 'D', 'E', 'F']);

      (batch.outputs ?? []).forEach((output) => {
        const rowNum = writeDataRow(ws, [
          output.product?.name ?? '',
          output.measurement_unit?.symbol ?? '',
          null,
          null,
          null,
          null,
        ]);
        setNumCell(ws.getCell(`C${rowNum}`), output.quantity, QTY_FMT);
        setNumCell(ws.getCell(`D${rowNum}`), output.unit_cost, QTY_FMT);
        setNumCell(ws.getCell(`E${rowNum}`), output.total_value, AMT_FMT);
        // The value % as a fraction, so Excel shows it as a percentage (the PDF prints 83.333%).
        if (output.value_percentage != null) {
          const cell = ws.getCell(`F${rowNum}`);
          cell.value = Number(output.value_percentage) / 100;
          cell.numFmt = '0.000%';
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
        }
      });

      // ── By-Products (only when the batch has any) ──
      const byProducts = batch.by_products ?? [];
      if (byProducts.length > 0) {
        writeSubSectionBanner(ws, 'BY-PRODUCTS');
        writeHeaderRow(ws, BY_PRODUCT_HEADER_LABELS, 18, ['C', 'D', 'E'], 'right');

        byProducts.forEach((byProduct) => {
          const rowNum = writeDataRow(ws, [
            byProduct.product?.name ?? '',
            byProduct.measurement_unit?.symbol ?? '',
            null,
            null,
            null,
            '',
          ]);
          setNumCell(ws.getCell(`C${rowNum}`), byProduct.quantity, QTY_FMT);
          setNumCell(ws.getCell(`D${rowNum}`), byProduct.market_value_per_unit, AMT_FMT);
          setNumCell(ws.getCell(`E${rowNum}`), byProduct.total_market_value, AMT_FMT);
        });
      }

      // A small gap between batches.
      ws.addRow([]);
    });

    return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
  } catch (e: any) {
    console.error('Error exporting the production output report:', e);
    throw new Error(e?.message || 'Excel export failed during workbook generation');
  }
}
