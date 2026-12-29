import type { LedgerStatementData } from '../../../../../api/modules/accounts/ledgers/services';
import type { Organization } from '../../../../../auth/types';
import { dictionary } from '../../../../../i18n';
import {
  amountOrDash,
  buildStatement,
  formatBalance,
} from '../../../../accounts/ledgers/list/ledgerStatement/ledgerStatementRows';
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

const x = dictionary.accountsExtra.otherReports.liability;

// Web toLocaleString('en-US', { 2 decimals }) without the "-0.00" fix (the totals).
const twoDecimals = (value: number) =>
  value.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 });

// Port of live-repo projectManagement/projects/profile/dashboard/ProjectLiabilityDocumentPDF.jsx:
// an A4 ledger statement of one debtor/creditor ledger. The first transaction is the opening
// balance: it seeds the running balance but stays out of the totals.
export function projectLiabilityDocumentHtml({
  transactionsData,
  organization,
  printedBy,
  ledgerName,
  increasesWith,
}: {
  transactionsData: LedgerStatementData;
  organization: Organization;
  printedBy?: string;
  ledgerName?: string;
  increasesWith?: 'DR' | 'CR';
}) {
  const { rows, totalCredits, totalDebits } = buildStatement(transactionsData, increasesWith);
  const { from, to, cost_centers: costCenters } = transactionsData.filters;

  // ---- Totals, then who printed it and when; cost centers on their own line ----
  const info = `<div style="margin-top:10px">${infoRow(
    [
      infoBlock(organization, x.totalCredits, twoDecimals(totalCredits)),
      infoBlock(organization, x.totalDebits, twoDecimals(totalDebits)),
      infoBlock(organization, x.printedBy, printedBy ?? ''),
      infoBlock(organization, x.printedOn, readableDate(undefined, true)),
    ],
    0
  )}</div>`;
  const costCenterRow = infoRow(
    Array.isArray(costCenters) && costCenters.length > 0
      ? [
          infoBlock(
            organization,
            x.costCenters,
            costCenters.map((costCenter) => costCenter.name).join(', '),
            2
          ),
        ]
      : [],
    2
  );

  // ---- Table (web flex widths: Date 1.5, Reference 1, Description 2, Debit 1, Credit 1,
  // Balance 1.5) ----
  const head = `<tr>${[x.date, x.reference, x.description, x.debit, x.credit, x.balance]
    .map((label) => th(organization, label))
    .join('')}</tr>`;

  const body = rows
    .map((row, index) => {
      const background = rowBackground(organization, index);
      const right = { background, align: 'right' as const };
      return `<tr>${[
        td(readableDate(row.transactionDate), { background }),
        td(row.reference, { background }),
        td(row.description, { background }),
        td(amountOrDash(row.debit), right),
        td(amountOrDash(row.credit), right),
        td(formatBalance(row.balance), right),
      ].join('')}</tr>`;
    })
    .join('');

  // Web hardcodes TOTAL; its label cell spans Date, Reference and Description.
  const totals = `<tr>${[
    th(organization, x.total, { colspan: 3, align: 'center' }),
    th(organization, twoDecimals(totalDebits), { align: 'right' }),
    th(organization, twoDecimals(totalCredits), { align: 'right' }),
    th(organization, ''),
  ].join('')}</tr>`;

  return posReportDocument({
    organization,
    title: x.ledgerStatement,
    subtitle: [ledgerName ?? '', `${readableDate(from, true)} - ${readableDate(to, true)}`],
    body: info + costCenterRow + table([1.5, 1, 2, 1, 1, 1.5], head, body + totals),
  });
}
