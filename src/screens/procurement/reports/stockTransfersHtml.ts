import type { StockTransfersData } from '../../../api/modules/procurement/reports/services';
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

const dict = dictionary.procurement.reports.procurementReports.stockTransfers;

export const formatTransferQuantity = (value: number) =>
  Number(value).toLocaleString(undefined, { maximumFractionDigits: 4 });

export const formatTransferAmount = (value?: number) =>
  Number(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Port of live-repo procurement/reports/StockTransfersPdf.jsx (A4 landscape).
export function stockTransfersHtml({
  report,
  organization,
  accessibleCostCenters,
  userName,
}: {
  report: StockTransfersData;
  organization: Organization;
  accessibleCostCenters: unknown[];
  userName: string;
}) {
  const { main } = documentColors(organization);
  const sourceCostCenters = reportCostCentersToShow(
    report.filters.source_cost_centers,
    accessibleCostCenters
  );
  const destinationCostCenters = reportCostCentersToShow(
    report.filters.destination_cost_centers,
    accessibleCostCenters
  );
  const withValues = !!report.with_values;
  const period = `${readableDate(report.filters.from, true)} - ${readableDate(report.filters.to, true)}`;

  const info = [
    report.filters.source_stores.length
      ? infoBlock(dict.fromStore, report.filters.source_stores.join(', '), main)
      : '',
    report.filters.destination_stores.length
      ? infoBlock(dict.toStore, report.filters.destination_stores.join(', '), main)
      : '',
    sourceCostCenters.length
      ? infoBlock(dict.sourceCostCenters, sourceCostCenters.map((cc) => cc.name).join(', '), main)
      : '',
    destinationCostCenters.length
      ? infoBlock(
          dict.destinationCostCenters,
          destinationCostCenters.map((cc) => cc.name).join(', '),
          main
        )
      : '',
    infoBlock(dict.printedBy, userName, main),
    infoBlock(dict.printedOn, readableDate(undefined, true), main),
  ].join('');

  const columns = [...report.stores, { id: 'total', name: dict.total }];
  const flexes = [
    0.35,
    3,
    0.6,
    ...columns.flatMap(() => [1, 1]),
    ...(withValues ? [1.4, 1.4] : []),
  ];
  const right = { align: 'right' as const };
  const center = { align: 'center' as const, colspan: 2 };
  const head = `<tr>
    ${headCell(organization, dict.sn)}
    ${headCell(organization, dict.product)}
    ${headCell(organization, dict.unit)}
    ${columns.map((column) => headCell(organization, column.name, center)).join('')}
    ${withValues ? headCell(organization, dict.value, right) + headCell(organization, dict.valueReceived, right) : ''}
  </tr>
  <tr>
    ${headCell(organization, '', { colspan: 3 })}
    ${columns
      .map(
        () =>
          headCell(organization, dict.sent, right) + headCell(organization, dict.received, right)
      )
      .join('')}
    ${withValues ? headCell(organization, '', { colspan: 2 }) : ''}
  </tr>`;

  const rows = report.products
    .map(
      (product, index) => `<tr>
      ${bodyCell(organization, index, index + 1, right)}
      ${bodyCell(organization, index, product.name)}
      ${bodyCell(organization, index, product.unit ?? '')}
      ${report.stores
        .map(
          (column) =>
            bodyCell(
              organization,
              index,
              formatTransferQuantity(product.store_sent[column.id] ?? 0),
              right
            ) +
            bodyCell(
              organization,
              index,
              formatTransferQuantity(product.store_received[column.id] ?? 0),
              right
            )
        )
        .join('')}
      ${bodyCell(organization, index, formatTransferQuantity(product.total_sent), { align: 'right', bold: true })}
      ${bodyCell(organization, index, formatTransferQuantity(product.total_received), { align: 'right', bold: true })}
      ${
        withValues
          ? bodyCell(organization, index, formatTransferAmount(product.total_value), right) +
            bodyCell(organization, index, formatTransferAmount(product.total_received_value), right)
          : ''
      }
    </tr>`
    )
    .join('');

  const totals = withValues
    ? `<tr>
      ${headCell(organization, dict.total, { align: 'center', colspan: 3 + columns.length * 2 })}
      ${headCell(organization, formatTransferAmount(report.total_value), right)}
      ${headCell(organization, formatTransferAmount(report.total_received_value), right)}
    </tr>`
    : '';

  return reportDocument({
    organization,
    title: dict.title,
    subtitle: [period],
    info,
    body:
      reportTable(flexes, head, rows + totals) + `<div class="note">${esc(dict.pendingNote)}</div>`,
    landscape: true,
  });
}
