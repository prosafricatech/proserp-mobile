import type {
  ZReportData,
  ZReportTaxRow,
} from '../../../../api/modules/accounts/financialReports/otherReportsTypes';
import type { Organization } from '../../../../auth/types';
import { esc } from '../../../../components/documents/documentHtml';
import {
  getLetterhead,
  letterheadBody,
  letterheadCss,
  type Letterhead,
} from '../../../../components/documents/letterhead';
import { dictionary } from '../../../../i18n';

const t = dictionary.accounts.reports.zReport;
const x = dictionary.accountsExtra.otherReports.zReport;

// Port of live-repo accounts/reports/zReport/ZReportPDF.jsx. Web draws the TRA Z report with
// @react-pdf/renderer on an A4 page, or on an 80mm x 297mm page for thermal printers; mobile
// writes the same two layouts as HTML. The 80mm one is a narrow page that expo-print prints at
// the thermal size (THERMAL_PAGE), so a phone can share it to a receipt-printer app.

const DOTS = '........................................';

// Web pdfStyles: majorInfo 12px, midInfo 10px, minInfo 8px; dottedLine 6px spaced; blackLine.
const STYLE = `
  body { font-family: Helvetica, Arial, sans-serif; color: #000; margin: 0; }
  .row { display: flex; flex-direction: row; }
  .major { font-size: 12px; padding: 3px; }
  .mid { font-size: 10px; padding: 2px; }
  .min { font-size: 8px; padding: 1px; }
  .bold { font-weight: bold; }
  .center { text-align: center; }
  .right { text-align: right; }
  .left { text-align: left; }
  .dots { text-align: center; letter-spacing: 5px; font-size: 6px; font-weight: bold; overflow: hidden; white-space: nowrap; }
  .line { border-bottom: 1.5px solid #000; margin-bottom: 1px; }
`;

// A flex cell; an empty one is web's spacer View.
const cell = (flex: number, content = '', className = '') =>
  `<div class="${className}" style="flex:${flex}">${content}</div>`;

const row = (cells: string, style = '') => `<div class="row" style="${style}">${cells}</div>`;

const text = (value: unknown, className = 'min') => `<div class="${className}">${esc(value)}</div>`;

// value.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })
const twoDecimals = (value: number) =>
  value.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 });

// Web formatAmt: (parseFloat(value) || 0) with two decimals.
const formatAmt = (value: ZReportTaxRow[keyof ZReportTaxRow]) =>
  twoDecimals(parseFloat(String(value)) || 0);

export function zReportHtml({
  reportData,
  organization,
  thermalPrinter,
}: {
  reportData: ZReportData;
  organization: Organization;
  thermalPrinter: boolean;
}) {
  // Web subtracts 0 to turn the strings smart_efd sends into numbers.
  const totalVatIncl = Number(reportData.totalGross);
  const totalVat = Number(reportData.totaltax);
  const totalNetAbc = Number(reportData.totalNetABC);
  const totalNetDe = Number(reportData.totalNetDE);
  // smart_efd returns one row per tax group, in A-E order, each with its own gross/net/tax.
  const taxRows = reportData.totals || [];
  // Group A is labelled with the organization's VAT rate; the others with the group's fixed
  // TRA code (e.g. "TAX: E - EX").
  const vatPercentage = organization.settings?.vat_percentage ?? 18;
  const TAX_GROUP_CODES: Record<number, string> = { 1: 'SR', 2: 'ZR', 3: 'SR', 4: 'EX' };
  const taxRowLabel = (index: number, letter: string) =>
    index === 0
      ? `${t.tax} A - ${Number(vatPercentage).toFixed(2)}%`
      : `${t.tax} ${letter} - ${TAX_GROUP_CODES[index]}`;

  // WEB-QUIRK: DISCOUNT, both AMOUNT lines and MARKUP are always 0.00, and the receipt and
  // correction counts are printed with two decimals, like web.
  const amountLines = {
    sales: [
      [`${t.discount} `, '0.00'],
      [`${t.amount} `, '0.00'],
      [`${t.markup} `, '0.00'],
      [`${t.amount} `, '0.00'],
      [`${t.money} `, twoDecimals(totalVatIncl)],
    ],
    receipts: [
      [`${t.firstReceipt} `, String(reportData.from ?? '')],
      [`${t.lastReceipt} `, String(reportData.to ?? '')],
      [`${t.receiptsIssued} `, twoDecimals(Number(reportData.ticketsFiscal))],
      [`${t.corrections} `, twoDecimals(Number(reportData.corrections))],
    ],
    payments: [
      [`${t.cash} `, twoDecimals(totalVatIncl)],
      [`${t.total} `, twoDecimals(totalVatIncl)],
    ],
    totals: [
      [`${t.turnover} `, twoDecimals(totalVatIncl)],
      [`${t.netAbc} `, twoDecimals(totalNetAbc)],
      [`${t.tax} `, twoDecimals(totalVat)],
      [`${t.turnoverExSr} `, twoDecimals(totalNetDe)],
    ],
  };
  const taxGroups = ['A', 'B', 'C', 'D', 'E'].map((letter, index) => ({
    label: taxRowLabel(index, letter),
    lines: [
      [`${t.turnover} `, formatAmt(taxRows[index]?.gross)],
      [`${t.netSum} `, formatAmt(taxRows[index]?.net)],
      [`${t.tax} `, formatAmt(taxRows[index]?.tax)],
    ],
  }));

  return thermalPrinter
    ? thermalLayout({ reportData, organization, amountLines, taxGroups })
    : a4Layout({ reportData, organization, amountLines, taxGroups });
}

type Lines = string[][];

type LayoutInput = {
  reportData: ZReportData;
  organization: Organization;
  amountLines: Record<'sales' | 'receipts' | 'payments' | 'totals', Lines>;
  taxGroups: { label: string; lines: Lines }[];
};

