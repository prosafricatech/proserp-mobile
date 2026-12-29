import type { PurchasesReportData } from '../../../api/modules/procurement/reports/services';
import type { Organization } from '../../../auth/types';
import { documentColors } from '../../../components/documents/documentHtml';
import { dictionary } from '../../../i18n';
import { readableDate } from '../../dashboard/format';
import {
  bodyCell,
  headCell,
  infoBlock,
  reportCostCentersToShow,
  reportDocument,
  reportTable,
} from './shared/reportHtml';

const dict = dictionary.procurement.reports.procurementReports.purchasesReport;

// Port of the ReportDocument PDF in live-repo procurement/reports/PurchasesReport.jsx.
export function purchasesReportHtml({
  reportData,
  organization,
  accessibleCostCenters,
  userName,
  baseCurrency,
  landscape,
}: {
  reportData: PurchasesReportData;
  organization: Organization;
  accessibleCostCenters: unknown[];
  userName: string;
  baseCurrency?: { code?: string; symbol?: string } | null;
  // Web prints landscape for users with ACCOUNTS_REPORTS, portrait otherwise.
  landscape: boolean;
}) {
  const { main } = documentColors(organization);
  const costCenters = reportCostCentersToShow(
    reportData.filters.cost_centers,
    accessibleCostCenters
  );
  const suppliers = reportData.filters.suppliers;
  const currency = reportData.filters.currency;
  const foreign = currency?.is_base !== 1;
  const orders = reportData.orders;

  const totalOrderAmount = orders.reduce(
    (total, order) => total + order.amount * order.exchange_rate,
    0
  );
  const totalReceivedAmount = orders.reduce(
    (total, order) => total + order.received_amount * order.exchange_rate,
    0
  );
  const totalBalance = orders.reduce(
    (total, order) => total + (order.amount - order.received_amount) * order.exchange_rate,
    0
  );

  const info = [
    suppliers?.length
      ? infoBlock(dict.suppliers, suppliers.map((s) => s.name).join(', '), main, 2)
      : '',
    currency?.name ? infoBlock(dict.currency, currency.name, main, 2) : '',
    infoBlock(dict.printedBy, userName, main),
    infoBlock(dict.printedOn, readableDate(undefined, true), main),
  ].join('');

  const costCentersRow = costCenters.length
    ? `<div class="row info">${infoBlock(dict.costCenters, costCenters.map((cc) => cc.name).join(', '), main, 2)}</div>`
    : '';

  const code = baseCurrency?.code;
  const flexes = [
    0.35,
    foreign ? 1.4 : 1,
    2,
    2,
    ...(foreign ? [1.5, 1.5, 1.5] : []),
    1.5,
    1.5,
    1.5,
  ];
  const head = `<tr>
    ${headCell(organization, dict.sn)}
    ${headCell(organization, dict.orderDateAndNo)}
    ${headCell(organization, dict.supplier)}
    ${headCell(organization, dict.costCenter)}
    ${
      foreign
        ? headCell(organization, dict.orderAmount) +
          headCell(organization, dict.receivedAmount) +
          headCell(organization, dict.balance)
        : ''
    }
    ${headCell(organization, `${dict.orderAmount} (${code})`)}
    ${headCell(organization, `${dict.receivedAmount} (${code})`)}
    ${headCell(organization, `${dict.balance} (${code})`)}
  </tr>`;

  const rows = orders
    .map((order, index) => {
      const cell = (value: string | number, align: 'left' | 'right' = 'left') =>
        bodyCell(organization, index, value, { align });
      const orderCurrency = order.currency?.code;
      return `<tr>
        ${cell(index + 1, 'right')}
        ${cell(`${readableDate(order.order_date)} ${order.orderNo}`)}
        ${cell(order.stakeholder?.name ?? '')}
        ${cell((order.cost_centers ?? []).map((cc) => cc.name).join(', '))}
        ${
          foreign
            ? cell(`${orderCurrency} ${order.amount?.toLocaleString()}`, 'right') +
              cell(`${orderCurrency} ${order.received_amount?.toLocaleString()}`, 'right') +
              cell(
                `${orderCurrency} ${(order.amount - order.received_amount).toLocaleString()}`,
                'right'
              )
            : ''
        }
        ${cell((order.amount * order.exchange_rate).toLocaleString(), 'right')}
        ${cell((order.received_amount * order.exchange_rate).toLocaleString(), 'right')}
        ${cell(
          (
            order.amount * order.exchange_rate -
            order.received_amount * order.exchange_rate
          ).toLocaleString(),
          'right'
        )}
      </tr>`;
    })
    .join('');

  const symbol = baseCurrency?.symbol;
  const totals = `<tr>
    ${headCell(organization, dict.total, { align: 'center', colspan: foreign ? 7 : 4 })}
    ${headCell(organization, `${symbol} ${totalOrderAmount.toLocaleString()}`, { align: 'right' })}
    ${headCell(organization, `${symbol} ${totalReceivedAmount.toLocaleString()}`, { align: 'right' })}
    ${headCell(organization, `${symbol} ${totalBalance.toLocaleString()}`, { align: 'right' })}
  </tr>`;

  return reportDocument({
    organization,
    title: dict.title,
    subtitle: [
      `${readableDate(reportData.filters.from, true)} - ${readableDate(reportData.filters.to, true)}`,
    ],
    info,
    body: costCentersRow + reportTable(flexes, head, rows + totals),
    landscape,
  });
}
