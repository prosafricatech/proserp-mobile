import type {
  ReconciliationStatementData,
  ReconciliationStatementStatement,
  StatementEntryMatch,
  StatementFlag,
  StatementLineMatch,
  StatementView,
} from '../../../../api/modules/accounts/bankReconciliation/services';
import { dictionary, format } from '../../../../i18n';
import { formatAmount, formatDate } from '../../bankReconciliation/reconciliation/format';

// Port of live-repo accounts/reports/reconciliationStatement/reconciliation-statement-helpers.ts.
// The on-screen report reads its wording from the dictionary; the PDF and Excel pass
// DOCUMENT_TEXT, web's English, like every other ported document.

export { formatAmount };

export type StatementText = typeof dictionary.accountsExtra.bankReconciliation.statementReport.text;

// Web's own (English) wording, for the PDF and the Excel file.
export const DOCUMENT_TEXT: StatementText = {
  views: {
    both: 'Reconciled and unreconciled',
    reconciled: 'Reconciled only',
    unreconciled: 'Unreconciled only',
  },
  noVoucher: '[no voucher]',
  daysEarlier: '{days}d earlier',
  daysLater: '{days}d later',
  matchedBy: '{name}, {date}',
  completedBy: ' by {name} on {date}',
  balances: 'Bank {bankOpening} → {bankClosing} · Books {bookOpening} → {bookClosing}',
  opening: 'Opening',
  movement: 'Movement',
  closing: 'Closing',
};

// Plain-text flag names for the PDF and Excel: the on-screen symbols (✔ ✖ ◐ ◷ ○) aren't in the
// PDF's built-in font and render as boxes.
export const FLAG_LABELS: Record<StatementFlag, string> = {
  reconciled: 'Reconciled',
  unreconciled: 'Unreconciled',
  partial: 'Partly matched',
  outstanding: 'Outstanding',
  ignored: 'Ignored',
};

export const FLAG_ORDER: StatementFlag[] = [
  'reconciled',
  'unreconciled',
  'partial',
  'outstanding',
  'ignored',
];

export const viewLabel = (view: StatementView, text: StatementText) => text.views[view] ?? '';

// "RCPT/00195 · Doyy Beauty · 600,000.00 · 0d · Yohana Edward, 29/10/2026"
export const describeLineMatch = (match: StatementLineMatch, text: StatementText): string =>
  [
    match.voucher_no || text.noVoucher,
    match.counterparty || match.description,
    formatAmount(match.matched_amount),
    match.days_gap
      ? format(match.days_gap > 0 ? text.daysEarlier : text.daysLater, {
          days: Math.abs(match.days_gap),
        })
      : null,
    match.matched_by
      ? format(text.matchedBy, { name: match.matched_by, date: formatDate(match.matched_at) })
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

// "29/10/2026 · 600,000.00 · Yohana Edward"
export const describeEntryMatch = (line: StatementEntryMatch): string =>
  [formatDate(line.line_date), formatAmount(line.matched_amount), line.matched_by]
    .filter(Boolean)
    .join(' · ');

export const statementStatusText = (
  statement: ReconciliationStatementStatement,
  text: StatementText
): string =>
  `${formatDate(statement.statement_date_from)} – ${formatDate(statement.statement_date_to)} · ${
    statement.status
  }` +
  (statement.status === 'completed' && statement.completed_by
    ? format(text.completedBy, {
        name: statement.completed_by,
        date: formatDate(statement.completed_at),
      })
    : '');

// "Bank 368,336,801.40 → 640,896,442.50 · Books 1,325,954,575.67 → 1,471,899,271.90"
export const statementBalancesText = (
  statement: ReconciliationStatementStatement,
  text: StatementText
): string =>
  format(text.balances, {
    bankOpening: formatAmount(statement.opening_balance),
    bankClosing: formatAmount(statement.closing_balance),
    bookOpening: formatAmount(statement.book_opening),
    bookClosing: formatAmount(statement.book_closing),
  });

export type BalanceRow = {
  label: string;
  bank?: number | null;
  books?: number | null;
  difference?: number | null;
};

// The period's opening / movement / closing, bank against books. Null when the bank side can't
// be known (e.g. no statement line up to the end date).
export const balanceRows = (
  balances: ReconciliationStatementData['balances'],
  text: StatementText
): BalanceRow[] => {
  const move = (side: 'bank' | 'books') => {
    const closing = balances.closing?.[side];
    const opening = balances.opening?.[side];
    return closing == null || opening == null ? null : closing - opening;
  };
  const bankMovement = move('bank');
  const booksMovement = move('books');
  return [
    {
      label: text.opening,
      bank: balances.opening?.bank,
      books: balances.opening?.books,
      difference: balances.opening?.difference,
    },
    {
      label: text.movement,
      bank: bankMovement,
      books: booksMovement,
      // WEB-QUIRK: web subtracts a missing books movement as 0 (number − null).
      difference: bankMovement == null ? null : bankMovement - (booksMovement ?? 0),
    },
    {
      label: text.closing,
      bank: balances.closing?.bank,
      books: balances.closing?.books,
      difference: balances.closing?.difference,
    },
  ];
};

export const optionalAmount = (value: number | null | undefined): string =>
  value == null ? '—' : formatAmount(value);

// "Bank Name — Bank" (web joins the account name and its bank).
export const accountName = (reportData: ReconciliationStatementData) =>
  [reportData.bank_account?.name, reportData.bank_account?.bank].filter(Boolean).join(' — ');

export const reportFileName = (reportData: ReconciliationStatementData): string =>
  `Reconciliation Statement ${reportData?.bank_account?.name ?? ''} ${reportData?.from} to ${
    reportData?.to
  }`.trim();
