import type {
  DispatchReportItem,
  SaleDispatchReport,
} from '../../../../../api/modules/pos/sales/deliveryNotes/services';
import type { Organization } from '../../../../../auth/types';
import { documentColors, esc } from '../../../../../components/documents/documentHtml';
import {
  getLetterhead,
  letterheadBody,
  letterheadCss,
  type PageOrientation,
  type PageSize as LetterheadPageSize,
} from '../../../../../components/documents/letterhead';
import { dictionary } from '../../../../../i18n';
import { readableDate } from '../../../../dashboard/format';

const dict = dictionary.posExtra.deliveries.dispatchReport;

// One delivery note of the report, with the quantity it carried of each sale item.
export type GroupedDispatch = {
  deliveryNo: string;
  dispatch_date: string;
  products: { productId: DispatchReportItem['id']; quantity: number }[];
};

// Web groupedDispatchedItems: every item's dispatched_items regrouped by delivery note, in
// the order web's object keeps them.
export function groupDispatchedItems(report: SaleDispatchReport): GroupedDispatch[] {
  const grouped = report.items.reduce<Record<string, GroupedDispatch>>((acc, item) => {
    item.dispatched_items.forEach((dispatchedItem) => {
      const key = dispatchedItem.deliveryNo;
      if (!acc[key]) {
        acc[key] = { deliveryNo: key, dispatch_date: dispatchedItem.dispatch_date, products: [] };
      }
      acc[key].products.push({ productId: item.id, quantity: dispatchedItem.quantity });
    });
    return acc;
  }, {});
  return Object.values(grouped);
}

// WEB-QUIRK: web takes the first line of the sale item in each delivery note, so a note that
// carries the same sale item twice only counts its first line.
export const dispatchedQuantity = (dispatch: GroupedDispatch, itemId: DispatchReportItem['id']) =>
  dispatch.products.find((product) => product.productId === itemId)?.quantity;

// What is still to dispatch: ordered less every delivery note's quantity.
export const undispatchedQuantity = (item: DispatchReportItem, dispatches: GroupedDispatch[]) =>
  item.quantity -
  dispatches.reduce((total, dispatch) => total + (dispatchedQuantity(dispatch, item.id) ?? 0), 0);

// Page sizes in points for expo-print (web <Page size orientation>).
const PAGE_SIZES = {
  'A3 landscape': { width: 1191, height: 842 },
  'A4 landscape': { width: 842, height: 595 },
  A4: { width: 595, height: 842 },
} as const;

type PageSize = keyof typeof PAGE_SIZES;

// Web: A3 when there are more than 8 delivery note columns, landscape when more than 3.
export function salesDispatchReportPageSize(report: SaleDispatchReport) {
  const dispatches = groupDispatchedItems(report).length;
  const size: PageSize = dispatches > 8 ? 'A3 landscape' : dispatches > 3 ? 'A4 landscape' : 'A4';
  return { size, printSize: PAGE_SIZES[size] };
}

// Port of live-repo saleDispatchReport/SalesDispatchReport.tsx as HTML for expo-print: logo
// and title, then S/N | Products | Unit | Ordered | one column per delivery note | Balance.
export function salesDispatchReportHtml(report: SaleDispatchReport, organization: Organization) {
  const { main, light, contrast } = documentColors(organization);
  const dispatches = groupDispatchedItems(report);
  const { size } = salesDispatchReportPageSize(report);

  // Header cells; Ordered, every delivery note and Balance carry a date under the label.
  const head = (label: string, subLabel?: string) =>
    `<th style="background:${main};color:${contrast}">${esc(label)}${
      subLabel !== undefined ? `<div>${esc(subLabel)}</div>` : ''
    }</th>`;
  // Web column flex values.
  const flexes = [0.5, 4, 0.6, 1.5, ...dispatches.map(() => 1.5), 1.5];
  const totalFlex = flexes.reduce((sum, flex) => sum + flex, 0);
  const cols = flexes.map((flex) => `<col style="width:${(flex / totalFlex) * 100}%" />`).join('');

  const header = [
    head(dict.sn),
    head(dict.products),
    head(dict.unit),
    head(dict.ordered, readableDate(report.transaction_date)),
    ...dispatches.map((dispatch) =>
      head(dispatch.deliveryNo, readableDate(dispatch.dispatch_date))
    ),
    head(dict.balance, readableDate()),
  ].join('');

  // The PDF shows the figures as they are: floored dispatches and a balance that can go below 0.
  const rows = report.items
    .map((item, index) => {
      const background = index % 2 === 0 ? '#FFFFFF' : light;
      const cell = (value: string, right = false) =>
        `<td style="background:${background}${right ? ';text-align:right' : ''}">${esc(value)}</td>`;
      return `<tr>
        ${cell(String(index + 1))}
        ${cell(item.product.name)}
        ${cell(item.measurement_unit?.symbol ?? '')}
        ${cell(String(item.quantity), true)}
        ${dispatches
          .map((dispatch) => {
            const quantity = dispatchedQuantity(dispatch, item.id);
            return cell(String(quantity !== undefined ? Math.floor(quantity) : 0), true);
          })
          .join('')}
        ${cell(String(undispatchedQuantity(item, dispatches) || 0), true)}
      </tr>`;
    })
    .join('');

  // Web PdfPage: the organization's letterhead for the report's page size; web PdfLogo gives
  // way to its header image.
  const [paper, orientation = 'portrait'] = size.split(' ') as [
    LetterheadPageSize,
    PageOrientation?,
  ];
  const letterhead = getLetterhead(organization, paper, orientation);
  const logo = letterhead.header
    ? ''
    : organization.logo_path
      ? `<img class="logo" src="${esc(organization.logo_path)}" />`
      : `<div class="major">${esc(organization.name)}</div>`;

  const content = `
  <div class="row head">
    <div style="flex:1;max-width:${organization.logo_path ? 130 : 250}px">${logo}</div>
    <div style="flex:1;text-align:right">
      <div class="major" style="color:${main}">${esc(dict.title)}</div>
      <div class="mid">${esc(report.saleNo)}</div>
      <div class="min">${esc(`${dict.asAt}: ${readableDate(undefined, true)}`)}</div>
    </div>
  </div>
  <div class="items">
    <table><colgroup>${cols}</colgroup><thead><tr>${header}</tr></thead><tbody>${rows}</tbody></table>
  </div>
  ${letterhead.footer ? '' : '<div class="footer">Powered by: proserp.co.tz</div>'}
`;

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  @page { size: ${size}; margin: 30px; }
  body { font-family: Helvetica, Arial, sans-serif; color: #000; margin: 0; padding: 12px; }
  .row { display: flex; flex-direction: row; }
  .head { margin-bottom: 30px; align-items: flex-start; }
  .logo { max-width: 130px; max-height: 70px; }
  .major { font-size: 12px; padding: 3px; }
  .mid { font-size: 10px; padding: 2px; }
  .min { font-size: 8px; padding: 1px; }
  .items { min-height: 230px; }
  table { width: 100%; border-collapse: separate; border-spacing: 1px 0; table-layout: fixed; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  th { font-size: 10px; font-weight: bold; padding: 4px; text-align: left; word-wrap: break-word; }
  td { font-size: 8px; padding: 2px; vertical-align: top; word-wrap: break-word; }
  .footer { text-align: center; font-size: 9px; margin-top: 12px; }
  ${letterheadCss(letterhead, '30px')}
</style></head>
<body>${letterheadBody(letterhead, content)}</body></html>`;
}
