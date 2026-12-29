// Port of live-repo src/lib/excel/exporters/stockReport.tsx (web: POST /api/exports/excel/
// stockReport, called by storeServices.exportStockReportToExcel from the store Stock Report).
// Web runs it inside a Next route; mobile runs the same exceljs code on the device and shares
// the file with shareExcel(). The sheet text is English on web too.
import { readableDate } from '../../../screens/dashboard/format';
import { applyCellStyle, CELL_STYLES, COLORS } from '../styles';
import { createWorkbook } from '../workBook';

const AMT_FMT = '#,###.00';
const QTY_FMT = '#,###.##';

// live-repo src/lib/excel/uitls.ts getExcelColumnName (1 → A, 27 → AA).
function getExcelColumnName(index: number): string {
  let column = '';
  while (index > 0) {
    const remainder = (index - 1) % 26;
    column = String.fromCharCode(65 + remainder) + column;
    index = Math.floor((index - 1) / 26);
  }
  return column;
}

function styleHeaderRow(ws: any, rowNum: number, totalCols: number) {
  for (let i = 1; i <= totalCols; i++) {
    applyCellStyle(ws.getCell(`${getExcelColumnName(i)}${rowNum}`), CELL_STYLES.tableHeader);
  }
}

function styleBorderRow(ws: any, rowNum: number, totalCols: number) {
  for (let i = 1; i <= totalCols; i++) {
    applyCellStyle(ws.getCell(`${getExcelColumnName(i)}${rowNum}`), CELL_STYLES.dataRowText);
  }
}

function setNum(cell: any, value: any, fmt: string) {
  cell.value = value ?? null;
  if (value != null) {
    cell.numFmt = fmt;
    cell.alignment = { horizontal: 'right', vertical: 'middle' };
  }
}

