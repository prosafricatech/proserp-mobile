// Port of live-repo src/lib/excel/exporters/projectLiabilitiesReport.tsx. Web runs it inside the
// Next route /api/exports/excel/projectLiabilitiesReport (projectsServices.
// exportProjectLiabilitiesExcel, the project dashboard's creditors / debtors document); mobile
// runs the same exceljs code on the device and shares the file. Labels stay in English like web.
import dayjs from 'dayjs';
import { applyCellStyle, CELL_STYLES } from '../styles';
import { createWorkbook } from '../workBook';

const AMT_FMT = '#,###.00';

// The payload web posts: the open tab's group / ledger rows and their total.
export type ProjectLiabilitiesExport = {
  organization?: { name?: string } | null;
  project?: { name?: string; project_name?: string; title?: string } | null;
  currencyCode?: string;
  rows: { label: string; value?: number | null }[];
  total?: number | null;
  // Web's tab index: 0 = creditors, 1 = debtors.
  activeTab: number;
};

export async function exportProjectLiabilitiesExcel(
  exportedData: ProjectLiabilitiesExport
): Promise<ArrayBuffer> {
  try {
    const { organization, project, currencyCode, rows, total, activeTab } = exportedData;

    const orgName = organization?.name || 'Organization';
    const projectName = project?.name || project?.project_name || project?.title || 'Project';
    const asAt = dayjs().format('DD MMM YYYY, HH:mm');

    // ── Workbook & worksheet ───────────────────────────────────────────────────
    const wb = createWorkbook();
    const ws = wb.addWorksheet('Project Liabilities');

    // Column widths — mirrors PDF's flex 2 | flex 1 ratio
    ws.columns = [
      { width: 45 }, // A — Creditor
      { width: 25 }, // B — Amount
    ];

    // ── ROW 1: Org name (A) + Report title (B) ─────────────────────────────
    ws.addRow([orgName, `Project ${activeTab === 0 ? 'Creditors' : 'Debtors'} Summary`]);
    ws.getCell('A1').font = { bold: true, size: 12 };
    ws.getCell('B1').font = { bold: true, size: 12 };
    ws.getCell('B1').alignment = { horizontal: 'right' };

    // ── ROW 2: Project name (B) ─────────────────────────────────────────────
    ws.addRow([' ', projectName]);
    ws.getCell('B2').font = { bold: true, size: 11 };
    ws.getCell('B2').alignment = { horizontal: 'right' };

    // ── ROW 3: Spacer ───────────────────────────────────────────────────────
    ws.addRow([]);

    // ── ROW 4: As At label ──────────────────────────────────────────────────
    ws.addRow(['As At', ' ']);
    ws.getCell('A4').font = { bold: true, size: 10 };

    // ── ROW 5: As At value ──────────────────────────────────────────────────
    ws.addRow([asAt, ' ']);
    ws.getCell('A5').font = { size: 10 };

    // ── ROW 6: Spacer ───────────────────────────────────────────────────────
    ws.addRow([]);

    // ── TABLE HEADER ROW ────────────────────────────────────────────────────
    // PDF: Creditor (flex 2) | Amount/currencyCode (flex 1, right-aligned)
    const headerRowNum = (ws.lastRow?.number ?? 0) + 1;
    ws.addRow([activeTab === 0 ? 'Creditor' : 'Debtor', currencyCode || 'Amount']);
    applyCellStyle(ws.getCell(`A${headerRowNum}`), CELL_STYLES.tableHeader);
    applyCellStyle(ws.getCell(`B${headerRowNum}`), CELL_STYLES.tableHeader);
    ws.getCell(`B${headerRowNum}`).alignment = {
      horizontal: 'right',
      vertical: 'middle',
    };
    ws.getRow(headerRowNum).height = 22;

    // ── DATA ROWS ───────────────────────────────────────────────────────────
    if (rows.length) {
      rows.forEach((row) => {
        const rowNum = (ws.lastRow?.number ?? 0) + 1;
        ws.addRow([row.label, row.value ?? null]);
        applyCellStyle(ws.getCell(`A${rowNum}`), CELL_STYLES.dataRowText);
        applyCellStyle(ws.getCell(`B${rowNum}`), CELL_STYLES.dataRowText);
        if (row.value != null) {
          ws.getCell(`B${rowNum}`).numFmt = AMT_FMT;
          ws.getCell(`B${rowNum}`).alignment = {
            horizontal: 'right',
            vertical: 'middle',
          };
        }
      });
    } else {
      // Empty state — mirrors PDF's "No liabilities available" fallback
      const rowNum = (ws.lastRow?.number ?? 0) + 1;
      ws.addRow(['No liabilities available', ' ']);
      ws.mergeCells(`A${rowNum}:B${rowNum}`);
      applyCellStyle(ws.getCell(`A${rowNum}`), CELL_STYLES.dataRowText);
      ws.getCell(`A${rowNum}`).alignment = {
        horizontal: 'center',
        vertical: 'middle',
      };
    }

    // ── TOTAL ROW ───────────────────────────────────────────────────────────
    // PDF: Total label (flex 2) | total value (flex 1, right-aligned), lightColor fill
    const totalRowNum = (ws.lastRow?.number ?? 0) + 1;
    ws.addRow(['Total', total ?? null]);
    applyCellStyle(ws.getCell(`A${totalRowNum}`), CELL_STYLES.tableHeader);
    applyCellStyle(ws.getCell(`B${totalRowNum}`), CELL_STYLES.tableHeader);
    if (total != null) {
      ws.getCell(`B${totalRowNum}`).numFmt = AMT_FMT;
      ws.getCell(`B${totalRowNum}`).alignment = {
        horizontal: 'right',
        vertical: 'middle',
      };
    }
    ws.getRow(totalRowNum).height = 20;

    // Return Excel buffer
    return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
  } catch (error: any) {
    console.error('Error exporting Project Liabilities Excel:', error);
    throw new Error(error?.message || 'Excel export failed during workbook generation');
  }
}
