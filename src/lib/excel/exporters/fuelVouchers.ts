// Port of live-repo src/lib/excel/exporters/fuelVouchers.tsx (web: POST /api/exports/excel/
// fuelVouchers, called by fuelStationServices.exportFuelVouchersToExcel from the Fuel Vouchers
// Report). Web runs it inside a Next route; mobile runs the same exceljs code on the device and
// returns the bytes for shareExcel(). Load it lazily: `await import('…/exporters/fuelVouchers')`.
// The sheet text is English on web too.

import type { CellValue } from 'exceljs';
import dayjs from 'dayjs';
import type { FuelVouchersReportRow } from '../../../api/modules/fuelStations/types';
import {
  fuelVouchersTotals,
  showsStakeholderColumn,
  type FuelVouchersFilters,
} from '../../../screens/fuelStations/reports/fuelVouchersReport/fuelVouchersLayout';
import { applyCellStyle, CELL_STYLES, ROW_HEIGHTS } from '../styles';
import { createWorkbook } from '../workBook';

export async function exportFuelVouchersExcel({
  fuelVouchers,
  filters,
}: {
  fuelVouchers: FuelVouchersReportRow[];
  filters: FuelVouchersFilters;
}): Promise<ArrayBuffer> {
  try {
    const { totalLts, totalAmount } = fuelVouchersTotals(fuelVouchers);
    const withReceipts = filters.with_receipts === 1;
    const ledgerCount = filters.expense_ledger_ids?.length ?? 0;
    // The Client/Expense column shows unless one client or exactly one expense is picked.
    const stakeholderColumn = showsStakeholderColumn(filters);

    const wb = createWorkbook();
    const ws = wb.addWorksheet('Fuel Vouchers');
    ws.columns = [
      12, // Date
      15, // Voucher No
      25, // Client/Expense Ledger
      15, // Reference
      15, // Product
      25, // Narration
      12, // LTS
      10, // Price
      15, // Amount/Debit
      ...(withReceipts ? [15, 18] : []), // Credit, Running Balance
    ].map((width) => ({ width }));

    // ===== Filters =====
    const filterRow = (row: number, label: string, value: string) => {
      ws.getCell(`A${row}`).value = label;
      applyCellStyle(ws.getCell(`A${row}`), CELL_STYLES.filterLabel);
      ws.mergeCells(`B${row}:C${row}`);
      ws.getCell(`B${row}`).value = value;
      applyCellStyle(ws.getCell(`B${row}`), CELL_STYLES.filterValue);
    };

    if (filters.stationName) filterRow(1, 'Station Name', filters.stationName);
    if (filters.stakeholder_name || ledgerCount === 1) {
      // One expense is named after the first voucher's ledger, as on web.
      if (ledgerCount === 1) {
        filterRow(2, 'Expense', fuelVouchers[0]?.expense_ledger?.name ?? '');
      } else {
        filterRow(2, 'Client Name', filters.stakeholder_name);
      }
    }
    if (filters.from && filters.to) filterRow(3, 'Date Range', `${filters.from} - ${filters.to}`);

    ws.addRow([]);

    // ===== Table header (row 5) =====
    const stakeholderHeading =
      !filters.stakeholder_name && ledgerCount < 1
        ? 'Client/Expense'
        : !filters.stakeholder_name && ledgerCount > 1
          ? 'Expense'
          : filters.stakeholder_name
            ? 'Client'
            : '';
    const headerColumns = [
      'DATE',
      'VOUCHER NO.',
      ...(stakeholderColumn ? [stakeholderHeading] : []),
      'REFERENCE',
      'PRODUCT',
      'NARRATION',
      'LTS',
      'PRICE',
      withReceipts ? 'DEBIT' : 'AMOUNT',
      ...(withReceipts ? ['CREDIT', 'RUNNING BALANCE'] : []),
    ];
    const headingRow = ws.addRow(headerColumns);
    headingRow.height = ROW_HEIGHTS.header;
    for (let c = 0; c < headerColumns.length; c++) {
      applyCellStyle(ws.getCell(`${String.fromCharCode(65 + c)}5`), CELL_STYLES.tableHeader);
    }

    // ===== Vouchers =====
    // LTS and the columns after it are figures.
    const ltsColNo = stakeholderColumn ? 7 : 6;
    let runningBalance = 0;

    if (fuelVouchers.length) {
      fuelVouchers.forEach((fv) => {
        runningBalance += Number(fv.debit) - Number(fv.credit);
        const rowData: CellValue[] = [
          dayjs(fv.transaction_date).format('DD-MM-YYYY'),
          fv.voucherNo,
          ...(stakeholderColumn ? [fv.expense_ledger?.name || fv.stakeholder?.name || ''] : []),
          fv.reference || '',
          fv.product?.name || '',
          fv.narration || '',
          fv.quantity,
          fv.price,
          filters.with_receipts === 0 ? fv.amount : fv.debit,
          ...(withReceipts ? [fv.credit, runningBalance] : []),
        ];

        const dataRow = ws.addRow(rowData);
        dataRow.eachCell((cell, colNumber) => {
          if (colNumber >= ltsColNo) {
            applyCellStyle(cell, CELL_STYLES.dataRowNumeric);
            cell.numFmt = '#,###.00';
          } else {
            applyCellStyle(cell, CELL_STYLES.dataRowText);
          }
        });
      });

      // ===== TOTAL =====
      const totalRowData: CellValue[] = [
        'TOTAL',
        ' ',
        ...(stakeholderColumn ? [' '] : []),
        ' ',
        ' ',
        ' ',
        totalLts,
        ' ',
        totalAmount,
        ...(withReceipts ? [' ', ' '] : []),
      ];
      const totalRow = ws.addRow(totalRowData);
      totalRow.height = ROW_HEIGHTS.total;
      totalRow.eachCell((cell, colNumber) => {
        if (colNumber >= ltsColNo) {
          applyCellStyle(cell, CELL_STYLES.totalRowNumeric);
          cell.numFmt = '#,###.00';
        } else {
          applyCellStyle(cell, CELL_STYLES.totalRowText);
        }
      });
    }

    return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
  } catch (e: any) {
    console.error('Error exporting fuel vouchers:', e);
    throw new Error(e?.message || 'Excel export failed during workbook generation');
  }
}
