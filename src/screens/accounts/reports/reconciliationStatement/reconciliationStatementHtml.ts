import type {
  ReconciliationStatementData,
  StatementFlag,
} from '../../../../api/modules/accounts/bankReconciliation/services';
import type { Organization } from '../../../../auth/types';
import { formatDate } from '../../bankReconciliation/reconciliation/format';
import { readableDate } from '../../../dashboard/format';
import {
  documentColors,
  esc,
  infoBlock,
  posReportDocument,
  rowBackground,
  table,
  td,
  th,
} from '../../../pos/reports/shared/posReportHtml';
import {
  accountName,
  balanceRows,
  describeEntryMatch,
  describeLineMatch,
  DOCUMENT_TEXT,
  FLAG_LABELS,
  FLAG_ORDER,
  formatAmount,
  optionalAmount,
  statementBalancesText,
  statementStatusText,
  viewLabel,
} from './reconciliationStatementHelpers';

const FLAG_COLORS: Record<StatementFlag, string> = {
  reconciled: '#1B7A3D',
  unreconciled: '#C62828',
  partial: '#B26A00',
  outstanding: '#1565C0',
  ignored: '#666666',
};

// Multi-line cell text (web joins matches with "\n" inside a react-pdf <Text>).
const lines = (text: string) => esc(text).replace(/\n/g, '<br />');

// A body cell whose text may span lines.
const multiline = (text: string, style: string) => `<td style="${style}">${lines(text)}</td>`;

