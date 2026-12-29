import type { Claim } from '../../../../../../api/modules/projectManagement/types';
import type { Organization } from '../../../../../../auth/types';
import { documentColors, esc } from '../../../../../../components/documents/documentHtml';
import {
  getLetterhead,
  letterheadBody,
  letterheadCss,
} from '../../../../../../components/documents/letterhead';
import { dictionary, format } from '../../../../../../i18n';
import { readableDate } from '../../../../../dashboard/format';

// Port of live-repo projectManagement/projects/profile/claims/ClaimPDF.tsx. Web draws it with
// @react-pdf/renderer (pdf-styles.ts, PdfLogo, PageFooter); mobile writes the same A4 layout as
// HTML for the document viewer (expo-print turns it into the PDF that is shared). The summary and
// claim derivations below are shared with ClaimOnscreen, as web computes them in both files.

const t = dictionary.projectManagement.documents.claim;

// ---- Shared with ClaimOnscreen ----

// Web formats with toLocaleString(undefined, …); mobile pins en-US like the rest of the app.
export const formatNumber = (value: number, options?: Intl.NumberFormatOptions) =>
  value.toLocaleString('en-US', options);
export const MIN_2: Intl.NumberFormatOptions = { minimumFractionDigits: 2 };
export const FIXED_2: Intl.NumberFormatOptions = {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
};

export type ClaimSummaryItem = {
  key: string;
  particular: string;
  // The adjustment's complement ledger.
  ledgerName?: string;
  type?: string | null;
  amount: number;
};