export async function exportStockReportToExcel(exportedData: any): Promise<ArrayBuffer> {
  try {
    const {
      stockData,
      authObject,
      store,
      productCategories,
      costCenter,
      date,
      hasPermissionToView,
      withDetails,
    } = exportedData;

    const {
      authOrganization,
      authUser: { user },
    } = authObject;
    const orgName = authOrganization.organization.name || '';
    const reportPeriod = `As at: ${readableDate(date, true)}`;

    const totalAmount = (stockData || []).reduce(
      (total: number, stock: any) => total + stock.latest_rate * stock.balance,
      0
    );

    // With details, Product Name and Type give way to the product's detail columns.
    const detailColDefs = withDetails
      ? [
          { label: 'Item Name', getValue: (s: any) => s.item_name || '' },
          { label: 'Brand', getValue: (s: any) => s.brand || '' },
          { label: 'Model', getValue: (s: any) => s.model || '' },
          { label: 'Specifications', getValue: (s: any) => s.specifications || '' },
          { label: 'SKU', getValue: (s: any) => s.sku || '' },
          { label: 'Category', getValue: (s: any) => s.category?.name || '' },
          { label: 'Description', getValue: (s: any) => s.description || '' },
        ]
      : [];

    const financialColDefs = [
      { label: 'Unit', getValue: (s: any) => s.measurement_unit?.symbol || '' },
      { label: 'Balance', getValue: (s: any) => s.balance, isNumeric: true, fmt: QTY_FMT },
      ...(hasPermissionToView
        ? [
            {
              label: 'Latest Rate',
              getValue: (s: any) => s.latest_rate,
              isNumeric: true,
              fmt: AMT_FMT,
            },
            {
              label: 'Amount',
              getValue: (s: any) =>
                s.balance != null && s.latest_rate != null ? s.balance * s.latest_rate : null,
              isNumeric: true,
              fmt: AMT_FMT,
            },
          ]
        : []),
    ];

    // Without details: S/N + Product Name + Type + financial columns.
    // With details:    S/N + detail columns + financial columns.
    const baseColCount = withDetails ? 1 : 3;
    const totalCols = baseColCount + detailColDefs.length + financialColDefs.length;
    const lastCol = getExcelColumnName(totalCols);

    const wb = createWorkbook();
    const ws = wb.addWorksheet('Stock Report');

    ws.columns = [
      { width: 16 }, // S/N
      ...(!withDetails
        ? [
            { width: 35 }, // Product Name
            { width: 14 }, // Type
          ]
        : []),
      ...(withDetails
        ? [
            { width: 25 }, // Item Name
            { width: 18 }, // Brand
            { width: 18 }, // Model
            { width: 22 }, // Specifications
            { width: 14 }, // SKU
            { width: 20 }, // Category
            { width: 30 }, // Description
          ]
        : []),
      { width: 12 }, // Unit
      { width: 16 }, // Balance
      ...(hasPermissionToView ? [{ width: 18 }, { width: 22 }] : []),
    ];

    // Row 1: organization name (A) + report title (last column)
    const r1 = Array(totalCols).fill(' ');
    r1[0] = orgName;
    r1[totalCols - 1] = 'Stock Report';
    ws.addRow(r1);
    ws.getCell('A1').font = { bold: true, size: 12 };
    ws.getCell(`${lastCol}1`).font = { bold: true, size: 12 };
    ws.getCell(`${lastCol}1`).alignment = { horizontal: 'right' };

    // Row 2: store name (last column)
    const r2 = Array(totalCols).fill(' ');
    r2[totalCols - 1] = store?.name || '';
    ws.addRow(r2);
    ws.getCell(`${lastCol}2`).font = { bold: true, size: 11 };
    ws.getCell(`${lastCol}2`).alignment = { horizontal: 'right' };

    // Row 3: period (last column)
    const r3 = Array(totalCols).fill(' ');
    r3[totalCols - 1] = reportPeriod;
    ws.addRow(r3);
    ws.getCell(`${lastCol}3`).font = { bold: true, size: 10 };
    ws.getCell(`${lastCol}3`).alignment = { horizontal: 'right' };

    // Row 4: spacer
    ws.addRow([]);

    // Meta section: label in column A, value in column B.
    const addMetaRow = (label: string, value: string) => {
      const rowNum = (ws.lastRow?.number ?? 0) + 1;
      ws.addRow([label, value, ...Array(totalCols - 2).fill('')]);
      if (label) {
        ws.getCell(`A${rowNum}`).font = { bold: true, size: 9, color: { argb: COLORS.GRAY } };
      }
      ws.getCell(`B${rowNum}`).font = { size: 10 };
      ws.getRow(rowNum).height = 16;
    };

    // Web lists every cost center of the report (all of them when none was picked).
    if (costCenter?.length > 0) {
      costCenter.forEach((cc: any, i: number) => {
        addMetaRow(i === 0 ? 'Cost Centers' : '', cc.name);
      });
    } else {
      addMetaRow('Cost Centers', 'All');
    }

    if (productCategories?.length > 0) {
      addMetaRow('Categories', productCategories.map((cat: any) => cat.name).join(', '));
    } else {
      addMetaRow('Categories', 'All');
    }

    addMetaRow('Printed By', user.name);
    addMetaRow('Printed On', readableDate(undefined, true));

    // Spacer before the table
    ws.addRow([]);

    // Table header row
    const headerRowNum = (ws.lastRow?.number ?? 0) + 1;
    ws.addRow([
      'S/N',
      ...(!withDetails ? ['Product Name', 'Type'] : []),
      ...detailColDefs.map((d) => d.label),
      ...financialColDefs.map((d) => d.label),
    ]);
    styleHeaderRow(ws, headerRowNum, totalCols);
    ws.getRow(headerRowNum).height = 20;

    // Right-align the financial headers (Unit, Balance and, for finance users, Rate, Amount).
    const financialStartIdx = baseColCount + detailColDefs.length + 1;
    for (let i = financialStartIdx; i <= totalCols; i++) {
      ws.getCell(`${getExcelColumnName(i)}${headerRowNum}`).alignment = {
        horizontal: 'right',
        vertical: 'middle',
      };
    }

    // Data rows
    (stockData || []).forEach((stock: any, index: number) => {
      const rowNum = (ws.lastRow?.number ?? 0) + 1;
      ws.addRow([
        index + 1,
        ...(!withDetails ? [stock.name, stock.type || ''] : []),
        ...detailColDefs.map((d) => d.getValue(stock)),
        ...financialColDefs.map((d) => d.getValue(stock)),
      ]);
      styleBorderRow(ws, rowNum, totalCols);
      ws.getCell(`A${rowNum}`).alignment = { horizontal: 'center', vertical: 'middle' };

      // Number formats for the financial columns, after styleBorderRow.
      let colIndex = financialStartIdx;

      // Unit
      setNum(
        ws.getCell(`${getExcelColumnName(colIndex)}${rowNum}`),
        stock.measurement_unit?.symbol || null,
        QTY_FMT
      );
      colIndex++;

      // Balance
      setNum(
        ws.getCell(`${getExcelColumnName(colIndex)}${rowNum}`),
        stock.balance ?? null,
        QTY_FMT
      );
      colIndex++;

      if (hasPermissionToView) {
        // Latest Rate
        setNum(
          ws.getCell(`${getExcelColumnName(colIndex)}${rowNum}`),
          stock.latest_rate ?? null,
          AMT_FMT
        );
        colIndex++;

        // Amount
        setNum(
          ws.getCell(`${getExcelColumnName(colIndex)}${rowNum}`),
          stock.balance != null && stock.latest_rate != null
            ? stock.balance * stock.latest_rate
            : null,
          AMT_FMT
        );
      }
    });

    // Total row, for finance users only (like the PDF).
    if (hasPermissionToView) {
      const totalRowNum = (ws.lastRow?.number ?? 0) + 1;
      ws.addRow([]);
      ws.mergeCells(`A${totalRowNum}:${getExcelColumnName(totalCols - 1)}${totalRowNum}`);
      ws.getCell(`A${totalRowNum}`).value = 'Total';
      styleHeaderRow(ws, totalRowNum, totalCols);
      ws.getCell(`A${totalRowNum}`).alignment = { horizontal: 'right', vertical: 'middle' };
      setNum(ws.getCell(`${getExcelColumnName(totalCols)}${totalRowNum}`), totalAmount, AMT_FMT);
      ws.getRow(totalRowNum).height = 20;
    }

    return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
  } catch (e: any) {
    console.error('Error exporting Excel:', e);
    throw new Error(e?.message || 'Excel export failed during workbook generation');
  }
}