// Port of live-repo accounts/reports/reconciliationStatement/ReconciliationStatementPDF.tsx
// (A4 landscape) as HTML for the WebView viewer and expo-print. Labels stay in English like
// web's PDF.
export function reconciliationStatementHtml({
  reportData,
  organization,
  printedBy,
}: {
  reportData: ReconciliationStatementData;
  organization: Organization;
  printedBy?: string;
}) {
  const { main } = documentColors(organization);
  const text = DOCUMENT_TEXT;

  const header = (columns: { label: string; right?: boolean }[]) =>
    `<tr>${columns
      .map((column) => th(organization, column.label, { align: column.right ? 'right' : 'left' }))
      .join('')}</tr>`;

  const statements = reportData.statements ?? [];
  const statementsBlock = `<div style="flex:3;padding:2px">
    <div class="min" style="color:${main}">Statements covered</div>
    ${statements.length === 0 ? '<div class="min">No bank statement overlaps this period.</div>' : ''}
    ${statements
      .map(
        (statement) =>
          `<div class="min">${esc(statementStatusText(statement, text))}<br />${esc(
            statementBalancesText(statement, text)
          )}</div>`
      )
      .join('')}
  </div>`;

  const infoRowHtml = `<div class="row" style="margin-bottom:8px">${statementsBlock}${infoBlock(
    organization,
    'Printed by',
    printedBy ?? ''
  )}${infoBlock(organization, 'Printed on', readableDate(undefined, true))}</div>`;

  // ---- Opening / closing balances: bank against books ----
  const balances = table(
    [2, 2, 2, 2],
    header([
      { label: 'Balances' },
      { label: 'Bank', right: true },
      { label: 'Books', right: true },
      { label: 'Difference', right: true },
    ]),
    balanceRows(reportData.balances, text)
      .map((row, index) => {
        const background = rowBackground(organization, index);
        return `<tr>${td(row.label, { background })}${td(optionalAmount(row.bank), {
          background,
          align: 'right',
        })}${td(optionalAmount(row.books), { background, align: 'right' })}${td(
          optionalAmount(row.difference),
          {
            background,
            align: 'right',
            bold: true,
            color:
              row.difference == null || Math.abs(row.difference) <= 0.05 ? '#000000' : '#C62828',
          }
        )}</tr>`;
      })
      .join('')
  );

  // ---- Summary ----
  const summary = table(
    [2, 2, 2],
    header([
      { label: 'Whole period' },
      { label: 'Bank lines', right: true },
      { label: 'Book entries', right: true },
    ]),
    FLAG_ORDER.map((flag, index) => {
      const background = rowBackground(organization, index);
      return `<tr>${td(FLAG_LABELS[flag], {
        background,
        bold: true,
        color: FLAG_COLORS[flag],
      })}${td(
        `${reportData.totals.lines[flag].count} · ${formatAmount(reportData.totals.lines[flag].amount)}`,
        { background, align: 'right' }
      )}${td(
        `${reportData.totals.entries[flag].count} · ${formatAmount(
          reportData.totals.entries[flag].amount
        )}`,
        { background, align: 'right' }
      )}</tr>`;
    }).join('')
  );

  // ---- Bank statement lines ----
  const emptyRow = (colspan: number) =>
    `<tr>${td('Nothing to show for this selection.', { background: '#FFFFFF', colspan })}</tr>`;
  const bankLines = table(
    [1, 4, 1.5, 1.4, 4],
    header([
      { label: 'Date' },
      { label: 'Description' },
      { label: 'Amount', right: true },
      { label: 'Status' },
      { label: 'Matched to' },
    ]),
    reportData.lines.length === 0
      ? emptyRow(5)
      : reportData.lines
          .map((line, index) => {
            const background = rowBackground(organization, index);
            return `<tr>${td(formatDate(line.line_date), { background })}${td(line.description, {
              background,
            })}${td(formatAmount(line.amount), { background, align: 'right' })}${td(
              FLAG_LABELS[line.flag] ?? line.flag,
              { background, bold: true, color: FLAG_COLORS[line.flag] }
            )}${multiline(
              (line.matches || []).map((match) => describeLineMatch(match, text)).join('\n'),
              `background:${background}`
            )}</tr>`;
          })
          .join('')
  );

  // ---- Book entries ----
  const bookEntries = table(
    [1, 1.3, 3.5, 1.5, 1.4, 3],
    header([
      { label: 'Date' },
      { label: 'Voucher' },
      { label: 'Description' },
      { label: 'Amount', right: true },
      { label: 'Status' },
      { label: 'Matched lines' },
    ]),
    reportData.entries.length === 0
      ? emptyRow(6)
      : reportData.entries
          .map((entry, index) => {
            const background = rowBackground(organization, index);
            const status =
              (FLAG_LABELS[entry.flag] ?? entry.flag) +
              (entry.flag === 'partial'
                ? `\n${formatAmount(entry.remaining_amount)} not matched`
                : '');
            return `<tr>${td(formatDate(entry.journal_date), { background })}${td(
              entry.voucher_no ?? '',
              { background }
            )}${td([entry.description, entry.counterparty].filter(Boolean).join(' — '), {
              background,
            })}${td(formatAmount(entry.amount), { background, align: 'right' })}${multiline(
              status,
              `background:${background};font-weight:bold;color:${FLAG_COLORS[entry.flag]}`
            )}${multiline(
              (entry.lines || []).map(describeEntryMatch).join('\n'),
              `background:${background}`
            )}</tr>`;
          })
          .join('')
  );

  const sectionTitle = (title: string) =>
    `<div class="min" style="color:${main};margin-bottom:3px">${esc(title)}</div>`;

  return posReportDocument({
    organization,
    title: 'Reconciliation Statement',
    subtitle: [
      accountName(reportData),
      `${formatDate(reportData.from)} to ${formatDate(reportData.to)} · ${viewLabel(
        reportData.view,
        text
      )}`,
    ],
    landscape: true,
    body: `${infoRowHtml}
  <div style="margin-bottom:14px">${balances}</div>
  <div style="margin-bottom:14px">${summary}</div>
  ${sectionTitle(`Bank statement lines (${reportData.lines.length})`)}
  <div style="margin-bottom:14px">${bankLines}</div>
  ${sectionTitle(`Book entries (${reportData.entries.length})`)}
  ${bookEntries}`,
  });
}