// Web summaryItems: the gross amount certified, each adjustment (a deduction counts negative)
// and the VAT on the gross amount; the grand total adds them up.
export function claimSummary(claim: Claim) {
  const grossAmount = Number(claim.amount) || 0;
  const vatPercentage = claim.vat_percentage || 0;
  const vatAmount = grossAmount * (vatPercentage / 100);

  const items: ClaimSummaryItem[] = [
    { key: 'gross', particular: t.grossAmountCertified, amount: grossAmount, type: null },
    ...(claim.adjustments ?? []).map((adjustment, index) => ({
      key: `adjustment-${adjustment.id ?? index}`,
      particular: adjustment.description ?? '',
      ledgerName: adjustment.complement_ledger?.name,
      type: adjustment.type,
      amount:
        adjustment.type === 'deduction'
          ? -Number(adjustment.amount || 0)
          : Number(adjustment.amount || 0),
    })),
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

export type ClaimDerivationRow = {
  sn: number;
  description: string;
  unit: string;
  ledger: string;
  remarks: string;
  previousQty: number;
  presentQty: number;
  cumulativeQty: number;
  unitRate: number;
  previousAmount: number;
  presentAmount: number;
  cumulativeAmount: number;
};

// Web claimedItems (the claim derivations) and their totals. Quantities are read as numbers: the
// backend may send decimals as strings, which web would add up as text.
export function claimDerivations(claim: Claim, { deliverableUnitFallback = false } = {}) {
  const rows: ClaimDerivationRow[] = (claim.claim_items ?? []).map((item, index) => {
    const previousQty = Number(item.previous_certified_quantity) || 0;
    const presentQty = Number(item.certified_quantity) || 0;
    const cumulativeQty = previousQty + presentQty;
    const rate = Number(item.project_deliverable?.contract_rate) || 0;

    return {
      sn: index + 1,
      description: item.project_deliverable?.description || '',
      // WEB-QUIRK: only ClaimOnscreen falls back to the deliverable's unit; ClaimPDF shows the
      // line's own unit or nothing.
      unit:
        item.measurement_unit?.symbol ||
        (deliverableUnitFallback ? item.project_deliverable?.measurement_unit?.symbol : '') ||
        '',
      ledger: item.revenue_ledger?.name || '',
      remarks: item.remarks || '',
      previousQty,
      presentQty,
      cumulativeQty,
      unitRate: rate,
      previousAmount: previousQty * rate,
      presentAmount: presentQty * rate,
      cumulativeAmount: cumulativeQty * rate,
    };
  });

  const totals = rows.reduce(
    (sum, row) => ({
      previousAmount: sum.previousAmount + row.previousAmount,
      presentAmount: sum.presentAmount + row.presentAmount,
      cumulativeAmount: sum.cumulativeAmount + row.cumulativeAmount,
    }),
    { previousAmount: 0, presentAmount: 0, cumulativeAmount: 0 }
  );

  return { rows, totals };
}

// ---- The PDF ----

// Web's flex widths of the claim derivations' sub-header row: S/N, Description, Unit, then
// Qty / Rate / Amount (Price Schedule), Previous / Present / Cumulative quantities and amounts.
const DERIVATION_WIDTHS = [0.5, 2, 0.7, 1, 1, 1, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2];

export function claimHtml({
  claim,
  organization,
  openDetails,
}: {
  claim: Claim;
  organization: Organization;
  // Web's "With Claim Derivations": adds the derivations page and turns the PDF landscape.
  openDetails: boolean;
}) {
  const { main, light, contrast } = documentColors(organization);
  const currencyCode = claim.currency?.code || 'TZS';
  const summary = claimSummary(claim);
  const { rows, totals } = claimDerivations(claim);

  // pdfStyles.tableHeader on the organization colour, and pdfStyles.tableCell on the row stripe.
  const th = (content: string, style = '', colspan = 1) =>
    `<th${colspan > 1 ? ` colspan="${colspan}"` : ''} style="background:${main};color:${contrast};${style}">${content}</th>`;
  const td = (content: string, background: string, style = '') =>
    `<td style="background:${background};${style}">${content}</td>`;
  const stripe = (index: number) => (index % 2 === 0 ? '#FFF' : light);
  const amountHeader = esc(format(t.amountWithCurrency, { currency: currencyCode }));

  // Web <PdfPage size='A4' orientation>: the organization's letterhead; PdfLogo and PageFooter
  // give way to its images.
  const letterhead = getLetterhead(organization, 'A4', openDetails ? 'landscape' : 'portrait');
  const logo = letterhead.header
    ? ''
    : organization.logo_path
      ? `<img class="logo" src="${esc(organization.logo_path)}" />`
      : `<div class="major">${esc(organization.name)}</div>`;

  // ==================== Header ====================
  const header = `<div class="row head">
    <div style="max-width:${organization.logo_path ? 130 : 250}px">${logo}</div>
    <div style="text-align:right">
      <div class="major" style="color:${main}">${esc(t.paymentClaim)}</div>
      <div class="min">${esc(claim.claimNo)}</div>
      ${
        claim.customer_invoice?.invoiceNo
          ? `<div class="min">${esc(t.invoice)}: ${esc(claim.customer_invoice.invoiceNo)}</div>`
          : ''
      }
      <div class="min">${esc(claim.project?.name || '')}</div>
    </div>
  </div>`;

  // ==================== Claim Info ====================
  const infoBlock = (label: string, value: string) =>
    `<div style="flex:1"><div class="min" style="color:${main}">${esc(label)}</div><div class="min">${esc(value)}</div></div>`;
  const info = `<div class="row info">
    ${infoBlock(t.claimDate, readableDate(claim.claim_date, false))}
    ${claim.remarks ? infoBlock(t.remarks, claim.remarks) : ''}
  </div>`;

  // ==================== Summary Table ====================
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
          esc(formatNumber(item.amount, FIXED_2)),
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
    <table class="summary-table" style="margin-top:8px">
      <tr>
        ${th(esc(format(t.grandTotalWithCurrency, { currency: currencyCode })), 'width:80%;text-align:center')}
        ${th(esc(formatNumber(summary.grandTotal, FIXED_2)), 'width:20%;text-align:right')}
      </tr>
    </table>
  </div>`;

  // ==================== Claim Derivations Table ====================
  const totalWidth = DERIVATION_WIDTHS.reduce((sum, width) => sum + width, 0);
  const columns = DERIVATION_WIDTHS.map(
    (width) => `<col style="width:${((width / totalWidth) * 100).toFixed(2)}%" />`
  ).join('');

  const derivationRows = rows
    .map((row, index) => {
      const background = stripe(index);
      const quantity = 'text-align:right';
      const money = 'text-align:right;font-size:7.5px';
      const description = `<div>${esc(row.description)}</div>${
        row.ledger ? `<div class="ledger">(${esc(row.ledger)})</div>` : ''
      }${row.remarks ? `<div class="remarks">(${esc(row.remarks)})</div>` : ''}`;
      // WEB-QUIRK: the Price Schedule's Qty and Amount are the present quantity and amount.
      return `<tr>
        ${td(`${row.sn}.`, background)}
        ${td(description, background)}
        ${td(esc(row.unit), background, 'text-align:center')}
        ${td(esc(row.presentQty), background, quantity)}
        ${td(esc(formatNumber(row.unitRate)), background, money)}
        ${td(esc(formatNumber(row.presentAmount, MIN_2)), background, money)}
        ${td(esc(row.previousQty), background, quantity)}
        ${td(esc(row.presentQty), background, quantity)}
        ${td(esc(row.cumulativeQty), background, quantity)}
        ${td(esc(formatNumber(row.previousAmount, MIN_2)), background, money)}
        ${td(esc(formatNumber(row.presentAmount, MIN_2)), background, money)}
        ${td(esc(formatNumber(row.cumulativeAmount, MIN_2)), background, money)}
      </tr>`;
    })
    .join('');

  // The totals row: the label spans S/N to Rate, then the Price Schedule amount and the three
  // quantities stay empty.
  const derivationTotals = `<tr><td colspan="12" class="spacer"></td></tr>
    <tr>
      ${th(esc(format(t.grandTotalUpper, { currency: currencyCode })), 'text-align:right', 5)}
      ${th('')}
      ${th('', '', 3)}
      ${th(esc(formatNumber(totals.previousAmount, MIN_2)), 'text-align:right')}
      ${th(esc(formatNumber(totals.presentAmount, MIN_2)), 'text-align:right')}
      ${th(esc(formatNumber(totals.cumulativeAmount, MIN_2)), 'text-align:right')}
    </tr>`;

  const derivations = openDetails
    ? `<div class="page-break derivations">
    <div class="section-title" style="color:${main};margin-bottom:12px">${esc(t.claimDerivations)}</div>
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
          t.sn,
          t.description,
          t.unit,
          t.qty,
          t.rate,
          t.amount,
          t.previous,
          t.present,
          t.cumulative,
          t.previous,
          t.present,
          t.cumulative,
        ]
          .map((label) => th(esc(label)))
          .join('')}
      </tr>
      ${derivationRows}
      ${derivationTotals}
    </table>
  </div>`
    : '';

  // ==================== Signature ====================
  const signature = `<div class="signature">
    <div style="width:300px">
      <div class="min" style="color:${main}">${esc(t.preparedBy)}:</div>
      <div style="padding-top:2px"><div class="min">${esc(claim.creator?.name || '')}</div></div>
    </div>
  </div>`;

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(claim.claimNo)}</title>
<meta name="author" content="${esc(claim.creator?.name || '')}" />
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
  .remarks { font-size: 6.5px; color: #888; }
  .spacer { height: 12px; padding: 0; }
  .page-break { page-break-before: always; break-before: page; }
  .derivations { margin-bottom: 40px; }
  .signature { display: flex; flex-direction: row; justify-content: flex-end; margin-top: 50px; }
  .footer { text-align: center; font-size: 9px; margin-top: 12px; }
  ${letterheadCss(letterhead, '30px')}
</style></head>
<body>${letterheadBody(
    letterhead,
    `
  ${header}
  ${info}
  ${summaryTable}
  ${derivations}
  ${signature}
  ${letterhead.footer ? '' : '<div class="footer">Powered by: proserp.co.tz</div>'}
`
  )}</body></html>`;
}
