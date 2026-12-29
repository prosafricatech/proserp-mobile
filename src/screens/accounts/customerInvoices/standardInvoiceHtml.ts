import type { Organization } from '../../../auth/types';
import { readableDate } from '../../dashboard/format';
import {
  esc,
  pdfColors,
  pdfInfo,
  pdfLogo,
  pdfPage,
  pdfStakeholders,
  pdfTotalRow,
  twoDecimals,
} from '../../pos/counter/salesListItem/invoice/documentParts';

// web StandardInvoicePDF money: (value ?? 0).toLocaleString('en-US', { 2 decimals }).
export const invoiceMoney = (value?: number | null) => twoDecimals(value ?? 0);

export type StandardInvoiceDetail = { label: string; value: string };

// One line of text, or several stacked lines (web returns <Text> nodes in a column).
export type StandardInvoiceCell = string | string[];

export type StandardInvoiceColumn<R> = {
  label: string;
  flex: number;
  align?: 'right';
  get: (row: R, index: number) => StandardInvoiceCell;
};

export type StandardInvoiceTotal = { label: string; value: string };

export type StandardInvoiceReceipt = {
  id: number | string;
  voucherNo?: string;
  transaction_date?: string;
  reference?: string | null;
  narration?: string | null;
  amount: number;
  cancelled_at?: string | null;
};

type Party = {
  name?: string | null;
  tin?: string | null;
  vrn?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
};

type Props<R> = {
  organization: Organization;
  // The document title (web meta.title, defaulting to the number).
  title?: string;
  heading?: string;
  number: string;
  stakeholder?: Party | null;
  details?: StandardInvoiceDetail[];
  columns: StandardInvoiceColumn<R>[];
  rows: R[];
  totals?: StandardInvoiceTotal[];
  receipts?: StandardInvoiceReceipt[];
  narration?: string | null;
  terms?: string | null;
  preparedBy?: string | null;
  orientation?: 'portrait' | 'landscape';
};

// Port of live-repo components/pdf/StandardInvoicePDF.jsx, the shared invoice layout modelled on
// the Proforma / Sales Invoice PDFs: logo and heading, the BILL FROM / BILL TO block, a details
// row, an S/N items table, right-aligned total rows, then receipts, narration / terms and the
// Prepared By / Received By block. Callers describe their document rather than lay it out. Its
// own labels stay in English like web.
export function standardInvoiceHtml<R>({
  organization,
  title,
  heading = 'INVOICE',
  number,
  stakeholder,
  details = [],
  columns,
  rows,
  totals = [],
  receipts = [],
  narration,
  terms,
  preparedBy,
  orientation = 'portrait',
}: Props<R>) {
  const { main, light, contrast } = pdfColors(organization);

  // Web flex widths as table column percentages.
  const percent = (flex: number, total: number) => `${(flex / total) * 100}%`;
  const headerCell = (label: string, width: string, align?: 'right') =>
    `<th style="background:${main};color:${contrast};width:${width};${align === 'right' ? 'text-align:right' : ''}">${esc(label)}</th>`;
  const bodyCell = (content: StandardInvoiceCell, index: number, align?: 'right') => {
    const background = index % 2 === 0 ? '#FFFFFF' : light;
    const text = Array.isArray(content)
      ? content.map((line) => `<div>${esc(line)}</div>`).join('')
      : esc(content);
    return `<td class="${align === 'right' ? 'num' : ''}" style="background:${background}">${text}</td>`;
  };

  const header = `<div class="row" style="margin-bottom:10px">
    <div style="flex:1;max-width:${organization.logo_path ? 130 : 250}px">${pdfLogo(organization)}</div>
    <div style="flex:1;text-align:right">
      <div class="major" style="color:${main}">${esc(heading)}</div>
      <div class="mid">${esc(number)}</div>
    </div>
  </div>`;

  const detailsRow = details.length
    ? `<div class="row" style="margin-bottom:8px">
        ${details.map((detail) => pdfInfo(detail.label, detail.value, main)).join('')}
      </div>`
    : '';

  const itemsFlex = 0.3 + columns.reduce((sum, column) => sum + column.flex, 0);
  const itemsTable = `<div style="min-height:130px"><table>
    <tr>
      ${headerCell('S/N', percent(0.3, itemsFlex))}
      ${columns
        .map((column) => headerCell(column.label, percent(column.flex, itemsFlex), column.align))
        .join('')}
    </tr>
    ${rows
      .map(
        (row, index) => `<tr>
          ${bodyCell(String(index + 1), index)}
          ${columns.map((column) => bodyCell(column.get(row, index), index, column.align)).join('')}
        </tr>`
      )
      .join('')}
  </table></div>`;

  const totalRows = totals
    .map((total, index) =>
      pdfTotalRow({
        label: total.label,
        value: total.value,
        spacer: 4.3,
        color: main,
        contrast,
        style: index === 0 ? 'margin-top:4px' : 'margin-top:1px',
      })
    )
    .join('');

  const receiptsTable = receipts.length
    ? `<div style="min-height:40px;margin-top:14px"><table>
        <tr>
          ${headerCell('Receipt / Voucher No.', percent(3, 9))}
          ${headerCell('Date', percent(2, 9))}
          ${headerCell('Reference', percent(2, 9))}
          ${headerCell('Amount', percent(2, 9), 'right')}
        </tr>
        ${receipts
          .map(
            (receipt, index) => `<tr>
              ${bodyCell(`${receipt.voucherNo ?? ''}${receipt.cancelled_at ? ' (Cancelled)' : ''}`, index)}
              ${bodyCell(readableDate(receipt.transaction_date, false), index)}
              ${bodyCell(receipt.reference || receipt.narration || '', index)}
              ${bodyCell(invoiceMoney(receipt.amount), index, 'right')}
            </tr>`
          )
          .join('')}
      </table></div>`
    : '';

  const notes =
    narration || terms
      ? `<div class="row" style="margin-top:10px">
          ${narration ? pdfInfo('Narration', narration, main, 'white-space:pre-line') : ''}
          ${terms ? pdfInfo('Terms And Instructions', terms, main, 'white-space:pre-line') : ''}
        </div>`
      : '';

  const signatures = `<div class="row" style="margin-top:15px">
    <div class="info">
      <div class="min" style="color:${main}">Prepared By</div>
      <div class="min" style="padding-top:5px">${esc(preparedBy ?? '')}</div>
    </div>
    <div class="info">
      <div class="min" style="color:${main}">Received By</div>
      <div style="border-bottom:0.5px solid #000;margin-top:14px;margin-right:40px"></div>
    </div>
  </div>`;

  return pdfPage(
    title ?? number,
    `${orientation === 'landscape' ? '<style>@page { size: A4 landscape; }</style>' : ''}
    ${header}
    ${stakeholder ? pdfStakeholders(organization, stakeholder) : ''}
    ${detailsRow}
    ${itemsTable}
    ${totalRows}
    ${receiptsTable}
    ${notes}
    ${signatures}`,
    // Web <PdfPage size='A4' orientation>: the organization's letterhead.
    organization,
    orientation
  );
}
