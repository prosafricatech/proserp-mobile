// Port of live-repo src/lib/excel/exporters/dippingReport.tsx (web: POST /api/exports/excel/
// dippingReport, called by fuelStationServices.exportDippingReportToExcel from the Dipping
// Report). Web runs it inside a Next route; mobile runs the same exceljs code on the device and
// returns the bytes for shareExcel(). Load it lazily: `await import('…/exporters/dippingReport')`.
// The sheet text is English on web too.

import type { CellValue } from 'exceljs';
import type { DippingReportEntry } from '../../../api/modules/fuelStations/types';
import { readableDate } from '../../../screens/dashboard/format';
import {
  dippingTotals,
  summarizeDippings,
  withAccumulatedDeviation,
} from '../../../screens/fuelStations/reports/dippingReport/dippingReportData';
import { applyCellStyle, CELL_STYLES } from '../styles';
import { createWorkbook } from '../workBook';

const THIN = { style: 'thin', color: { argb: 'FF000000' } } as const;
const BORDER = { top: THIN, bottom: THIN, left: THIN, right: THIN };
const FIGURES = '#,###.00';

const HEADINGS = [
  'Opening',
  'Stock In',
  'Stock Out',
  'Closing',
  'Tank Difference',
  'Deviation',
] as const;

// 65 = A … 76 = L.
const col = (code: number) => String.fromCharCode(code);

