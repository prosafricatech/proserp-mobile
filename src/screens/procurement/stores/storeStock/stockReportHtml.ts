import type { StockReportItem } from '../../../../api/modules/procurement/stores/stock/services';
import type { Organization } from '../../../../auth/types';
import { readableDate } from '../../../dashboard/format';
import { fixed2, reportColors, reportCostCentersToShow, upTo } from '../shared/reportHelpers';
import { bodyCell, headCell, infoBlock, reportDocument, reportTable } from '../shared/reportHtml';

type Named = { name: string };

// Detail columns, in the Excel exporter's order.
const DETAIL_COLUMNS: { label: string; flex: number; value: (stock: StockReportItem) => string }[] =
  [
    { label: 'Item Name', flex: 1.5, value: (stock) => stock.item_name || '' },
    { label: 'Brand', flex: 1, value: (stock) => stock.brand || '' },
    { label: 'Model', flex: 1, value: (stock) => stock.model || '' },
    { label: 'Specifications', flex: 1.2, value: (stock) => stock.specifications || '' },
    { label: 'SKU', flex: 0.8, value: (stock) => stock.sku || '' },
    { label: 'Category', flex: 1, value: (stock) => stock.category?.name || '' },
    { label: 'Description', flex: 1.5, value: (stock) => stock.description || '' },
  ];

// Port of the ReportDocument in live-repo storeStock/StockReport.jsx: A4 portrait, landscape
// with the product details. The document text is English on web too.
export function stockReportHtml({
  stockData,
  organization,
  accessibleCostCenters,
  userName,
  storeName,
  productCategories,
  costCenter,
  date,
  hasPermissionToView,
  withDetails,
}: {
  stockData: StockReportItem[];
  organization: Organization;
  accessibleCostCenters?: unknown[];
  userName: string;
  storeName?: string;
  productCategories?: Named[];
  costCenter: Named[];
  date: string | null;
  hasPermissionToView: boolean;
  withDetails: boolean;
}) {
  const { main } = reportColors(organization);
  const reportPeriod = `As at: ${readableDate(date ?? undefined, true)}`;
  const costCentersToShow = reportCostCentersToShow(costCenter, accessibleCostCenters);
  const totalAmount = stockData.reduce(
    (total, stock) => total + stock.latest_rate * stock.balance,
    0
  );

  // ---------- info row ----------
  const info = [
    costCentersToShow.length > 0
      ? infoBlock(
          'Cost Centers',
          costCentersToShow.map((costCenter) => costCenter.name).join(', '),
          main
        )
      : '',
    productCategories?.length
      ? infoBlock('Categories', productCategories.map((category) => category.name).join(', '), main)
      : '',
    infoBlock('Printed By', userName, main),
    infoBlock('Printed On', readableDate(undefined, true), main),
  ].join('');

  // ---------- table ----------
  const snFlex = withDetails ? 0.4 : 0.5;
  const unitFlex = withDetails ? 0.6 : 1;
  const balanceFlex = withDetails ? 1 : 2;
  const rateFlex = withDetails ? 1 : 2;
  const amountFlex = withDetails ? 1 : 2;

  const flexes = [
    snFlex,
    ...(withDetails ? DETAIL_COLUMNS.map((column) => column.flex) : [2.5, 0.8]),
    unitFlex,
    balanceFlex,
    ...(hasPermissionToView ? [rateFlex, amountFlex] : []),
  ];

  const head = (label: string, align: 'left' | 'right' = 'left') =>
    headCell(organization, label, { align });
  const header = [
    '<tr>',
    head('S/N'),
    ...(withDetails
      ? DETAIL_COLUMNS.map((column) => head(column.label))
      : [head('Product Name'), head('Type')]),
    head('Unit'),
    head('Balance', 'right'),
    ...(hasPermissionToView ? [head('Latest Rate', 'right'), head('Amount', 'right')] : []),
    '</tr>',
  ].join('');

  const body = stockData
    .map((stock, index) => {
      const cell = (value: string | number, align: 'left' | 'right' = 'left') =>
        bodyCell(organization, index, value, { align });
      return [
        '<tr>',
        cell(index + 1),
        ...(withDetails
          ? DETAIL_COLUMNS.map((column) => cell(column.value(stock)))
          : [cell(stock.name), cell(stock.type || '')]),
        cell(stock.measurement_unit.symbol),
        // Web: balance.toLocaleString() (up to 3 decimals).
        cell(upTo(stock.balance, 3), 'right'),
        ...(hasPermissionToView
          ? [
              cell(fixed2(stock.latest_rate), 'right'),
              cell(fixed2(stock.balance * stock.latest_rate), 'right'),
            ]
          : []),
        '</tr>',
      ].join('');
    })
    .join('');

  // Total row for finance users: "Total" across every column but Amount.
  const totals = hasPermissionToView
    ? [
        '<tr>',
        headCell(organization, 'Total', { align: 'center', colspan: flexes.length - 1 }),
        headCell(organization, fixed2(totalAmount), { align: 'right' }),
        '</tr>',
      ].join('')
    : '';

  return reportDocument({
    organization,
    title: 'Stock Report',
    lines: [
      { text: storeName ?? '', style: 'mid' },
      { text: reportPeriod, style: 'min' },
    ],
    info,
    body: reportTable(flexes, header, body + totals),
    size: withDetails ? 'A4 landscape' : 'A4',
  });
}
