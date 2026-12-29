import type { AdjustmentDetails } from '../../../../../../api/modules/pos/sales/adjustments/services';
import type { Organization } from '../../../../../../auth/types';
import { readableDate } from '../../../../../dashboard/format';
import {
  esc,
  pdfColors,
  pdfInfo,
  pdfLogo,
  pdfPage,
  pdfTotalRow,
  twoDecimals,
} from '../documentParts';
import { currencyAmount } from '../invoiceQueries';

// Port of live-repo invoice/saleAdjustment/AdjustmentPDF.tsx (the debit / credit note PDF).
export function adjustmentHtml(adjustment: AdjustmentDetails, organization: Organization) {
  const { main, light, contrast } = pdfColors(organization);
  const currencyCode = adjustment.currency?.code;
  const items = adjustment.items ?? [];
  const costCenters = adjustment.cost_centers ?? [];

  const vatOf = (item: (typeof items)[number]) =>
    item.vat_exempted !== 1
      ? Number(item.quantity) * Number(item.rate) * (Number(item.vat_percentage || 0) / 100)
      : 0;
  const totalAmountForVAT = items.reduce((total, item) => total + vatOf(item), 0);
  const totalAmount = items.reduce(
    (total, item) => total + Number(item.quantity) * Number(item.rate),
    0
  );
  const grandTotal = totalAmount + totalAmountForVAT;
  const hasVat = totalAmountForVAT > 0;

  const columns: [string, number][] = [
    ['S/N', 0.3],
    ['Product', 3],
    ['Unit', 0.5],
    ['Quantity', 1],
    ['Rate', 1],
    ...(hasVat ? ([['VAT', 1]] as [string, number][]) : []),
    ['Amount', 1],
  ];
  const flexTotal = columns.reduce((sum, [, flex]) => sum + flex, 0);
  const headerRow = columns
    .map(
      ([label, flex]) =>
        `<th style="background:${main};color:${contrast};width:${(flex / flexTotal) * 100}%">${label}</th>`
    )
    .join('');

  const rows = items
    .map((item, index) => {
      const bg = index % 2 === 0 ? '#FFFFFF' : light;
      const itemAmount = Number(item.quantity) * Number(item.rate);
      const unit =
        typeof item.measurement_unit === 'string'
          ? item.measurement_unit
          : (item.measurement_unit?.symbol ?? '');
      return `<tr>
        <td style="background:${bg}">${index + 1}</td>
        <td style="background:${bg}">
          <div>${esc(item.product?.name ?? '')}</div>
          ${item.description ? `<div>(${esc(item.description)})</div>` : ''}
        </td>
        <td style="background:${bg}">${esc(unit)}</td>
        <td class="num" style="background:${bg}">${esc(item.quantity)}</td>
        <td class="num" style="background:${bg}">${twoDecimals(Number(item.rate))}</td>
        ${
          hasVat
            ? `<td class="num" style="background:${bg}">${item.vat_exempted !== 1 ? twoDecimals(vatOf(item)) : 'Exempt'}</td>`
            : ''
        }
        <td class="num" style="background:${bg}">${twoDecimals(itemAmount)}</td>
      </tr>`;
    })
    .join('');

  const spacer = hasVat ? 5.3 : 4.3;
  const total = (label: string, value: number, style: string, rowSpacer = spacer) =>
    pdfTotalRow({
      label,
      value: currencyAmount(value, currencyCode),
      spacer: rowSpacer,
      color: main,
      contrast,
      style,
    });

  return pdfPage(
    `${adjustment.voucherNo} | ${organization.name}`,
    `<div class="row" style="margin-bottom:20px">
      <div style="flex:1;max-width:${organization.logo_path ? 130 : 250}px">${pdfLogo(organization)}</div>
      <div style="flex:1;text-align:right">
        <div class="major" style="color:${main}">${adjustment.note_type === 'debit' ? 'Debit Note' : 'Credit Note'}</div>
        <div class="mid">${esc(adjustment.voucherNo)}</div>
      </div>
    </div>
    <div class="row">
      ${pdfInfo('Adjustment Date', readableDate(adjustment.transaction_date), main)}
      ${
        costCenters.length > 0
          ? pdfInfo('Cost center', costCenters.map((center) => center.name).join(', '), main)
          : ''
      }
    </div>
    <div style="min-height:130px"><table>
      <tr>${headerRow}</tr>
      ${rows}
    </table></div>
    ${total('Total', totalAmount, 'margin-top:4px')}
    ${
      hasVat
        ? `${total('VAT', totalAmountForVAT, 'margin-top:1px', 5.3)}
           ${total('Grand Total (VAT Incl.)', grandTotal, 'margin-top:1px;margin-bottom:30px', 5.3)}`
        : ''
    }
    <div class="row" style="margin-top:20px">
      ${pdfInfo('Narration', adjustment.narration ?? '', main)}
      ${pdfInfo('Posted By', adjustment.creator?.name ?? '', main)}
    </div>`,
    organization
  );
}
