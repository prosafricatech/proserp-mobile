// Port of live-repo src/lib/excel/exporters/reconciliationStatement.tsx. Web runs it inside the
// Next route /api/exports/excel/reconciliationStatement; mobile runs the same exceljs code on the
// device and shares the file. Labels stay in English like web.
import type { Worksheet } from 'exceljs';
import type { ReconciliationStatementData } from '../../../api/modules/accounts/bankReconciliation/services';
import { formatDate } from '../../../screens/accounts/bankReconciliation/reconciliation/format';
import {
  accountName,
  balanceRows,
  describeEntryMatch,
  describeLineMatch,
  DOCUMENT_TEXT,
  FLAG_LABELS,
  FLAG_ORDER,
  statementBalancesText,
  statementStatusText,
  viewLabel,
} from '../../../screens/accounts/reports/reconciliationStatement/reconciliationStatementHelpers';
import { applyCellStyle, CELL_STYLES } from '../styles';
import { createWorkbook } from '../workBook';

const AMOUNT_FORMAT = '#,##0.00';

// Colours the flag so the reconciled / unreconciled split reads at a glance.
const FLAG_FONT_COLOURS: Record<string, string> = {
  Reconciled: 'FF1B7A3D',
  Unreconciled: 'FFC62828',
  'Partly matched': 'FFB26A00',
  Outstanding: 'FF1565C0',
  Ignored: 'FF666666',
};

// Writes a titled block (organization / report / period) at the top of a sheet.
function writeSheetHeader(
  ws: Worksheet,
  organizationName: string,
  title: string,
  subtitle: string
) {
  ws.addRow([organizationName]);
  ws.addRow([title]);
  ws.addRow([subtitle]);
  ws.getCell('A1').font = { bold: true, size: 12 };
  ws.getCell('A2').font = { bold: true, size: 12 };
  ws.getCell('A3').font = { size: 10 };
  ws.addRow([]);
}

function writeTable(
  ws: Worksheet,
  headers: string[],
  rows: (string | number | null | undefined)[][],
  amountCols: number[],
  flagCol: number
) {
  const headerRow = ws.addRow(headers);
  headerRow.height = 22;
  headers.forEach((_, i) => applyCellStyle(headerRow.getCell(i + 1), CELL_STYLES.tableHeader));

  rows.forEach((values) => {
    const row = ws.addRow(values);
    values.forEach((_, i) => {
      const cell = row.getCell(i + 1);
      const isAmount = amountCols.includes(i + 1);
      applyCellStyle(cell, isAmount ? CELL_STYLES.dataRowNumeric : CELL_STYLES.dataRowText);
      if (isAmount) cell.numFmt = AMOUNT_FORMAT;
      cell.alignment = { ...(cell.alignment || {}), vertical: 'top', wrapText: true };
    });
    const flagCell = row.getCell(flagCol);
    const colour = FLAG_FONT_COLOURS[String(flagCell.value)];
    if (colour) flagCell.font = { ...(flagCell.font || {}), bold: true, color: { argb: colour } };
  });
}

