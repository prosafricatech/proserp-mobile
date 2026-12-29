import type { Certificate } from '../../../../../../../../api/modules/projectManagement/types';
import type { Organization } from '../../../../../../../../auth/types';
import { documentColors, esc } from '../../../../../../../../components/documents/documentHtml';
import {
  getLetterhead,
  letterheadBody,
  letterheadCss,
} from '../../../../../../../../components/documents/letterhead';
import { dictionary, format } from '../../../../../../../../i18n';
import { readableDate } from '../../../../../../../dashboard/format';

// Port of live-repo projectManagement/projects/profile/subcontracts/tabs/certificatesTab/preview/
// CertificatePDF.tsx. Web draws it with @react-pdf/renderer (pdf-styles.ts, PdfLogo, PageFooter);
// mobile writes the same A4 layout as HTML for the document viewer (expo-print turns it into the
// PDF that is shared). The summary and certified items below are shared with CertificateOnScreen,
// as web computes them in both files.

const t = dictionary.projectManagement.documents.certificate;

// ---- Shared with CertificateOnScreen ----

// Web formats with toLocaleString(undefined, …); mobile pins en-US like the rest of the app.
export const formatNumber = (value: number, options?: Intl.NumberFormatOptions) =>
  value.toLocaleString('en-US', options);
export const MIN_2: Intl.NumberFormatOptions = { minimumFractionDigits: 2 };
export const FIXED_2: Intl.NumberFormatOptions = {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
};

export type CertificateSummaryItem = {
  key: string;
  particular: string;
  // The adjustment's complement ledger.
  ledgerName?: string;
  type?: string | null;
  amount: number;
};

// Web summaryItems: the gross amount certified, each adjustment (a deduction counts negative)
// and the VAT on the gross amount; the grand total adds them up. Amounts are read as numbers:
// CertificatePDF adds an addition's amount as sent, so a decimal sent as a string would be
// joined as text into its grand total.
export function certificateSummary(certificate: Certificate) {
  const grossAmount = Number(certificate.amount) || 0;
  const vatPercentage = certificate.vat_percentage || 0;
  const vatAmount = grossAmount * (vatPercentage / 100);

  const items: CertificateSummaryItem[] = [
    { key: 'gross', particular: t.grossAmountCertified, amount: grossAmount, type: null },
    ...(certificate.adjustments ?? []).map((adjustment, index) => ({
      key: `adjustment-${adjustment.id ?? index}`,
      particular: adjustment.description ?? '',
      ledgerName: adjustment.complement_ledger?.name,
      type: adjustment.type,
      amount:
        adjustment.type === 'deduction'
          ? -Number(adjustment.amount || 0)
          : Number(adjustment.amount || 0),
    })),
    // Web hardcodes "VAT (x%)" in English here.
    ...(vatPercentage > 0
      ? [
          {
            key: 'vat',
            particular: format(t.vatPercent, { percent: vatPercentage }),
            amount: vatAmount,
            type: null,
          },
        ]
      : []),
  ];

  const grandTotal = items.reduce((sum, item) => sum + item.amount, 0);
  return { items, grandTotal };
}

export type CertifiedItemRow = {
  key: string;
  description: string;
  unit: string;
  contractQty: number;
  unitRate: number;
  contractAmount: number;
  previousQty: number;
  presentQty: number;
  cumulativeQty: number;
  previousAmount: number;
  presentAmount: number;
  cumulativeAmount: number;
};

// Web certifiedItems (the contract quantity comes from the subcontract task) and their totals.
export function certifiedItems(certificate: Certificate, { taskRateFallback = false } = {}) {
  const rows: CertifiedItemRow[] = (certificate.items ?? []).map((item, index) => {
    const previousQty = Number(item.previous_certified_quantity) || 0;
    const presentQty = Number(item.certified_quantity) || 0;
    const cumulativeQty = previousQty + presentQty;
    // WEB-QUIRK: only CertificatePDF falls back to the task's rate when the line has none.
    const rate = Number(item.rate) || (taskRateFallback ? Number(item.task?.rate) : 0) || 0;
    const contractQty = Number(item.task?.quantity) || 0;

    return {
      key: `${item.id ?? item.task?.id ?? ''}-${index}`,
      description: item.task?.name || '',
      unit: item.measurement_unit?.symbol || '',
      contractQty,
      unitRate: rate,
      contractAmount: contractQty * rate,
      previousQty,
      presentQty,
      cumulativeQty,
      previousAmount: previousQty * rate,
      presentAmount: presentQty * rate,
      cumulativeAmount: cumulativeQty * rate,
    };
  });

  const totals = rows.reduce(
    (sum, row) => ({
      contractAmount: sum.contractAmount + row.contractAmount,
      previousAmount: sum.previousAmount + row.previousAmount,
      presentAmount: sum.presentAmount + row.presentAmount,
      cumulativeAmount: sum.cumulativeAmount + row.cumulativeAmount,
    }),
    { contractAmount: 0, previousAmount: 0, presentAmount: 0, cumulativeAmount: 0 }
  );

  return { rows, totals };
}

