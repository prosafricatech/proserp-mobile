import type { PriceList } from '../../../api/modules/pos/priceLists/types';
import type { Organization } from '../../../auth/types';
import { documentColors, esc } from '../../../components/documents/documentHtml';
import {
  getLetterhead,
  letterheadBody,
  letterheadCss,
} from '../../../components/documents/letterhead';
import { readableDate } from '../../dashboard/format';
import { localeNumber } from './form/priceListFormItem';

const twoDecimals = (value: number) =>
  value.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 });

// The file name web gives the PDF (PDFContent fileName).
export const priceListFileName = (priceList: PriceList) =>
  `PriceList From ${readableDate(priceList.effective_date)}`;

// Port of live-repo pos/priceLists/PriceListPDF.tsx as an A4 HTML page: shown in a WebView on
// screen and printed to PDF by expo-print. Labels stay in English like web.
export function priceListHtml({
  priceList,
  organization,
  printedBy,
}: {
  priceList: PriceList;
  organization: Organization;
  printedBy?: string;
}) {
  const { main, light, contrast } = documentColors(organization);
  const vatRegistered = !!organization.settings?.vat_registered;
  const vatPercentage = Number(organization.settings?.vat_percentage || 0);
  const isFuel = !!priceList.is_fuel_price_list;

  // Web column flex widths; VAT columns only for VAT-registered organizations, and no
  // "Bottom Cap" on fuel price lists.
  const columns = [
    { label: 'S/N', flex: 0.3 },
    { label: 'Product/Service', flex: 3 },
    { label: `Price ${vatRegistered ? ' (Excl.)' : ''}`, flex: 1.2 },
    ...(vatRegistered
      ? [
          { label: 'VAT', flex: 1.2 },
          { label: `Price ${vatRegistered ? ' (Incl.)' : ''}`, flex: 1.2 },
        ]
      : []),
    ...(!isFuel ? [{ label: 'Bottom Cap', flex: 1.2 }] : []),
    { label: 'Applicable Outlets', flex: 2 },
  ];
  const totalFlex = columns.reduce((sum, column) => sum + column.flex, 0);
  const header = columns
    .map((column) => {
      const width = (column.flex / totalFlex) * 100;
      return `
        <th style="background:${main};color:${contrast};width:${width}%">
          ${esc(column.label)}
        </th>`;
    })
    .join('');

  const rows = priceList.items
    .map((item, index) => {
      const background = `background:${index % 2 === 0 ? '#FFFFFF' : light}`;
      const price = Number(item.price ?? 0);
      const vatExempted = !!item.product?.vat_exempted;
      const vat = !vatExempted ? vatPercentage * price * 0.01 : 0;
      const priceInclusive = price * (!vatExempted ? (100 + vatPercentage) * 0.01 : 1);
      const photo = item.product?.main_photo?.full_path;
      const outlets = (item.sales_outlets ?? []).map((outlet) => outlet.name).join(', ');
      const cell = (content: string, numeric = false) =>
        `<td${numeric ? ' class="num"' : ''} style="${background}">${content}</td>`;
      const product = `
        <div class="product">
          ${photo ? `<img src="${esc(photo)}" />` : ''}
          <span>${esc(item.product?.name)}</span>
        </div>`;
      return `
      <tr>
        ${cell(String(index + 1))}
        ${cell(product)}
        ${cell(esc(localeNumber(item.price)), true)}
        ${vatRegistered ? cell(esc(twoDecimals(vat)), true) : ''}
        ${vatRegistered ? cell(esc(twoDecimals(priceInclusive)), true) : ''}
        ${!isFuel ? cell(esc(item.bottom_cap), true) : ''}
        ${cell(esc(outlets), true)}
      </tr>`;
    })
    .join('');

  const info = (label: string, value: string, flex: number) => `
    <div style="flex:${flex};padding:2px">
      <div class="min" style="color:${main}">${esc(label)}</div>
      <div class="min">${esc(value)}</div>
    </div>`;

  // Web PdfPage: the organization's letterhead; web PdfLogo gives way to its header image.
  const letterhead = getLetterhead(organization);
  const logo = letterhead.header
    ? ''
    : organization.logo_path
      ? `<img class="logo" src="${esc(organization.logo_path)}" />`
      : `<div class="major">${esc(organization.name)}</div>`;

  const content = `
  <div class="row" style="margin-bottom:20px">
    <div style="flex:1;max-width:120px">${logo}</div>
    <div style="flex:1;text-align:right">
      <div class="major" style="color:${main}">PRICE LIST</div>
      <div class="min">${esc(`From ${readableDate(priceList.effective_date)}`)}</div>
    </div>
  </div>
  <div class="row" style="margin-top:10px;margin-bottom:10px">
    ${priceList.narration ? info('Narration', priceList.narration, 3) : ''}
    ${info('Printed By', printedBy ?? '', 1)}
    ${info('Printed On', readableDate(undefined, true), 1)}
  </div>
  <table>
    <tr>${header}</tr>
    ${rows}
  </table>
  ${letterhead.footer ? '' : '<div class="footer">Powered by: proserp.co.tz</div>'}
`;

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(`Pricelist from ${readableDate(priceList.effective_date)}`)}</title>
<style>
  @page { size: A4; margin: 30px; }
  body { font-family: Helvetica, Arial, sans-serif; color: #000; margin: 0; padding: 12px; }
  .row { display: flex; flex-direction: row; }
  .logo { max-width: 120px; max-height: 70px; }
  .major { font-size: 12px; padding: 3px; }
  .min { font-size: 8px; padding: 1px; }
  table { width: 100%; border-collapse: separate; border-spacing: 1px 0; }
  th { font-size: 10px; font-weight: bold; padding: 4px; text-align: left; }
  td { font-size: 8px; padding: 2px; vertical-align: top; }
  .num { text-align: right; }
  .product { display: flex; flex-direction: row; align-items: flex-start; gap: 4px; }
  .product img {
    width: 48px;
    height: 48px;
    border-radius: 4px;
    flex-shrink: 0;
    object-fit: cover;
  }
  .footer { text-align: center; font-size: 9px; margin-top: 16px; }
  ${letterheadCss(letterhead, '30px')}
</style></head>
<body>${letterheadBody(letterhead, content)}</body></html>`;
}
