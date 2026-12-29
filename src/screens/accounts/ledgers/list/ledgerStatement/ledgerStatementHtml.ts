import type { LedgerStatementData } from '../../../../../api/modules/accounts/ledgers/services';
import type { Organization } from '../../../../../auth/types';
import { readableDate } from '../../../../dashboard/format';
import {
  infoBlock,
  infoRow,
  posReportDocument,
  rowBackground,
  table,
  td,
  th,
} from '../../../../pos/reports/shared/posReportHtml';
import { amountOrDash, buildStatement, formatBalance } from './ledgerStatementRows';

// Web toLocaleString('en-US', { 2 decimals }) without the "-0.00" fix (the totals).
const twoDecimals = (value: number) =>
  value.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 });

// Port of the ReportDocument in live-repo accounts/ledgers/list/ledgerStatement/
// LedgerStatementDialogContent.tsx: A4, landscape when the ledger has its own currency. Labels
// stay in English like web's PDF.
export function ledgerStatementHtml({
  transactionsData,
  organization,
  printedBy,
  ledgerName,
  increasesWith,
}: {
  transactionsData: LedgerStatementData;
  organization: Organization;
  printedBy?: string;
  // Web `${ledger?.name || ledgerName}`.
  ledgerName?: string;
  increasesWith?: 'DR' | 'CR';
}) {
  const {
    rows,
    hasForeignCurrency,
    currencyCode,
    currencySymbol,
    totalCredits,
    totalDebits,
    totalForeignCredits,
    totalForeignDebits,
  } = buildStatement(transactionsData, increasesWith);
  const { from, to, cost_centers: costCenters } = transactionsData.filters;

  // ---- Info row: totals, then who printed it and when ----
  const info = infoRow(
    [
      infoBlock(organization, 'Total Credits', twoDecimals(totalCredits)),
      infoBlock(organization, 'Total Debits', twoDecimals(totalDebits)),
      ...(hasForeignCurrency
        ? [
            infoBlock(
              organization,
              `Total Credits (${currencyCode})`,
              `${currencySymbol} ${twoDecimals(totalForeignCredits)}`
            ),
            infoBlock(
              organization,
              `Total Debits (${currencyCode})`,
              `${currencySymbol} ${twoDecimals(totalForeignDebits)}`
            ),
          ]
        : []),
      infoBlock(organization, 'Printed By', printedBy ?? ''),
      infoBlock(organization, 'Printed On', readableDate(undefined, true)),
    ],
    6
  );
  const costCenterRow =
    Array.isArray(costCenters) && costCenters.length > 0
      ? infoRow(
          [infoBlock(organization, 'Cost Centers', costCenters.map((cc) => cc.name).join(', '), 2)],
          6
        )
      : '';

  // ---- Table (web flex widths: Date 1, Reference 1, Description 2, the rest 1.5) ----
  const flexes = [
    1,
    1,
    2,
    1.5,
    1.5,
    1.5,
    ...(hasForeignCurrency ? [1.5, 1.5] : []),
    1.5,
    ...(hasForeignCurrency ? [1.5] : []),
  ];

  const head = `<tr>${[
    'Date',
    'Reference',
    'Description',
    'Corresponding Ledger',
    'Debit',
    'Credit',
    ...(hasForeignCurrency ? [`Debit (${currencyCode})`, `Credit (${currencyCode})`] : []),
    'Balance',
    ...(hasForeignCurrency ? [`Balance (${currencyCode})`] : []),
  ]
    .map((label) => th(organization, label))
    .join('')}</tr>`;

  const body = rows
    .map((row, index) => {
      const background = rowBackground(organization, index);
      const right = { background, align: 'right' as const };
      // The PDF marks cancelled, reversal and recurring rows in the description text.
      const tag = row.isCancelled ? ' (Cancelled)' : row.isReversal ? ' (Reversal)' : '';
      const description = row.isOpeningBalance
        ? row.description
        : `${row.description}${tag}${row.isScheduled ? ' (Recurring)' : ''}`;
      // WEB-QUIRK: the PDF's opening row shows the foreign balance as debit minus credit, even for
      // a credit ledger, while the running foreign balance below it follows increasesWith.
      const foreignBalance = row.isOpeningBalance
        ? hasForeignCurrency
          ? (row.debit_foreign || 0) - (row.credit_foreign || 0)
          : null
        : row.balance_foreign;
      return `<tr>${[
        td(readableDate(row.transactionDate), { background }),
        td(row.reference, { background }),
        td(description, { background }),
        td(row.correspondingLedger, { background }),
        td(amountOrDash(row.debit), right),
        td(amountOrDash(row.credit), right),
        ...(hasForeignCurrency
          ? [
              td(amountOrDash(row.debit_foreign), right),
              td(amountOrDash(row.credit_foreign), right),
            ]
          : []),
        td(formatBalance(row.balance), right),
        ...(hasForeignCurrency
          ? [td(foreignBalance === null ? '-' : formatBalance(foreignBalance), right)]
          : []),
      ].join('')}</tr>`;
    })
    .join('');

  const totalCell = (value: string) => th(organization, value, { align: 'right' });
  const totals = `<tr>${[
    th(organization, 'TOTAL', { colspan: 4, align: 'center' }),
    totalCell(twoDecimals(totalDebits)),
    totalCell(twoDecimals(totalCredits)),
    ...(hasForeignCurrency
      ? [totalCell(twoDecimals(totalForeignDebits)), totalCell(twoDecimals(totalForeignCredits))]
      : []),
    th(organization, ''),
    ...(hasForeignCurrency ? [th(organization, '')] : []),
  ].join('')}</tr>`;

  return posReportDocument({
    organization,
    title: 'Ledger Statement',
    subtitle: [
      ledgerName ?? '',
      ...(hasForeignCurrency ? [currencyCode] : []),
      `${readableDate(from, true)} - ${readableDate(to, true)}`,
    ],
    landscape: hasForeignCurrency,
    withFooter: true,
    body: info + costCenterRow + table(flexes, head, body + totals),
  });
}
