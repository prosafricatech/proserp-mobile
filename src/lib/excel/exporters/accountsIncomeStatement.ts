// Port of live-repo src/lib/excel/exporters/incomeStatement.tsx. Web runs it inside the Next
// route /api/exports/excel/incomeStatement; mobile runs the same exceljs code on the device and
// shares the file. Labels stay in English like web.
import { readableDate } from '../../../screens/dashboard/format';
import { applyCellStyle, CELL_STYLES, COLORS } from '../styles';
import { createWorkbook } from '../workBook';

export async function exportIncomeStatementToExcel(exportedData: any): Promise<ArrayBuffer> {
  try {
    const { authOrganization, reportData, user } = exportedData;

    // incomes/directExpenses/indirectExpenses are ledger-group trees (subgroups shown
    // collapsible, matching Balance Sheet on screen) — only non-zero branches present. Each node,
    // group or leaf, carries a rolled-up `amounts` array, so totals below (which sum the
    // top-level array) stay correct unchanged; writeLedgerTreeRows() below is what walks the tree
    // for display, using native Excel row outline levels so subgroups collapse the same way the
    // on-screen tree does.
    const incomes = reportData?.incomes || [];
    const directExpenses = reportData?.directExpenses || reportData?.direct_expenses || [];
    const indirectExpenses = reportData?.indirectExpenses || reportData?.indirect_expenses || [];

    // Flat leaves only, for period discovery (periodMeta below) — a group node's own `amounts`
    // would just duplicate periods its children already report.
    const flattenLedgerLeaves = (nodes: any): any[] =>
      (nodes || []).flatMap((node: any) =>
        Array.isArray(node.children) && node.children.length > 0
          ? flattenLedgerLeaves(node.children)
          : [node]
      );

    const getLedgerTotal = (ledger: any) => {
      if (!Array.isArray(ledger?.amounts)) return 0;
      return ledger.amounts.reduce((acc: any, item: any) => acc + (Number(item?.amount) || 0), 0);
    };

    const allLedgers = flattenLedgerLeaves([...incomes, ...directExpenses, ...indirectExpenses]);

    const periodMeta = allLedgers
      .flatMap((ledger: any) => (Array.isArray(ledger.amounts) ? ledger.amounts : []))
      .reduce((acc: any, item: any) => {
        if (!item?.period) return acc;
        if (!acc[item.period]) {
          acc[item.period] = {
            period: item.period,
            start_datetime: item.start_datetime,
            end_datetime: item.end_datetime,
          };
        }
        return acc;
      }, {});

    const periods: any = Object.values(periodMeta).sort((a: any, b: any) => {
      const aTime = a.start_datetime ? new Date(a.start_datetime).getTime() : 0;
      const bTime = b.start_datetime ? new Date(b.start_datetime).getTime() : 0;
      return aTime - bTime;
    });

    // WEB-QUIRK: columns are addressed with String.fromCharCode, so the total column of 25 or 26
    // period columns falls past 'Z' and the export fails, as it does on web.
    const MAX_COLUMNS = 26;

    const mergePeriods = (periods: any) => {
      if (periods.length <= MAX_COLUMNS) return periods.map((p: any) => [p]);

      const groupSize = Math.ceil(periods.length / MAX_COLUMNS);

      const groups = [];

      for (let i = 0; i < periods.length; i += groupSize) {
        groups.push(periods.slice(i, i + groupSize));
      }

      return groups;
    };

    const mergedPeriods = mergePeriods(periods);

    const getAmountItemByPeriod = (ledger: any, period: any) => {
      if (!Array.isArray(ledger?.amounts)) return null;
      return ledger.amounts.find((item: any) => item.period === period) || null;
    };

    const getAmountByPeriod = (ledger: any, period: any) => {
      const matched = getAmountItemByPeriod(ledger, period);
      return Number(matched?.amount) || 0;
    };

    const getAmountByPeriodGroup = (ledger: any, group: any) => {
      return group.reduce((total: any, period: any) => {
        return total + getAmountByPeriod(ledger, period.period);
      }, 0);
    };

    const getSectionPeriodTotal = (items: any, period: any) => {
      if (!Array.isArray(items)) return 0;
      return items.reduce((acc, ledger) => acc + getAmountByPeriod(ledger, period), 0);
    };

    const totalRevenue = incomes.reduce((acc: any, curr: any) => acc + getLedgerTotal(curr), 0);
    const totalCostOfRevenue = directExpenses.reduce(
      (acc: any, curr: any) => acc + getLedgerTotal(curr),
      0
    );
    const totalOperatingExpenses = indirectExpenses.reduce(
      (acc: any, curr: any) => acc + getLedgerTotal(curr),
      0
    );

    const reportPeriod = `${readableDate(reportData.filters.from, true)} - ${readableDate(reportData.filters.to, true)}`;
    const costCenters = reportData.filters.cost_centers;
    const organization = authOrganization.organization;

    const thinBlackBorder = {
      top: { style: 'thin' as const, color: { argb: COLORS.BLACK } },
      bottom: { style: 'thin' as const, color: { argb: COLORS.BLACK } },
      left: { style: 'thin' as const, color: { argb: COLORS.BLACK } },
      right: { style: 'thin' as const, color: { argb: COLORS.BLACK } },
    };

    // create workbook and worksheet
    const wb = createWorkbook();
    const ws = wb.addWorksheet('Income Statement');
    // Each group's own row sits above its children (not a trailing subtotal), so the collapse
    // toggle needs to live on that row too: summaryBelow false tells Excel the parent is above
    // the detail it controls.
    ws.properties.outlineProperties = {
      summaryBelow: false,
      summaryRight: false,
    };

    // column widths
    ws.columns = [
      { width: 30 },
      { width: 25 },
      { width: 25 },
      { width: 25 },
      { width: 25 },
      { width: 25 },
      { width: 25 },
      { width: 25 },
      { width: 25 },
      { width: 25 },
      { width: 25 },
    ];

    // Writes one row per tree node (group or leaf), recursing into children immediately below
    // their own row, and gives every row below the top-level a row outlineLevel so Excel's native
    // group collapse arrows work exactly like the on-screen collapsible tree. Returns the next
    // free row number, since every section below chains off ws.lastRow.
    const writeLedgerTreeRows = (nodes: any[], depth: number, startRow: number): number => {
      let rowNum = startRow;

      nodes.forEach((node: any) => {
        const isGroup = Array.isArray(node.children) && node.children.length > 0;

        const nameCell = ws.getCell(`A${rowNum}`);
        nameCell.value = node.name ?? node.ledger_name;
        nameCell.alignment = { indent: depth };
        nameCell.border = thinBlackBorder;
        if (isGroup) nameCell.font = { bold: true };

        let periodCol = 66;
        mergedPeriods.forEach((period: any) => {
          const cell = ws.getCell(`${String.fromCharCode(periodCol)}${rowNum}`);
          cell.value = getAmountByPeriodGroup(node, period);
          cell.numFmt = '#,###.00';
          cell.border = thinBlackBorder;
          if (isGroup) cell.font = { bold: true };
          periodCol++;
        });

        if (mergedPeriods.length > 1) {
          const usedColumns = ws.getRow(rowNum).cellCount;
          const totalCell = ws.getCell(`${String.fromCharCode(65 + usedColumns)}${rowNum}`);
          totalCell.value = getLedgerTotal(node);
          totalCell.numFmt = '#,###.00';
          totalCell.border = thinBlackBorder;
          if (isGroup) totalCell.font = { bold: true };
        }

        // Top-level rows (immediate children of Revenue/Direct/Indirect) stay always visible;
        // only deeper rows get an outline level, so collapsing a subgroup hides its own
        // descendants without the whole section disappearing.
        if (depth > 0) {
          ws.getRow(rowNum).outlineLevel = depth;
        }

        rowNum++;

        if (isGroup) {
          rowNum = writeLedgerTreeRows(node.children, depth + 1, rowNum);
        }
      });

      return rowNum;
    };

    // A section's per-period totals, then (with more than one period) its overall total.
    const writeTotalCells = (
      row: number,
      periodValue: (group: any) => number,
      overall: number,
      header: boolean
    ) => {
      let col = 66;
      mergedPeriods.forEach((group: any) => {
        const cell = ws.getCell(`${String.fromCharCode(col)}${row}`);
        cell.value = periodValue(group);
        cell.numFmt = '#,###.00';
        if (header) {
          applyCellStyle(cell, CELL_STYLES.tableHeader);
          cell.alignment = { horizontal: 'right' };
        } else {
          cell.font = { bold: true };
          cell.border = thinBlackBorder;
        }
        col++;
      });
      if (mergedPeriods.length > 1) {
        const usedColumns = ws.getRow(row).cellCount;
        const cell = ws.getCell(`${String.fromCharCode(65 + usedColumns)}${row}`);
        cell.value = overall;
        cell.numFmt = '#,###.00';
        if (header) {
          applyCellStyle(cell, CELL_STYLES.tableHeader);
          cell.alignment = { horizontal: 'right' };
        } else {
          cell.font = { bold: true };
          cell.border = thinBlackBorder;
        }
      }
    };

    // The section heading row (Revenue, Cost Of Revenue, Operating Expenses) across the table.
    const writeSectionHeading = (label: string) => {
      const row = (ws.lastRow?.number ?? 0) + 1;
      ws.getCell(`A${row}`).value = label;
      applyCellStyle(ws.getCell(`A${row}`), { ...CELL_STYLES.tableHeader });
      if (mergedPeriods.length > 1) {
        ws.mergeCells(`A${row}:${String.fromCharCode(66 + mergedPeriods.length)}${row}`);
      } else {
        ws.mergeCells(`A${row}:B${row}`);
      }
    };

    const groupTotal = (items: any, group: any) =>
      group.reduce((sum: any, p: any) => sum + getSectionPeriodTotal(items, p.period), 0);

    // header section
    ws.addRow([organization.name, ' ', ' ', 'INCOME STATEMENT']);
    ws.addRow([' ', ' ', ' ', reportPeriod]);

    ws.getCell('A1').font = {
      bold: true,
      size: 12,
    };
    ws.getCell('D1').font = {
      bold: true,
      size: 12,
    };

    ws.addRow([]);

    ws.addRow(['Cost Center', ' ', 'Prepared By', 'Printed On']);
    for (let c = 0; c < 4; c++) {
      ws.getCell(`${String.fromCharCode(65 + c)}4`).font = {
        bold: true,
        size: 12,
      };
      applyCellStyle(ws.getCell(`${String.fromCharCode(65 + c)}4`), CELL_STYLES.tableHeader);
    }

    // DISPLAY COST CENTERS /////////
    let row = 5;
    const col = 65;

    if (costCenters?.length > 0) {
      for (let c = 0; c < costCenters.length; c++) {
        ws.getCell(`${String.fromCharCode(col)}${row}`).value = costCenters[c].name;
        ws.getCell(`${String.fromCharCode(col)}${row}`).border = {
          top: { style: 'thin', color: { argb: 'FF000000' } },
          bottom: { style: 'thin', color: { argb: 'FF000000' } },
          left: { style: 'thin', color: { argb: 'FF000000' } },
          right: { style: 'thin', color: { argb: 'FF000000' } },
        };
        ws.getRow(row).height = 20;
        row++;
      }
    }

    // DISPLAY USER AND PRINT DATA
    ws.getCell('C5').value = user.name;
    ws.getCell('D5').value = readableDate(undefined, true);

    /////// TABLE HEADER ///////
    ws.addRow([]);

    const headerRow = (ws.lastRow?.number ?? 0) + 1;
    ws.getCell(`A${headerRow}`).value = 'Category';

    ws.getRow(headerRow).height = 20;
    ws.getCell(`A${headerRow}`).font = {
      bold: true,
      size: 12,
    };
    applyCellStyle(ws.getCell(`A${headerRow}`), CELL_STYLES.tableHeader);

    let headerCol = 66;

    if (mergedPeriods.length > 1) {
      for (let c = 0; c < mergedPeriods.length; c++) {
        const start = mergedPeriods[c][0];
        const end = mergedPeriods[c][mergedPeriods[c].length - 1];

        const label =
          mergedPeriods[c].length === 1 ? start.period : `${start.period} - ${end.period}`;
        ws.getCell(`${String.fromCharCode(headerCol)}${headerRow}`).value = label;

        ws.getColumn(`${String.fromCharCode(headerCol)}`).width = 25;

        ws.getCell(`${String.fromCharCode(headerCol)}${headerRow}`).font = {
          bold: true,
          size: 12,
        };
        applyCellStyle(
          ws.getCell(`${String.fromCharCode(headerCol)}${headerRow}`),
          CELL_STYLES.tableHeader
        );

        headerCol++;
      }

      // Add total column if the periods are more than 1
      const usedColumns = ws.getRow(headerRow).cellCount;
      ws.getCell(`${String.fromCharCode(65 + usedColumns)}${headerRow}`).value = 'Total';

      ws.getColumn(`${String.fromCharCode(65 + usedColumns)}`).width = 25;

      ws.getCell(`${String.fromCharCode(65 + usedColumns)}${headerRow}`).font = {
        bold: true,
        size: 12,
      };
      applyCellStyle(
        ws.getCell(`${String.fromCharCode(65 + usedColumns)}${headerRow}`),
        CELL_STYLES.tableHeader
      );
    } else {
      for (let c = 0; c < periods.length; c++) {
        ws.getCell(`${String.fromCharCode(headerCol)}${headerRow}`).value = periods[c].period;

        ws.getCell(`${String.fromCharCode(headerCol)}${headerRow}`).font = {
          bold: true,
          size: 12,
        };
        applyCellStyle(
          ws.getCell(`${String.fromCharCode(headerCol)}${headerRow}`),
          CELL_STYLES.tableHeader
        );
        headerCol++;
      }
    }

    /////// REVENUE ///////
    writeSectionHeading('Revenue');

    // revenue data rows
    writeLedgerTreeRows(incomes, 0, (ws.lastRow?.number ?? 0) + 1);

    // revenue totals row
    const revenueTotalsRow = (ws.lastRow?.number ?? 0) + 1;
    ws.getCell(`A${revenueTotalsRow}`).value = 'Total';
    ws.getCell(`A${revenueTotalsRow}`).font = {
      bold: true,
    };
    writeTotalCells(revenueTotalsRow, (group) => groupTotal(incomes, group), totalRevenue, false);

    /////// COST OF REVENUE ///////
    writeSectionHeading('Cost Of Revenue');

    // cost of revenue data rows
    writeLedgerTreeRows(directExpenses, 0, (ws.lastRow?.number ?? 0) + 1);

    // cost of revenue totals row
    const costOfRevenueTotalsRow = (ws.lastRow?.number ?? 0) + 1;
    ws.getCell(`A${costOfRevenueTotalsRow}`).value = 'Total';
    ws.getCell(`A${costOfRevenueTotalsRow}`).font = {
      bold: true,
    };
    writeTotalCells(
      costOfRevenueTotalsRow,
      (group) => groupTotal(directExpenses, group),
      totalCostOfRevenue,
      false
    );

    /////// GROSS PROFIT ///////
    const grossProfitRow = (ws.lastRow?.number ?? 0) + 1;
    ws.getCell(`A${grossProfitRow}`).value = 'Gross Profit';
    applyCellStyle(ws.getCell(`A${grossProfitRow}`), CELL_STYLES.tableHeader);
    writeTotalCells(
      grossProfitRow,
      (group) => groupTotal(incomes, group) - groupTotal(directExpenses, group),
      totalRevenue - totalCostOfRevenue,
      true
    );

    /////// OPERATING EXPENSES ///////
    writeSectionHeading('Operating Expenses');

    // operating expenses data rows
    writeLedgerTreeRows(indirectExpenses, 0, (ws.lastRow?.number ?? 0) + 1);

    // operating expenses totals row
    const operatingExpensesTotalsRow = (ws.lastRow?.number ?? 0) + 1;
    ws.getCell(`A${operatingExpensesTotalsRow}`).value = 'Total';
    ws.getCell(`A${operatingExpensesTotalsRow}`).font = {
      bold: true,
    };
    writeTotalCells(
      operatingExpensesTotalsRow,
      (group) => groupTotal(indirectExpenses, group),
      totalOperatingExpenses,
      false
    );

    /////// NET INCOME ///////
    const netIncomeRow = (ws.lastRow?.number ?? 0) + 1;
    ws.getCell(`A${netIncomeRow}`).value = 'Net Income';
    applyCellStyle(ws.getCell(`A${netIncomeRow}`), CELL_STYLES.tableHeader);
    writeTotalCells(
      netIncomeRow,
      (group) =>
        groupTotal(incomes, group) -
        groupTotal(directExpenses, group) -
        groupTotal(indirectExpenses, group),
      totalRevenue - totalCostOfRevenue - totalOperatingExpenses,
      true
    );

    // Return Excel buffer
    return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
  } catch (error: any) {
    console.error('Error exporting sample Excel:', error);
    throw new Error(error?.message || 'Excel export failed during workbook generation');
  }
}
