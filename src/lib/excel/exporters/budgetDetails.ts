// Port of live-repo src/lib/excel/exporters/budgetDetails.tsx. Web runs it inside the Next route
// /api/exports/excel/budgetDetails (BudgetsDocumentDialog's Excel button); mobile runs the same
// exceljs code on the device and shares the file. Labels stay in English like web.
import { applyCellStyle, CELL_STYLES } from '../styles';
import { createWorkbook } from '../workBook';

interface Task {
  id: number;
  label?: string;
  name?: string;
}

const THIN_BLACK_BORDER = {
  top: { style: 'thin', color: { argb: 'FF000000' } },
  bottom: { style: 'thin', color: { argb: 'FF000000' } },
  left: { style: 'thin', color: { argb: 'FF000000' } },
  right: { style: 'thin', color: { argb: 'FF000000' } },
} as const;

// exportedData: { allTasks, budgetDetails, baseCurrency, withDetails, grouping_mode, organization },
// the same payload web posts. grouping_mode is sent but, as on web, not used by the workbook.
export async function exportBudgetItemsDetailsExcel(exportedData: any): Promise<ArrayBuffer> {
  try {
    const { allTasks, budgetDetails, baseCurrency, withDetails, organization } = exportedData;
    const expenses_budgeted = budgetDetails?.expenses_budgeted;
    const ledger_items = budgetDetails.ledger_items;
    const product_items = budgetDetails.product_items;
    const subcontract_task_items = budgetDetails.subcontract_task_items;

    // ========== HELPER FUNCTIONS ========== //
    // Cells hold real numbers (so users can use them in formulas); the currency code / unit
    // prefix-suffix comes from the number format only.
    const moneyFormat = (currencyCode: string = 'USD'): string => `"${currencyCode}" #,##0.00`;
    const quantityFormat = (unitSymbol: string): string =>
      unitSymbol ? `#,##0.###" ${unitSymbol}"` : '#,##0.###';
    const toNumber = (value: any): number => {
      const n = Number(value);
      return isNaN(n) ? 0 : n;
    };

    const formatPercentage = (budgeted: number, spent: number): any => {
      if (budgeted === 0) return 'unbudgeted';
      return (spent / budgeted) * 100;
    };

    const getTaskLabel = (task: Task | undefined): string => {
      if (!task) return '';
      return task.label || task.name || '';
    };

    const totalBudgetedAmount =
      budgetDetails?.expenses_budgeted?.reduce(
        (total: any, item: any) => total + (item?.budgeted || 0),
        0
      ) || 0;

    const totalSpentAmount =
      budgetDetails?.expenses_budgeted?.reduce(
        (total: any, item: any) => total + (item?.spent || 0),
        0
      ) || 0;

    const percentageSpent = totalBudgetedAmount
      ? (totalSpentAmount / totalBudgetedAmount) * 100
      : 0;

    // create workbook and worksheet
    const wb = createWorkbook();
    const ws = wb.addWorksheet('Budget Details');

    const cellAt = (column: number, row: number) =>
      ws.getCell(`${String.fromCharCode(65 + column)}${row}`);

    // Web's header-cell loop: bold 12 font, then the table header style, then thin borders.
    const styleHeaderCells = (row: number, count: number) => {
      for (let headerCell = 0; headerCell < count; headerCell++) {
        cellAt(headerCell, row).font = { bold: true, size: 12 };
        applyCellStyle(cellAt(headerCell, row), CELL_STYLES.tableHeader);
        cellAt(headerCell, row).border = THIN_BLACK_BORDER;
      }
    };

    // Web's item-cell loop: S/N left aligned, the number columns (from firstRightColumn on) right
    // aligned, every cell bordered.
    const styleItemCells = (row: number, count: number, firstRightColumn: number) => {
      for (let itemCell = 0; itemCell < count; itemCell++) {
        if (itemCell === 0) {
          cellAt(itemCell, row).alignment = { horizontal: 'left' };
        } else if (itemCell >= firstRightColumn) {
          cellAt(itemCell, row).alignment = { horizontal: 'right' };
        }
        cellAt(itemCell, row).border = THIN_BLACK_BORDER;
      }
    };

    ws.columns = [
      { width: 10 },
      { width: 45 },
      { width: 25 },
      { width: 25 },
      { width: 25 },
      { width: 25 },
      { width: 25 },
    ];

    // header section
    ws.addRow([' ', organization.name, ' ', 'Budget Details']);
    ws.addRow([' ', ' ', ' ', budgetDetails.name || 'Unnamed Budget']);

    ws.getCell('B1').font = { bold: true, size: 12 };
    ws.getCell('D1').font = { bold: true, size: 12 };

    ws.addRow([]);

    // info section
    ws.addRow([' ', 'Total Budgeted', 'Total Spent', 'Percentage Spent']);
    ws.addRow([' ', totalBudgetedAmount, totalSpentAmount, percentageSpent / 100]);
    ws.getCell('B5').numFmt = moneyFormat(baseCurrency?.code);
    ws.getCell('C5').numFmt = moneyFormat(baseCurrency?.code);
    ws.getCell('D5').numFmt = '0.00%';
    ws.getCell('D5').alignment = { horizontal: 'left' };

    for (let c = 0; c < 4; c++) {
      for (let r = 4; r < 6; r++) {
        if (r === 4) {
          cellAt(c, r).font = { bold: true, size: 12 };
          applyCellStyle(cellAt(c, r), CELL_STYLES.tableHeader);
        }
        cellAt(c, r).border = THIN_BLACK_BORDER;
      }
    }

    ws.addRow([]);

    // ========== SUMMARY TABLE ========== //
    // WEB-QUIRK: like web, this reads expenses_budgeted.length without a guard (web only offers the
    // Excel button for a budget's own details, which always carry expenses_budgeted).
    if (!withDetails && expenses_budgeted.length) {
      let summaryTableRow = (ws.lastRow?.number ?? 0) + 1;
      ws.getRow(summaryTableRow).values = ['S/N', 'Expense Name', 'Budgeted', 'Spent', 'Percent'];
      ws.getRow(summaryTableRow).height = 20;
      styleHeaderCells(summaryTableRow, 5);

      summaryTableRow += 1;

      expenses_budgeted.forEach((exp: any, index: any) => {
        const percent = formatPercentage(exp.budgeted, exp.spent);
        ws.getRow(summaryTableRow + index).values = [
          index + 1,
          exp.name,
          toNumber(exp.budgeted),
          toNumber(exp.spent),
          typeof percent !== 'string' ? percent / 100 : percent,
        ];

        ws.getCell(`C${summaryTableRow + index}`).numFmt = moneyFormat(baseCurrency?.code);
        ws.getCell(`D${summaryTableRow + index}`).numFmt = moneyFormat(baseCurrency?.code);
        ws.getCell(`E${summaryTableRow + index}`).numFmt = '0.00%';

        styleItemCells(summaryTableRow + index, 5, 2);
      });
    }

    if (withDetails) {
      // WEB-QUIRK: the detailed tables (unlike the on-screen view and the PDF) leave out the
      // exchange rate (amount = rate × quantity) and format each line in its own currency. Kept so
      // the workbook matches web's.

      // ========== LEDGER ITEMS TABLE ========== //
      if (budgetDetails.ledger_items) {
        let ledgerItemsTableRow = (ws.lastRow?.number ?? 0) + 1;
        ws.getRow(ledgerItemsTableRow).values = ['Ledger Items'];
        ws.getCell(`A${ledgerItemsTableRow}`).font = { bold: true, size: 14 };
        ws.getRow(ledgerItemsTableRow + 1).values = [
          'S/N',
          'Expense',
          'Quantity',
          'Rate',
          'Amount',
        ];
        ws.getRow(ledgerItemsTableRow + 1).height = 20;
        styleHeaderCells(ledgerItemsTableRow + 1, 5);

        ledgerItemsTableRow += 2;
        ledger_items.forEach((item: any, index: any) => {
          const row = ledgerItemsTableRow + index;
          const ledgerName = item.ledger?.name || String(item.ledger_id);
          const boundToTask = allTasks?.find((task: any) => task.id === item?.budget_itemable_id);
          const taskLabel = boundToTask ? getTaskLabel(boundToTask) : null;

          const quantity = Number(item.quantity || 0);
          const unitSymbol = item.measurement_unit?.symbol || '';
          const rate = Number(item.rate || 0);
          const currencyCode = item.currency?.code || baseCurrency?.code || 'USD';
          const amount = rate * quantity;

          ws.getRow(row).values = [index + 1, ' ', quantity, rate, amount];
          ws.getCell(`C${row}`).numFmt = quantityFormat(unitSymbol);
          ws.getCell(`D${row}`).numFmt = moneyFormat(currencyCode);
          ws.getCell(`E${row}`).numFmt = moneyFormat(currencyCode);

          if (taskLabel && item.description) {
            ws.getRow(row).height = 80;
            ws.getCell(`B${row}`).value = {
              richText: [
                { text: `${ledgerName}\n` },
                { text: 'bound to\n', font: { bold: true } },
                { text: `${taskLabel}\n` },
                { text: `(${item.description})` },
              ],
            };
          } else if (taskLabel || item.description) {
            if (taskLabel) {
              ws.getCell(`B${row}`).value = {
                richText: [
                  { text: `${ledgerName}\n` },
                  { text: 'bound to:\n', font: { bold: true } },
                  { text: `${taskLabel}\n` },
                ],
              };
            }
            if (item.description) {
              ws.getCell(`B${row}`).value = {
                richText: [{ text: `${ledgerName}\n` }, { text: `(${item.description})` }],
              };
            }
            ws.getRow(row).height = 50;
          } else {
            ws.getCell(`B${row}`).value = `${ledgerName}`;
          }

          ws.getCell(`B${row}`).alignment = {
            wrapText: true,
            vertical: 'middle',
            horizontal: 'left',
          };

          styleItemCells(row, 5, 2);
        });
      }

      // ========== PRODUCTS TABLE ========== //
      if (budgetDetails.product_items) {
        let productsTableRow = (ws.lastRow?.number ?? 0) + 2;
        ws.getRow(productsTableRow).values = ['Products'];
        ws.getCell(`A${productsTableRow}`).font = { bold: true, size: 14 };
        ws.getRow(productsTableRow + 1).values = ['S/N', 'Product', 'Quantity', 'Rate', 'Amount'];
        ws.getRow(productsTableRow + 1).height = 20;
        styleHeaderCells(productsTableRow + 1, 5);

        productsTableRow += 2;
        product_items.forEach((item: any, index: any) => {
          const row = productsTableRow + index;
          const productName = item.product_name || item.product?.name || String(item.id);
          const boundToTask = allTasks?.find((task: any) => task.id === item?.budget_itemable_id);
          const taskLabel = boundToTask ? getTaskLabel(boundToTask) : null;

          const quantity = Number(item.quantity || 0);
          const unitSymbol = item.unit_symbol || item.measurement_unit?.symbol || '';
          const rate = Number(item.rate || 0);
          const currencyCode = item.currency?.code || baseCurrency?.code || 'USD';
          const amount = rate * quantity;

          ws.getRow(row).values = [index + 1, ' ', quantity, rate, amount];
          ws.getCell(`C${row}`).numFmt = quantityFormat(unitSymbol);
          ws.getCell(`D${row}`).numFmt = moneyFormat(currencyCode);
          ws.getCell(`E${row}`).numFmt = moneyFormat(currencyCode);

          if (taskLabel && item.description) {
            ws.getRow(row).height = 80;
            ws.getCell(`B${row}`).value = {
              richText: [
                { text: `${productName}\n` },
                { text: 'bound to:\n', font: { bold: true } },
                { text: `${taskLabel}\n` },
                { text: '(' + item.description + ')' },
              ],
            };
          } else if (taskLabel || item.description) {
            if (taskLabel) {
              ws.getCell(`B${row}`).value = {
                richText: [
                  { text: `${productName}\n` },
                  { text: 'bound to:\n', font: { bold: true } },
                  { text: `${taskLabel}\n` },
                ],
              };
            }
            if (item.description) {
              ws.getCell(`B${row}`).value = `${productName}\n(${item.description})`;
            }
            ws.getRow(row).height = 50;
          } else {
            ws.getCell(`B${row}`).value = `${productName}`;
          }
          ws.getCell(`B${row}`).alignment = {
            wrapText: true,
            vertical: 'middle',
            horizontal: 'left',
          };

          styleItemCells(row, 5, 2);
        });
      }

      // ========== SUBCONTRACT TASKS TABLE ========== //
      if (budgetDetails.subcontract_task_items) {
        let subcontractsTableRow = (ws.lastRow?.number ?? 0) + 2;
        ws.getRow(subcontractsTableRow).values = ['Subcontract Tasks'];
        ws.getCell(`A${subcontractsTableRow}`).font = { bold: true, size: 14 };
        ws.getRow(subcontractsTableRow + 1).values = [
          'S/N',
          'Task Name',
          'Expense Name',
          'Quantity',
          'Rate',
          'Amount',
        ];
        ws.getRow(subcontractsTableRow + 1).height = 20;
        styleHeaderCells(subcontractsTableRow + 1, 6);

        subcontractsTableRow += 2;
        subcontract_task_items.forEach((item: any, index: any) => {
          const row = subcontractsTableRow + index;
          const name = item.project_task?.name || item.project_task?.label || '';
          const description = item.description || '';

          const quantity = Number(item.quantity || 0);
          const unitSymbol = item.project_task?.measurement_unit?.symbol || '';
          const rate = Number(item.rate || 0);
          const currencyCode = item.currency?.code || baseCurrency?.code || 'USD';
          const amount = rate * quantity;

          ws.getRow(row).values = [
            index + 1,
            ' ',
            item.expense_ledger?.name || '',
            quantity,
            rate,
            amount,
          ];
          ws.getCell(`D${row}`).numFmt = quantityFormat(unitSymbol);
          ws.getCell(`E${row}`).numFmt = moneyFormat(currencyCode);
          ws.getCell(`F${row}`).numFmt = moneyFormat(currencyCode);
          ws.getCell(`B${row}`).value = item.description ? `${name}\n(${description})` : `${name}`;

          ws.getCell(`B${row}`).alignment = {
            wrapText: true,
            vertical: 'middle',
            horizontal: 'left',
          };

          styleItemCells(row, 6, 3);
        });
      }
    }

    return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
  } catch (e: any) {
    console.error('Error exporting budget details Excel:', e);
    throw new Error(e?.message || 'Excel export failed during workbook generation');
  }
}
