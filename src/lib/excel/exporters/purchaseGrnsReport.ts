// Port of live-repo src/lib/excel/exporters/PurchaseGrnsReport.tsx (web: POST /api/exports/excel/
// purchaseGrnsReport, called by purchaseServices.exportPurchaseGrnsReportToExcel from the
// purchase order GRNs report). Web runs it inside a Next route; mobile runs the same exceljs
// code on the device and shares the file with shareExcel(). The sheet text is English on web too.
import type {
  PurchaseGrnsReport,
  PurchaseGrnsReportItem,
} from '../../../api/modules/procurement/purchaseOrders/services';
import type { Organization } from '../../../auth/types';
import { readableDate } from '../../../screens/dashboard/format';
import { applyCellStyle, CELL_STYLES, COLORS, getAlternatingRowFill } from '../styles';
import { createWorkbook } from '../workBook';
import { getExcelColumnName } from './procurementExcelUtils';

const QTY_FMT = '#,###.000';

export type ReceivedGrn = {
  grnNo: string;
  date_received: string;
  products: { productId: number; quantity: number }[];
};

// The GRN columns of the report: received_items grouped by grnNo, in the order they first
// appear (web groupedGrnsItems, shared by the on-screen table, the PDF and this export).
export function groupReceivedItems(items: PurchaseGrnsReportItem[]): ReceivedGrn[] {
  const grouped = new Map<string, ReceivedGrn>();
  items.forEach((item) => {
    item.received_items.forEach((received) => {
      const key = received.grnNo;
      if (!grouped.has(key)) {
        grouped.set(key, { grnNo: key, date_received: received.date_received, products: [] });
      }
      grouped.get(key)?.products.push({ productId: item.id, quantity: received.quantity });
    });
  });
  return Array.from(grouped.values());
}

// The quantity a GRN received for an order line (web receivedItems.products.find).
export const receivedQuantity = (grn: ReceivedGrn, itemId: number) =>
  grn.products.find((product) => product.productId === itemId)?.quantity;

// Ordered less everything the GRNs received (web unReceivedQuantity, not clamped).
export const pendingQuantity = (item: PurchaseGrnsReportItem, grns: ReceivedGrn[]) =>
  item.quantity - grns.reduce((total, grn) => total + (receivedQuantity(grn, item.id) ?? 0), 0);