export async function exportReconciliationStatementToExcel(exportedData: {
  authOrganization?: { organization?: { name?: string } } | null;
  reportData: ReconciliationStatementData;
  user?: { name?: string } | null;
}): Promise<ArrayBuffer> {
  try {
    const { authOrganization, reportData, user } = exportedData;
    const text = DOCUMENT_TEXT;
    const organizationName = authOrganization?.organization?.name ?? '';
    const period = `${accountName(reportData)} · ${formatDate(reportData.from)} to ${formatDate(
      reportData.to
    )} · ${viewLabel(reportData.view, text)}`;
    const printed = `Printed by ${user?.name ?? ''} on ${formatDate(new Date().toISOString())}`;

    const wb = createWorkbook();

    // ---- Summary -----------------------------------------------------
    const summary = wb.addWorksheet('Summary');
    summary.columns = [{ width: 28 }, ...FLAG_ORDER.map(() => ({ width: 22 }))];
    writeSheetHeader(summary, organizationName, 'Reconciliation Statement', period);
    summary.addRow([printed]);
    summary.addRow([]);

    summary.addRow(['Statements covered']).font = { bold: true };
    if (!reportData.statements?.length) {
      summary.addRow(['No bank statement overlaps this period.']);
    }
    (reportData.statements || []).forEach((statement) => {
      summary.addRow([statementStatusText(statement, text)]);
      summary.addRow([statementBalancesText(statement, text)]).font = {
        size: 9,
        color: { argb: 'FF666666' },
      };
    });
    summary.addRow([]);

    // Opening / closing balances: the bank's figure against the books'.
    const balHeader = summary.addRow(['Balances', 'Bank', 'Books', 'Difference']);
    balHeader.height = 22;
    balHeader.eachCell((cell) => applyCellStyle(cell, CELL_STYLES.tableHeader));
    balanceRows(reportData.balances, text).forEach((row) => {
      const r = summary.addRow([
        row.label,
        row.bank ?? '—',
        row.books ?? '—',
        row.difference ?? '—',
      ]);
      r.eachCell((cell, col) => {
        applyCellStyle(cell, col === 1 ? CELL_STYLES.dataRowText : CELL_STYLES.dataRowNumeric);
        if (col > 1) cell.numFmt = AMOUNT_FORMAT;
      });
    });
    summary.addRow([]);

    const headerRow = summary.addRow(['Whole period', ...FLAG_ORDER.map((f) => FLAG_LABELS[f])]);
    headerRow.height = 22;
    headerRow.eachCell((cell) => applyCellStyle(cell, CELL_STYLES.tableHeader));
    (
      [
        ['Bank statement lines — count', 'lines', 'count'],
        ['Bank statement lines — amount', 'lines', 'amount'],
        ['Book entries — count', 'entries', 'count'],
        ['Book entries — amount', 'entries', 'amount'],
      ] as const
    ).forEach(([label, side, field]) => {
      const row = summary.addRow([
        label,
        ...FLAG_ORDER.map((f) => reportData.totals?.[side]?.[f]?.[field] ?? 0),
      ]);
      row.eachCell((cell, col) => {
        applyCellStyle(cell, col === 1 ? CELL_STYLES.dataRowText : CELL_STYLES.dataRowNumeric);
        if (col > 1 && field === 'amount') cell.numFmt = AMOUNT_FORMAT;
      });
    });

    // ---- Bank statement lines -------------------------------------------
    const lines = wb.addWorksheet('Bank Lines');
    lines.columns = [{ width: 12 }, { width: 50 }, { width: 18 }, { width: 16 }, { width: 60 }];
    writeSheetHeader(lines, organizationName, 'Bank statement lines', period);
    writeTable(
      lines,
      ['Date', 'Description', 'Amount', 'Status', 'Matched to'],
      (reportData.lines || []).map((line) => [
        formatDate(line.line_date),
        line.description,
        line.amount,
        FLAG_LABELS[line.flag] ?? line.flag,
        (line.matches || []).map((match) => describeLineMatch(match, text)).join('\n'),
      ]),
      [3],
      4
    );

    // ---- Book entries -----------------------------------------------------
    const entries = wb.addWorksheet('Book Entries');
    entries.columns = [
      { width: 12 },
      { width: 16 },
      { width: 50 },
      { width: 18 },
      { width: 16 },
      { width: 18 },
      { width: 50 },
    ];
    writeSheetHeader(entries, organizationName, 'Book entries', period);
    writeTable(
      entries,
      ['Date', 'Voucher', 'Description', 'Amount', 'Status', 'Not yet matched', 'Matched lines'],
      (reportData.entries || []).map((entry) => [
        formatDate(entry.journal_date),
        entry.voucher_no,
        [entry.description, entry.counterparty].filter(Boolean).join(' — '),
        entry.amount,
        FLAG_LABELS[entry.flag] ?? entry.flag,
        entry.flag === 'reconciled' ? 0 : entry.remaining_amount,
        (entry.lines || []).map(describeEntryMatch).join('\n'),
      ]),
      [4, 6],
      5
    );

    return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
  } catch (e: any) {
    console.error('Error exporting Excel:', e);
    throw new Error(e?.message || 'Excel export failed during workbook generation');
  }
}
