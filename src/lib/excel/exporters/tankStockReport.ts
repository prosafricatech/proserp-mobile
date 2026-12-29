// Port of live-repo src/lib/excel/exporters/tankStockReport.tsx (web: POST /api/exports/excel/
// tankStockReport, called by fuelStationServices.exportTankStockReportToExcel from the Tank Stock
// Report). Web runs it inside a Next route; mobile runs the same exceljs code on the device and
// returns the bytes for shareExcel(). Load it lazily: `await import('…/exporters/tankStockReport')`.
// The sheet text is English on web too.

import type { TankStockProduct } from '../../../api/modules/fuelStations/types';
import { readableDate } from '../../../screens/dashboard/format';
import {
  summarizeTankStock,
  tankStockTotals,
  type TankStockDay,
} from '../../../screens/fuelStations/reports/tankStockReport/tankStockData';
import { applyCellStyle, CELL_STYLES } from '../styles';
import { createWorkbook } from '../workBook';

const THIN = { style: 'thin', color: { argb: 'FF000000' } } as const;
const BORDER = { top: THIN, bottom: THIN, left: THIN, right: THIN };

const HEADINGS = ['Period', 'Product', 'Tank', 'Opening', 'Stock In', 'Stock Out', 'Closing'];

export async function exportTankStockReportExcel({
  reportData,
  organizationName,
  stationName,
  from,
  to,
}: {
  reportData: TankStockDay[];
  organizationName: string;
  stationName: string;
  from: string;
  to: string;
}): Promise<ArrayBuffer> {
  try {
    // Summary: first opening, summed movements, last closing - per tank.
    const summary = summarizeTankStock(reportData);

    const wb = createWorkbook();
    const ws = wb.addWorksheet('Tank Stock Report');
    ws.columns = [22, 20, 18, 15, 15, 15, 15].map((width) => ({ width }));

    ws.addRow([organizationName, '', '', '', '', '', stationName]);
    ws.addRow(['', '', '', '', '', '', 'Tank Stock Report']);
    ws.addRow(['', '', '', '', '', '', `${readableDate(from, true)}-${readableDate(to, true)}`]);
    for (let r = 1; r <= 3; r++) ws.getRow(r).font = { bold: true, size: 12 };
    ws.addRow([]);

    const writeHeader = () => {
      const row = ws.addRow(HEADINGS);
      row.height = 20;
      row.eachCell((cell) => applyCellStyle(cell, CELL_STYLES.tableHeader));
    };

    const writeProducts = (label: string, products: TankStockProduct[]) => {
      const startRow = (ws.lastRow?.number ?? 0) + 1;

      products.forEach((product) => {
        const totals = tankStockTotals(product.tanks);
        const productStart = (ws.lastRow?.number ?? 0) + 1;

        product.tanks.forEach((tank) => {
          const row = ws.addRow([
            '',
            '',
            tank.tank,
            tank.opening,
            tank.stock_in,
            tank.stock_out,
            tank.closing,
          ]);
          for (let c = 3; c <= 7; c++) {
            const cell = row.getCell(c);
            cell.border = BORDER;
            if (c > 3) {
              cell.numFmt = '#,##0.00';
              cell.alignment = { horizontal: 'right', vertical: 'middle' };
            }
          }
        });

        // Totals only colour the tank and figure columns: Period and Product stay merged down
        // through this row, as in the Dipping Report.
        const totalRow = ws.addRow([
          '',
          '',
          'TOTAL',
          totals.opening,
          totals.stock_in,
          totals.stock_out,
          totals.closing,
        ]);
        for (let c = 3; c <= 7; c++) {
          const cell = totalRow.getCell(c);
          applyCellStyle(cell, CELL_STYLES.tableHeader);
          cell.border = BORDER;
          if (c > 3) {
            cell.numFmt = '#,##0.00';
            cell.alignment = { horizontal: 'right', vertical: 'middle' };
          }
        }

        ws.mergeCells(`B${productStart}:B${totalRow.number}`);
        const productCell = ws.getCell(`B${productStart}`);
        productCell.value = product.name;
        productCell.border = BORDER;
        productCell.alignment = { wrapText: true, vertical: 'middle', horizontal: 'left' };
      });

      // Mobile: a day without products has nothing to merge (web would merge the label into the
      // heading row above).
      const endRow = ws.lastRow?.number ?? startRow;
      if (endRow < startRow) return;
      ws.mergeCells(`A${startRow}:A${endRow}`);
      const cell = ws.getCell(`A${startRow}`);
      cell.value = label;
      cell.border = BORDER;
      cell.alignment = { wrapText: true, vertical: 'middle', horizontal: 'center' };
    };

    reportData.forEach((day) => {
      writeHeader();
      writeProducts(readableDate(day.date), day.readings);
      ws.addRow([]);
    });

    const summaryRow = ws.addRow(['Summary']);
    ws.mergeCells(`A${summaryRow.number}:G${summaryRow.number}`);
    const summaryCell = ws.getCell(`A${summaryRow.number}`);
    applyCellStyle(summaryCell, CELL_STYLES.tableHeader);
    summaryCell.alignment = { horizontal: 'center', vertical: 'middle' };
    writeHeader();
    writeProducts('SUMMARY', summary);

    return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
  } catch (e: any) {
    console.error('Error exporting tank stock report:', e);
    throw new Error(e?.message || 'Excel export failed during workbook generation');
  }
}