export async function exportPurchaseGrnsReportToExcel(exportedData: {
  organization: Organization;
  user?: { name?: string } | null;
  purchaseGrnsReport: PurchaseGrnsReport;
}) {
  try {
    const { purchaseGrnsReport, organization, user } = exportedData;
    const receivedItems = groupReceivedItems(purchaseGrnsReport.purchase_order_items);

    // Column layout (1-based)
    // S/N | Products | Unit | Ordered | [GRN 1..n] | Pending
    const COL_SN = 1;
    const COL_PRODUCT = 2;
    const COL_UNIT = 3;
    const COL_ORDERED = 4;
    const COL_PENDING = 5 + receivedItems.length;
    const TOTAL_COLS = COL_PENDING;
    const lastCol = getExcelColumnName(TOTAL_COLS);

    const wb = createWorkbook();
    const ws = wb.addWorksheet('GRNs Report');

    ws.getColumn(getExcelColumnName(COL_SN)).width = 8;
    ws.getColumn(getExcelColumnName(COL_PRODUCT)).width = 35;
    ws.getColumn(getExcelColumnName(COL_UNIT)).width = 12;
    ws.getColumn(getExcelColumnName(COL_ORDERED)).width = 18;
    for (let i = 0; i < receivedItems.length; i++) {
      ws.getColumn(getExcelColumnName(5 + i)).width = 18;
    }
    ws.getColumn(getExcelColumnName(COL_PENDING)).width = 18;

    // Row 1: Org name (A) + Report title (last col)
    const r1 = Array(TOTAL_COLS).fill(' ');
    r1[0] = organization?.name || '';
    r1[TOTAL_COLS - 1] = 'PURCHASE ORDER GRNS REPORT';
    ws.addRow(r1);
    ws.getCell('A1').font = { bold: true, size: 12 };
    ws.getCell(`${lastCol}1`).font = { bold: true, size: 12 };
    ws.getCell(`${lastCol}1`).alignment = { horizontal: 'right' };

    // Row 2: Order No (last col)
    const r2 = Array(TOTAL_COLS).fill(' ');
    r2[TOTAL_COLS - 1] = purchaseGrnsReport.orderNo || '';
    ws.addRow(r2);
    ws.getCell(`${lastCol}2`).font = { bold: true, size: 11 };
    ws.getCell(`${lastCol}2`).alignment = { horizontal: 'right' };

    // Row 3: As at (last col)
    const r3 = Array(TOTAL_COLS).fill(' ');
    r3[TOTAL_COLS - 1] = `As at: ${readableDate(undefined, true)}`;
    ws.addRow(r3);
    ws.getCell(`${lastCol}3`).font = { bold: true, size: 10 };
    ws.getCell(`${lastCol}3`).alignment = { horizontal: 'right' };

    // Row 4: Spacer
    ws.addRow([]);

    // Meta section — vertical list, label col A, value col B
    const addMetaRow = (label: string, value: string) => {
      const rowNum = (ws.lastRow?.number ?? 0) + 1;
      const row = Array(TOTAL_COLS).fill('');
      row[0] = label;
      row[1] = value;
      ws.addRow(row);
      if (label) {
        ws.getCell(`A${rowNum}`).font = { bold: true, size: 9, color: { argb: COLORS.GRAY } };
      }
      ws.getCell(`B${rowNum}`).font = { size: 10 };
      ws.getRow(rowNum).height = 16;
    };

    addMetaRow('Order No', purchaseGrnsReport.orderNo || '');
    addMetaRow('Stakeholder', purchaseGrnsReport.stakeholder?.name || '');
    addMetaRow('Order Date', readableDate(purchaseGrnsReport.order_date, false));
    addMetaRow('Printed By', user?.name || '');
    addMetaRow('Printed On', readableDate(undefined, true));

    // Spacer before table
    ws.addRow([]);

    // Table header row
    // PDF header cells show two lines: main label + date — replicated with richText + wrapText
    const headerRowNum = (ws.lastRow?.number ?? 0) + 1;

    const setHdr = (col: number, label: string, subLabel?: string, alignRight = false) => {
      const cell = ws.getCell(`${getExcelColumnName(col)}${headerRowNum}`);
      cell.value = subLabel
        ? { richText: [{ text: label }, { text: '\n' }, { text: subLabel }] }
        : label;
      applyCellStyle(cell, CELL_STYLES.tableHeader);
      cell.alignment = {
        horizontal: alignRight ? 'right' : 'center',
        vertical: 'middle',
        wrapText: true,
      };
    };

    setHdr(COL_SN, 'S/N');
    setHdr(COL_PRODUCT, 'Products');
    setHdr(COL_UNIT, 'Unit');
    setHdr(COL_ORDERED, 'Ordered', readableDate(purchaseGrnsReport.order_date, false), true);

    receivedItems.forEach((grn, i) => {
      setHdr(5 + i, grn.grnNo, readableDate(grn.date_received, false), true);
    });

    setHdr(COL_PENDING, 'Pending', readableDate(undefined, false), true);

    ws.getRow(headerRowNum).height = 30;

    // Data rows
    purchaseGrnsReport.purchase_order_items.forEach((item, index) => {
      const rowNum = (ws.lastRow?.number ?? 0) + 1;
      const fill = getAlternatingRowFill(index);
      const unReceivedQuantity = pendingQuantity(item, receivedItems);

      const setTxt = (col: number, value: string) => {
        const cell = ws.getCell(`${getExcelColumnName(col)}${rowNum}`);
        cell.value = value;
        applyCellStyle(cell, { ...CELL_STYLES.dataRowText, fill });
      };

      const setNum = (col: number, value: number) => {
        const cell = ws.getCell(`${getExcelColumnName(col)}${rowNum}`);
        cell.value = value;
        cell.numFmt = QTY_FMT;
        applyCellStyle(cell, { ...CELL_STYLES.dataRowNumeric, fill });
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
      };

      setTxt(COL_SN, String(index + 1));
      ws.getCell(`${getExcelColumnName(COL_SN)}${rowNum}`).alignment = {
        horizontal: 'center',
        vertical: 'middle',
      };
      setTxt(COL_PRODUCT, item.product?.name || '');
      setTxt(COL_UNIT, item.measurement_unit?.symbol || '');
      setNum(COL_ORDERED, item.quantity);

      receivedItems.forEach((grn, i) => {
        setNum(5 + i, receivedQuantity(grn, item.id) ?? 0);
      });

      setNum(COL_PENDING, unReceivedQuantity);

      ws.getRow(rowNum).height = 16;
    });

    return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
  } catch (e: any) {
    console.error('Error exporting GRNs report to Excel:', e);
    throw new Error(e?.message || 'Excel export failed during workbook generation');
  }
}