// ---- The PDF ----

// Web's flex widths of the certified items' sub-header row: S/N, Description, Unit, then
// Qty / Unit Rate / Amount (Price Schedule), Previous / Present / Cumulative quantities and amounts.
const ITEM_WIDTHS = [0.5, 2, 0.7, 1, 1, 1, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2];

export function certificateHtml({
  certificate,
  organization,
  openDetails,
}: {
  certificate: Certificate;
  organization: Organization;
  // Web's "With Certified Items": adds the certified items page and turns the PDF landscape.
  openDetails: boolean;
}) {
  const { main, light, contrast } = documentColors(organization);
  const currencyCode = certificate.currency?.code || 'TZS';
  const summary = certificateSummary(certificate);
  const { rows, totals } = certifiedItems(certificate, { taskRateFallback: true });

  // pdfStyles.tableHeader on the organization colour, and pdfStyles.tableCell on the row stripe.
  const th = (content: string, style = '', colspan = 1) =>
    `<th${colspan > 1 ? ` colspan="${colspan}"` : ''} style="background:${main};color:${contrast};${style}">${content}</th>`;
  const td = (content: string, background: string, style = '') =>
    `<td style="background:${background};${style}">${content}</td>`;
  const stripe = (index: number) => (index % 2 === 0 ? '#FFF' : light);
  const amountHeader = esc(format(t.amountCurrency, { currency: currencyCode }));

  // Web <PdfPage size='A4' orientation>: the organization's letterhead; PdfLogo and PageFooter
  // give way to its images.
  const letterhead = getLetterhead(organization, 'A4', openDetails ? 'landscape' : 'portrait');
  const logo = letterhead.header
    ? ''
    : organization.logo_path
      ? `<img class="logo" src="${esc(organization.logo_path)}" />`
      : `<div class="major">${esc(organization.name)}</div>`;

  // ================= HEADER =================
  const header = `<div class="row head">
    <div style="max-width:${organization.logo_path ? 130 : 250}px">${logo}</div>
    <div style="text-align:right">
      <div class="major" style="color:${main}">${esc(t.certificate)}</div>
      <div class="min">${esc(certificate.certificateNo)}</div>
      ${
        certificate.supplier_invoice?.invoiceNo
          ? `<div class="min">${esc(format(t.bill, { billNo: certificate.supplier_invoice.invoiceNo }))}</div>`
          : ''
      }
    </div>
  </div>`;

  // ================= INFO =================
  const infoBlock = (label: string, value: string) =>
    `<div style="flex:1"><div class="min" style="color:${main}">${esc(label)}</div><div class="min">${esc(value)}</div></div>`;
  const info = `<div class="row info">
    ${infoBlock(t.certificateDate, readableDate(certificate.certificate_date ?? undefined, false))}
    ${infoBlock(t.subcontractor, certificate.subcontractor?.name ?? '')}
    ${certificate.remarks ? infoBlock(t.remarks, certificate.remarks) : ''}
  </div>`;

  // ================= SUMMARY =================
  const summaryRows = summary.items
    .map((item, index) => {
      const background = stripe(index);
      const particular = `<div>${esc(item.particular)}</div>${
        item.ledgerName ? `<div class="ledger">(${esc(item.ledgerName)})</div>` : ''
      }`;
      return `<tr>
        ${td(`${index + 1}.`, background)}
        ${td(particular, background)}
        ${td(
          esc(formatNumber(item.amount, MIN_2)),
          background,
          `text-align:right;font-size:7.5px;color:${item.type === 'deduction' ? '#B00020' : '#000'}`
        )}
      </tr>`;
    })
    .join('');

  const summaryTable = `<div class="summary">
    <div class="section-title" style="color:${main}">${esc(t.summary)}</div>
    <table class="summary-table">
      <tr>
        ${th(esc(t.sn), 'width:10%')}
        ${th(esc(t.particulars), 'width:70%')}
        ${th(amountHeader, 'width:20%;text-align:right')}
      </tr>
      ${summaryRows}
    </table>
    <table class="summary-table" style="margin-top:6px">
      <tr>
        ${th(esc(format(t.grandTotalCurrency, { currency: currencyCode })), 'width:80%;text-align:center')}
        ${th(esc(formatNumber(summary.grandTotal, MIN_2)), 'width:20%;text-align:right')}
      </tr>
    </table>
  </div>`;

  // ==================== CERTIFIED ITEMS ====================
  const totalWidth = ITEM_WIDTHS.reduce((sum, width) => sum + width, 0);
  const columns = ITEM_WIDTHS.map(
    (width) => `<col style="width:${((width / totalWidth) * 100).toFixed(2)}%" />`
  ).join('');

  // Web prints the quantities as they are and the row amounts without fixed decimals.
  const itemRows = rows
    .map((row, index) => {
      const background = stripe(index);
      const quantity = 'text-align:right';
      const money = 'text-align:right;font-size:7.5px';
      return `<tr>
        ${td(`${index + 1}.`, background)}
        ${td(esc(row.description), background)}
        ${td(esc(row.unit), background, 'text-align:center')}
        ${td(esc(row.contractQty), background, quantity)}
        ${td(esc(formatNumber(row.unitRate)), background, money)}
        ${td(esc(formatNumber(row.contractAmount)), background, money)}
        ${td(esc(row.previousQty), background, quantity)}
        ${td(esc(row.presentQty), background, quantity)}
        ${td(esc(row.cumulativeQty), background, quantity)}
        ${td(esc(formatNumber(row.previousAmount)), background, money)}
        ${td(esc(formatNumber(row.presentAmount)), background, money)}
        ${td(esc(formatNumber(row.cumulativeAmount)), background, money)}
      </tr>`;
    })
    .join('');

  // The totals row: the label spans S/N to Unit Rate, the contract amount sits under the Price
  // Schedule's Amount, and the three quantities stay empty.
  const total = (value: number) =>
    th(esc(formatNumber(value, MIN_2)), 'text-align:right;font-size:10px');
  const itemTotals = `<tr><td colspan="12" class="spacer"></td></tr>
    <tr>
      ${th(esc(format(t.grandTotalUpperPlain, { currency: currencyCode })), 'text-align:right;font-size:10px', 5)}
      ${total(totals.contractAmount)}
      ${th('', '', 3)}
      ${total(totals.previousAmount)}
      ${total(totals.presentAmount)}
      ${total(totals.cumulativeAmount)}
    </tr>`;

  const certified = openDetails
    ? `<div class="page-break certified">
    <div class="section-title" style="color:${main};font-weight:normal;margin-bottom:10px">${esc(t.certifiedItems)}</div>
    <table class="fixed">
      <colgroup>${columns}</colgroup>
      <tr>
        ${th('', '', 3)}
        ${th(esc(t.priceSchedule), 'text-align:center', 3)}
        ${th(esc(t.quantity), 'text-align:center', 3)}
        ${th(amountHeader, 'text-align:center', 3)}
      </tr>
      <tr>
        ${[
          esc(t.sn),
          esc(t.description),
          esc(t.unit),
          esc(t.qty),
          esc(format(t.unitRateCurrency, { currency: currencyCode })),
          amountHeader,
          esc(t.previous),
          esc(t.present),
          esc(t.cumulative),
          esc(t.previous),
          esc(t.present),
          esc(t.cumulative),
        ]
          .map((label) => th(label))
          .join('')}
      </tr>
      ${itemRows}
      ${itemTotals}
    </table>
  </div>`
    : '';

  // ================= SIGNATURE =================
  const signature = `<div class="signature">
    <div style="width:300px">
      <div class="min" style="color:${main};margin-bottom:10px">${esc(t.preparedBy)}</div>
      <div class="min" style="padding-top:5px">${esc(certificate.creator?.name || '')}</div>
    </div>
  </div>`;

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(certificate.certificateNo)}</title>
<meta name="author" content="${esc(certificate.creator?.name || t.system)}" />
<style>
  @page { size: A4${openDetails ? ' landscape' : ''}; margin: 30px; }
  body { font-family: Helvetica, Arial, sans-serif; color: #000; margin: 0; padding: 12px; }
  .row { display: flex; flex-direction: row; }
  .head { justify-content: space-between; align-items: flex-start; margin-bottom: 20px; }
  .logo { max-width: 130px; }
  .major { font-size: 12px; padding: 3px; }
  .min { font-size: 8px; padding: 1px; }
  .info { gap: 20px; margin-bottom: 20px; }
  .summary { margin-top: 20px; margin-bottom: 40px; }
  .summary-table { min-width: 380px; }
  .section-title { font-size: 12px; font-weight: bold; text-align: center; margin-bottom: 8px; }
  table { width: 100%; border-collapse: separate; border-spacing: 1px 0; }
  table.fixed { table-layout: fixed; }
  th { font-size: 10px; font-weight: bold; padding: 4px; text-align: left; word-wrap: break-word; }
  td { font-size: 8px; padding: 2px; vertical-align: top; word-wrap: break-word; }
  tr { page-break-inside: avoid; }
  .ledger { font-size: 6.5px; color: #555; }
  .spacer { height: 12px; padding: 0; }
  .page-break { page-break-before: always; break-before: page; }
  .certified { margin-top: 20px; }
  .signature { display: flex; flex-direction: row; justify-content: flex-end; margin-top: 40px; }
  .footer { text-align: center; font-size: 9px; margin-top: 12px; }
  ${letterheadCss(letterhead, '30px')}
</style></head>
<body>${letterheadBody(
    letterhead,
    `
  ${header}
  ${info}
  ${summaryTable}
  ${certified}
  ${signature}
  ${letterhead.footer ? '' : '<div class="footer">Powered by: proserp.co.tz</div>'}
`
  )}</body></html>`;
}
