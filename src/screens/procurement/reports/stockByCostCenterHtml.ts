import type { StockByCostCenterData } from '../../../api/modules/procurement/reports/services';
import type { Organization } from '../../../auth/types';
import { documentColors } from '../../../components/documents/documentHtml';
import { dictionary } from '../../../i18n';
import { readableDate } from '../../dashboard/format';
import {
  bodyCell,
  esc,
  headCell,
  infoBlock,
  reportCostCentersToShow,
  reportDocument,
  reportTable,
} from './shared/reportHtml';

const dict = dictionary.procurement.reports.procurementReports.stockByCostCenter;

export const formatStockQuantity = (value: number) =>
  Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 });

export const formatStockAmount = (value?: number) =>
  Number(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Port of live-repo procurement/reports/StockByCostCenterPdf.jsx (A4 landscape).
export function stockByCostCenterHtml({
  report,
  store,
  organization,
  accessibleCostCenters,
  userName,
}: {
  report: StockByCostCenterData;
  store?: { id: number; name: string } | null;
  organization: Organization;
  accessibleCostCenters: unknown[];
  userName: string;
}) {
  const { main } = documentColors(organization);
  const costCenters = reportCostCentersToShow(report.filters.cost_centers, accessibleCostCenters);
  const title = store ? `${dict.distributionTitle} - ${store.name}` : dict.title;
  const withValues = !!report.with_values;

  const info = [
    costCenters.length
      ? infoBlock(dict.costCenters, costCenters.map((cc) => cc.name).join(', '), main, 3)
      : '',
    infoBlock(dict.printedBy, userName, main),
    infoBlock(dict.printedOn, readableDate(undefined, true), main),
  ].join('');

  const flexes = [
    0.35,
    3,
    0.7,
    ...report.stores.map(() => 1.2),
    1.2,
    ...(withValues ? [1.2, 1.5] : []),
  ];
  const right = { align: 'right' as const };
  const head = `<tr>
    ${headCell(organization, dict.sn)}
    ${headCell(organization, dict.product)}
    ${headCell(organization, dict.unit)}
    ${report.stores
      .map((column) =>
        headCell(
          organization,
          column.direct ? `${column.name} (${dict.direct})` : column.name,
          right
        )
      )
      .join('')}
    ${headCell(organization, dict.total, right)}
    ${withValues ? headCell(organization, dict.latestRate, right) + headCell(organization, dict.estimatedValue, right) : ''}
  </tr>`;

  const rows = report.products
    .map(
      (product, index) => `<tr>
      ${bodyCell(organization, index, index + 1, right)}
      ${bodyCell(organization, index, product.value_flag ? `${product.name} *` : product.name)}
      ${bodyCell(organization, index, product.measurement_unit?.symbol ?? '')}
      ${report.stores
        .map((column) =>
          bodyCell(
            organization,
            index,
            formatStockQuantity(product.store_balances[column.id] ?? 0),
            right
          )
        )
        .join('')}
      ${bodyCell(organization, index, formatStockQuantity(product.total_balance), { align: 'right', bold: true })}
      ${
        withValues
          ? bodyCell(organization, index, formatStockAmount(product.latest_rate), right) +
            bodyCell(organization, index, formatStockAmount(product.total_value), right)
          : ''
      }
    </tr>`
    )
    .join('');

  const totals = withValues
    ? `<tr>
      ${headCell(organization, dict.total, { align: 'center', colspan: flexes.length - 1 })}
      ${headCell(organization, formatStockAmount(report.total_value), right)}
    </tr>`
    : '';

  const note =
    withValues && report.products.some((product) => product.value_flag)
      ? `<div class="note">${esc(`* ${dict.valueWarning}`)}</div>`
      : '';

  return reportDocument({
    organization,
    title,
    subtitle: [`${dict.asAt} ${readableDate(report.filters.as_at, true)}`],
    info,
    body: reportTable(flexes, head, rows + totals) + note,
    landscape: true,
  });
}
