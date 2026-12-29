import type { TopProductRow, TopProductsParams } from '../../../../api/modules/pos/reports/types';
import type { Organization } from '../../../../auth/types';
import { readableDate } from '../../../dashboard/format';
import { fixed2 } from '../shared/amounts';
import {
  infoBlock,
  infoRow,
  posReportDocument,
  rowBackground,
  table,
  td,
  th,
} from '../shared/posReportHtml';

const capitalizeFirstLetter = (str: string) =>
  str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();

// Web margin.toLocaleString(...): a number gets 2 decimals, a string prints as it came.
const marginText = (margin: TopProductRow['margin']) =>
  typeof margin === 'number' ? fixed2(margin) : String(margin ?? '');

// Port of live-repo dashboard/posCards/ProductSalesCardPDF.tsx (A4 portrait), which web's Top
// Products report prints. Its labels are hardcoded English on web too.
export function topProductsHtml({
  organization,
  popularProducts,
  params,
  costCenters,
  printedBy,
  selectedTop,
  salesPersonsSelected,
}: {
  organization: Organization;
  popularProducts: TopProductRow[];
  params: TopProductsParams;
  costCenters?: { name: string }[];
  printedBy?: string;
  selectedTop: string;
  salesPersonsSelected: string[];
}) {
  const reportPeriod = `${readableDate(params.from, true)} - ${readableDate(params.to, true)}`;

  const head = `<tr>${[
    'S/N',
    selectedTop,
    'Unit',
    'Quantity',
    'Revenue',
    'CoGS',
    'Profit',
    'Margin',
  ]
    .map((label) => th(organization, label))
    .join('')}</tr>`;
  const body = popularProducts
    .map((product, index) => {
      const background = rowBackground(organization, index);
      const right = (color: string) => ({ background, align: 'right' as const, color });
      return `<tr>${td(index + 1, { background })}${td(product.name, { background })}${td(
        product.unit_symbol,
        { background }
      )}${td(product.quantity.toLocaleString('en-US', { maximumFractionDigits: 3 }), {
        background,
        align: 'right',
      })}${td(fixed2(product.revenue), right('blue'))}${td(fixed2(product.cogs), right('red'))}${td(
        fixed2(product.profit),
        right('green')
      )}${td(`${marginText(product.margin)} %`, right('green'))}</tr>`;
    })
    .join('');

  const info =
    infoRow(
      [
        infoBlock(
          organization,
          'Ordered By',
          `${capitalizeFirstLetter(params.order_by)} ${capitalizeFirstLetter(params.order_direction)}`
        ),
        infoBlock(organization, 'Printed By', printedBy ?? ''),
        infoBlock(organization, 'Printed On', readableDate(undefined, true)),
        salesPersonsSelected.length > 0
          ? infoBlock(organization, 'Sales Person', salesPersonsSelected.join(', '))
          : '',
      ].filter(Boolean),
      0
    ) +
    (costCenters
      ? infoRow(
          [infoBlock(organization, 'Cost Centers', costCenters.map((cc) => cc.name).join(', '))],
          5
        )
      : '');

  return posReportDocument({
    organization,
    title: 'TOP PRODUCTS',
    subtitle: [reportPeriod],
    body: `${info}<div style="min-height:230px">${table([0.5, 4, 0.5, 1.5, 2, 2, 2, 1.5], head, body)}</div>`,
  });
}
