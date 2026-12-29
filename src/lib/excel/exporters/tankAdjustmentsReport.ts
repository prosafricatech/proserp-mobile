// Port of live-repo src/lib/excel/exporters/tankAdjustmentsReport.tsx (web: POST /api/exports/
// excel/tankAdjustmentsReport, called by fuelStationServices.exportTankAdjustmentsReportToExcel
// from the Tank Adjustments Report). Web runs it inside a Next route; mobile runs the same exceljs
// code on the device and returns the bytes for shareExcel(). Load it lazily:
// `await import('…/exporters/tankAdjustmentsReport')`. The sheet text is English on web too.

import type { CellValue } from 'exceljs';
import type { TankAdjustmentRow } from '../../../api/modules/fuelStations/types';
import { readableDate } from '../../../screens/dashboard/format';
import {
  signedValue,
  summarizeAdjustments,
  totalValue,
} from '../../../screens/fuelStations/reports/tankAdjustmentsReport/summarizeAdjustments';
import { applyCellStyle, CELL_STYLES } from '../styles';
import { createWorkbook } from '../workBook';

const THIN = { style: 'thin', color: { argb: 'FF000000' } } as const;
const BORDER = { top: THIN, bottom: THIN, left: THIN, right: THIN };

export async function exportTankAdjustmentsReportExcel({
  reportData,
  organizationName,
  stationNames,
  from,
  to,
}: {
  reportData: TankAdjustmentRow[];
  organizationName: string;
  /** The stations the report was run for, '' for all. */
  stationNames: string;
  from: string;
  to: string;
}): Promise<ArrayBuffer> {
  try {
    const wb = createWorkbook();
    const ws = wb.addWorksheet('Tank Adjustments');
    ws.columns = [20, 20, 18, 16, 20, 16, 16, 14, 14, 18, 40].map((width) => ({ width }));

    ws.addRow([organizationName]);
    ws.addRow(['Tank Adjustments Report']);
    ws.addRow([stationNames || 'All stations']);
    ws.addRow([`${readableDate(from, true)} - ${readableDate(to, true)}`]);
    for (let r = 1; r <= 4; r++) ws.getRow(r).font = { bold: true, size: 12 };
    ws.addRow([]);

    const writeHeader = (headings: string[]) => {
      const row = ws.addRow(headings);
      row.height = 20;
      row.eachCell((cell) => applyCellStyle(cell, CELL_STYLES.tableHeader));
    };

    const writeRow = (values: CellValue[]) => {
      const row = ws.addRow(values);
      row.eachCell({ includeEmpty: true }, (cell) => {
        cell.border = BORDER;
        if (typeof cell.value === 'number') cell.numFmt = '#,##0.00';
      });
    };

    writeHeader([
      'Date',
      'Station',
      'Shift',
      'Cashier',
      'Tank',
      'Product',
      'Added',
      'Removed',
      'Price',
      'Value',
      'Description',
    ]);
    reportData.forEach((row) => {
      writeRow([
        readableDate(row.date, true),
        row.station,
        row.shiftNo,
        row.cashier,
        row.tank,
        row.product,
        row.operator === '+' ? row.quantity : null,
        row.operator === '-' ? row.quantity : null,
        row.price,
        signedValue(row),
        row.description,
      ]);
    });

    ws.addRow([]);
    ws.addRow(['Summary']).font = { bold: true, size: 12 };
    writeHeader(['Station', 'Tank', 'Product', 'Added', 'Removed', 'Net', 'Net Value']);
    summarizeAdjustments(reportData).forEach((row) => {
      writeRow([row.station, row.tank, row.product, row.added, row.removed, row.net, row.netValue]);
    });
    writeRow(['Total Value', '', '', null, null, null, totalValue(reportData)]);

    return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
  } catch (e: any) {
    console.error('Error exporting tank adjustments report:', e);
    throw new Error(e?.message || 'Excel export failed during workbook generation');
  }
}