// Web PDFA4: the receipt-like block centred on the page by empty spacer columns.
function a4Layout({ reportData, organization, amountLines, taxGroups }: LayoutInput) {
  const header = (label: string, value: unknown) =>
    row(cell(0.4) + cell(1.5, text(label, 'min bold right')) + cell(2, text(value, 'min left')));
  const amount = ([label, value]: string[]) =>
    row(
      cell(1) +
        cell(1, text(label, 'min bold')) +
        cell(0.5) +
        cell(1, text(value, 'min'), 'right') +
        cell(1)
    );
  const dots = () => row(cell(0.59) + cell(1, `<div class="dots">${DOTS}</div>`) + cell(1));
  const heading = (label: string, style = '') =>
    row(cell(1, text(label, 'min bold'), 'center'), style);
  const label = (value: string, style = '') =>
    row(cell(0.55) + cell(1, text(value)) + cell(1), style);

  const body = [
    row(cell(1, text(reportData.name, 'major bold'), 'center')),
    header(t.mobile, organization.phone),
    header(x.tin, reportData.tin),
    header(x.vrn, reportData.vrn),
    header(t.serialNumber, organization.tra_serial_number),
    row(
      cell(0.2) +
        cell(0.1, text(x.uin, 'min bold right')) +
        cell(0.7, text(reportData.uin, 'min left'))
    ),
    row(
      cell(0.2) +
        cell(0.2, text(t.taxOffice, 'min bold right')) +
        cell(0.6, text(reportData.taxOffice, 'min left'), 'min')
    ),
    row(cell(0.4) + cell(1, '', 'line') + cell(0.4)),
    row(
      cell(1) +
        cell(1, text(t.date, 'min bold') + text(reportData.date)) +
        cell(0.5) +
        cell(1, text(t.time, 'min bold') + text(reportData.time), 'right') +
        cell(1)
    ),
    dots(),
    heading(t.title.toUpperCase(), 'margin-top:3px'),
    dots(),
    ...amountLines.sales.map(amount),
    dots(),
    ...amountLines.receipts.map(amount),
    dots(),
    heading(t.paymentReport, 'margin-top:3px'),
    dots(),
    ...amountLines.payments.map(amount),
    dots(),
    heading(t.taxReport),
    dots(),
    ...taxGroups.flatMap((group, index) => [
      label(group.label, index > 0 ? 'margin-top:5px' : ''),
      ...group.lines.map(amount),
    ]),
    dots(),
    label(t.totals, 'margin-top:5px'),
    ...amountLines.totals.map(amount),
  ].join('\n');

  // Web <PdfPage size="A4">: the organization's letterhead; the 80mm page keeps <Page>.
  const letterhead = getLetterhead(organization);
  return documentPage({
    title: t.title,
    pageCss: `@page { size: A4; margin: 30px; } body { padding: 12px; }${letterheadCss(letterhead, '30px')}`,
    body,
    letterhead,
  });
}

// Web PDF80mm: the same report on a receipt-width page.
function thermalLayout({ reportData, organization, amountLines, taxGroups }: LayoutInput) {
  const header = (label: string, value: unknown, labelFlex = 0.4) =>
    row(
      cell(labelFlex, text(label, 'min bold right')) + cell(1 - labelFlex, text(value, 'min left'))
    );
  const amount = ([label, value]: string[]) =>
    row(cell(1, text(label, 'min bold')) + cell(0.5) + cell(1, text(value), 'right'));
  const dots = () => row(cell(1, `<div class="dots">${DOTS}</div>`));
  const heading = (label: string, style = '') =>
    row(cell(1, text(label, 'min bold'), 'center'), style);
  const label = (value: string, style = '') => row(cell(1, text(value)), style);

  const body = [
    row(cell(1, text(reportData.name, 'mid bold'), 'center')),
    header(t.mobile, organization.phone),
    header(x.tin, reportData.tin),
    header(x.vrn, reportData.vrn),
    header(t.serialNumber, organization.tra_serial_number),
    header(x.uin, reportData.uin, 0.1),
    header(t.taxOffice, reportData.taxOffice, 0.3),
    row(cell(1, '', 'line')),
    row(
      cell(1, text(t.date, 'min bold') + text(reportData.date)) +
        cell(0.5) +
        cell(1, text(t.time, 'min bold') + text(reportData.time), 'right')
    ),
    dots(),
    heading(t.title.toUpperCase(), 'margin-top:3px'),
    dots(),
    ...amountLines.sales.map(amount),
    dots(),
    ...amountLines.receipts.map(amount),
    dots(),
    heading(t.paymentReport, 'margin-top:3px'),
    dots(),
    ...amountLines.payments.map(amount),
    dots(),
    heading(t.taxReport),
    dots(),
    ...taxGroups.flatMap((group, index) => [
      label(group.label, index > 0 ? 'margin-top:5px' : ''),
      ...group.lines.map(amount),
    ]),
    dots(),
    label(t.totals, 'margin-top:5px'),
    ...amountLines.totals.map(amount),
  ].join('\n');

  return documentPage({
    title: t.title,
    pageCss:
      '@page { size: 80mm 297mm; margin: 0; } .page { max-width: 80mm; margin: 0 auto; padding: 10px; box-sizing: border-box; }',
    body: `<div class="page">${body}</div>`,
  });
}

function documentPage({
  title,
  pageCss,
  body,
  letterhead,
}: {
  title: string;
  pageCss: string;
  body: string;
  letterhead?: Letterhead;
}) {
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<style>${STYLE}${pageCss}</style></head>
<body>${letterhead ? letterheadBody(letterhead, body) : body}</body></html>`;
}