export async function exportDippingReportExcel({
  reportData,
  organizationName,
  stationName,
  from,
  to,
  showCumulativeDeviation = true,
  showCalculatedStock = true,
}: {
  reportData: DippingReportEntry[];
  organizationName: string;
  stationName: string;
  from: string;
  to: string;
  showCumulativeDeviation?: boolean;
  showCalculatedStock?: boolean;
}): Promise<ArrayBuffer> {
  try {
    // J (Cumulative Deviation), K (Calculated Stock) and L (Stock Deviation) are the trailing
    // columns: the hidden ones are blanked while the sheet is written, then spliced off the end.
    const columnsToRemove: number[] = [];
    if (!showCumulativeDeviation) columnsToRemove.push(10, 12);
    if (!showCalculatedStock) columnsToRemove.push(11);
    const lastColLetter = col(65 + (12 - columnsToRemove.length) - 1);
    const cumCol = <T>(value: T) => (showCumulativeDeviation ? value : '');

    const productArray = summarizeDippings(reportData);
    const finalReport = withAccumulatedDeviation(reportData);

    const wb = createWorkbook();
    const ws = wb.addWorksheet('Dipping Report');
    ws.columns = [12, 15, 15, 15, 15, 15, 15, 15, 15, 25, 15, 15].map((width) => ({ width }));

    // ===== Header =====
    const blanks = (count: number) => Array<string>(count).fill(' ');
    ws.addRow([organizationName, ...blanks(10), stationName]);
    ws.addRow([...blanks(11), 'Dipping Report']);
    ws.addRow([...blanks(11), `${readableDate(from, true)}-${readableDate(to, true)}`]);
    for (let r = 1; r <= 3; r++) {
      for (let c = 65; c <= 77; c++) ws.getCell(`${col(c)}${r}`).font = { bold: true, size: 12 };
    }
    ws.addRow([]);

    const writeHeadings = (row: number) => {
      ws.getCell(`A${row}`).value = 'Period';
      ws.mergeCells(`B${row}:C${row}`);
      ws.getCell(`B${row}`).value = 'Details';
      HEADINGS.forEach((heading, index) => {
        ws.getCell(`${col(68 + index)}${row}`).value = heading;
      });
      ws.getCell(`J${row}`).value = cumCol('Cumulative Deviation');
      ws.getCell(`K${row}`).value = 'Calculated Stock';
      ws.getCell(`L${row}`).value = cumCol('Stock Deviation');

      ws.getRow(row).height = 20;
      for (let c = 65; c <= 76; c++) {
        applyCellStyle(ws.getCell(`${col(c)}${row}`), CELL_STYLES.tableHeader);
      }
    };

    const writePeriod = (first: number, last: number, text: string) => {
      ws.mergeCells(`A${first}:A${last}`);
      const cell = ws.getCell(`A${first}`);
      cell.value = text;
      cell.alignment = { wrapText: true, vertical: 'middle', horizontal: 'center' };
      cell.border = BORDER;
    };

    const writeProduct = (first: number, rows: number, name: string) => {
      ws.mergeCells(`B${first}:B${first + rows - 1}`);
      const cell = ws.getCell(`B${first}`);
      cell.value = name;
      cell.alignment = { wrapText: true, vertical: 'middle', horizontal: 'left' };
      cell.border = BORDER;
    };

    // C..L: borders; D..L: right-aligned figures.
    const styleFigures = (row: number) => {
      for (let c = 67; c <= 76; c++) {
        const cell = ws.getCell(`${col(c)}${row}`);
        cell.border = BORDER;
        if (c > 67) {
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
          cell.numFmt = FIGURES;
        }
      }
    };

    // C..L of a row.
    const writeValues = (row: number, values: CellValue[]) =>
      values.forEach((value, index) => {
        ws.getCell(`${col(67 + index)}${row}`).value = value ?? null;
      });

    // ===== One block per dipping =====
    let dippingRow = (ws.lastRow?.number ?? 0) + 1;

    finalReport.forEach((dipping) => {
      const tankCount = dipping.readings.reduce((acc, reading) => acc + reading.tanks.length, 0);
      // Deviation (crash fix): web gives a block Σtanks + 3 rows, but its products take
      // Σ(tanks + 1) rows plus a gap between two of them, so from a third product on the next
      // block's merged headings land on this block's cells and exceljs throws. The block now
      // takes as many rows as its products need; with one or two products it is web's size.
      const tanksLength = Math.max(tankCount + 3, tankCount + 2 * dipping.readings.length - 1);

      writeHeadings(dippingRow);
      writePeriod(
        dippingRow + 1,
        dippingRow + tanksLength,
        `${readableDate(dipping.from, true)}\nTo\n${readableDate(dipping.to, true)}\n\n${dipping.dippingNo ?? ''}`
      );

      let currentRow = dippingRow + 1;
      dipping.readings.forEach((reading) => {
        writeProduct(currentRow, reading.tanks.length + 1, reading.name);
        const totals = dippingTotals(reading.tanks);

        reading.tanks.forEach((tank) => {
          writeValues(currentRow, [
            tank.tank,
            tank.opening,
            tank.stock_in,
            tank.stock_out,
            tank.reading,
            // WEB-QUIRK: the Excel rows print the server's tank difference; the PDF's rows work
            // it out from the opening, stock in and closing.
            tank.tank_difference,
            tank.deviation,
            cumCol(tank.accumulated_deviation),
            tank.calculated_stock,
            cumCol(tank.cummulative_deviation),
          ]);
          styleFigures(currentRow);
          currentRow++;
        });

        // The TOTAL row (web writes it under every tank, the next tank overwriting it).
        if (reading.tanks.length > 0) {
          writeValues(currentRow, [
            'TOTAL',
            totals.opening || 0,
            totals.stockIn || 0,
            totals.stockOut || 0,
            totals.reading || 0,
            totals.tankDifference || 0,
            totals.deviation || 0,
            ' ',
            totals.calculatedStock || 0,
            cumCol(totals.cumulativeDeviation || 0),
          ]);
          styleFigures(currentRow);
        }
        for (let c = 67; c <= 76; c++) {
          const cell = ws.getCell(`${col(c)}${currentRow}`);
          applyCellStyle(cell, CELL_STYLES.tableHeader);
          if (c > 67) cell.alignment = { horizontal: 'right', vertical: 'middle' };
        }

        currentRow += 2;
      });

      dippingRow += tanksLength + 2;
    });

    ws.addRow([]);

    // ===== Summary =====
    const summaryRow = (ws.lastRow?.number ?? 0) + 1;
    ws.mergeCells(`A${summaryRow}:${lastColLetter}${summaryRow}`);
    const summaryCell = ws.getCell(`A${summaryRow}`);
    summaryCell.value = 'Summary';
    applyCellStyle(summaryCell, CELL_STYLES.tableHeader);
    ws.getRow(summaryRow).height = 20;
    summaryCell.border = BORDER;
    summaryCell.alignment = { horizontal: 'center', vertical: 'middle' };

    writeHeadings(summaryRow + 1);

    // WEB-QUIRK: the Summary's period cell spans the last dipping's tanks + 3 rows (web's reduce
    // keeps only the last dipping's count), whatever the Summary's own length.
    const lastTankCount =
      reportData.length > 0
        ? reportData[reportData.length - 1].readings.reduce(
            (acc, reading) => acc + reading.tanks.length,
            0
          )
        : 0;
    writePeriod(
      summaryRow + 2,
      summaryRow + lastTankCount + 4,
      `${readableDate(from, true)}\nTo\n${readableDate(to, true)}\n\nSUMMARY`
    );

    let currentRow = summaryRow + 2;
    productArray.forEach((product) => {
      const totals = dippingTotals(product.tanks);
      writeProduct(currentRow, product.tanks.length + 1, product.name);

      product.tanks.forEach((tank, tankIndex) => {
        const row = currentRow + tankIndex;
        writeValues(row, [
          tank.tank,
          tank.opening,
          tank.stock_in || 0,
          tank.stock_out || 0,
          tank.reading || 0,
          tank.tank_difference || 0,
          tank.deviation || 0,
          cumCol(tank.running_deviation || 0),
          tank.calculated_stock || 0,
          cumCol(tank.cummulative_deviation || 0),
        ]);
        styleFigures(row);
      });

      const totalRow = currentRow + product.tanks.length;
      writeValues(totalRow, [
        'TOTAL',
        totals.opening || 0,
        totals.stockIn || 0,
        totals.stockOut || 0,
        totals.reading || 0,
        totals.tankDifference || 0,
        totals.deviation || 0,
        ' ',
        totals.calculatedStock || 0,
        cumCol(totals.cumulativeDeviation || 0),
      ]);
      for (let c = 67; c <= 76; c++) {
        const cell = ws.getCell(`${col(c)}${totalRow}`);
        applyCellStyle(cell, CELL_STYLES.tableHeader);
        if (c > 67) {
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
          cell.numFmt = FIGURES;
        }
      }

      currentRow += product.tanks.length + 2;
    });

    // Remove the hidden columns last, highest first (spliceColumns shifts the rest left).
    [...columnsToRemove].sort((a, b) => b - a).forEach((index) => ws.spliceColumns(index, 1));

    return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
  } catch (e: any) {
    console.error('Error exporting dipping report:', e);
    throw new Error(e?.message || 'Excel export failed during workbook generation');
  }
}
