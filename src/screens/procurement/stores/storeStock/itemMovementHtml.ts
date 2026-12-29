import type { ProductMovementsResponse } from '../../../../api/modules/procurement/stores/stock/services';
import type { Organization } from '../../../../auth/types';
import { readableDate } from '../../../dashboard/format';
import { reportColors, reportCostCentersToShow } from '../shared/reportHelpers';
import {
  bodyCell,
  headCell,
  infoBlock,
  reportDocument,
  reportTable,
  totalCell,
} from '../shared/reportHtml';
import { buildItemMovementRows, fmtAmt, fmtQty } from './itemMovementRows';

type Align = 'left' | 'right';

// Port of the ReportDocument in live-repo storeStock/ItemMovement.jsx (A4 landscape). The
// document text is English on web too.
export function itemMovementHtml({
  movementsData,
  organization,
  accessibleCostCenters,
  userName,
  storeName,
  baseCurrency,
  financePersonnel,
}: {
  movementsData: ProductMovementsResponse;
  organization: Organization;
  accessibleCostCenters?: unknown[];
  userName: string;
  storeName?: string;
  baseCurrency?: { code: string } | null;
  financePersonnel: boolean;
}) {
  const { from, to, cost_centers, product } = movementsData.filters;
  const { main } = reportColors(organization);
  const costCentersToShow = reportCostCentersToShow(cost_centers, accessibleCostCenters);
  const reportPeriod = `${readableDate(from, true)} - ${readableDate(to, true)}`;
  const { tableRows, totalInQty, totalInAmount, totalOutQty, totalOutAmount } =
    buildItemMovementRows(movementsData.movements);

  // ---------- info row ----------
  const info = [
    costCentersToShow.length > 0
      ? infoBlock(
          'Cost Centers',
          costCentersToShow.map((costCenter) => costCenter.name).join(', '),
          main,
          2
        )
      : '',
    infoBlock('Printed By', userName, main),
    financePersonnel ? infoBlock('Currency', baseCurrency?.code ?? '', main) : '',
    infoBlock('Printed On', readableDate(undefined, true), main),
  ].join('');

  // ---------- table ----------
  const head = (label: string, align: Align | 'center' = 'left', colspan = 1) =>
    headCell(organization, label, { align, colspan });
  const subHead = (label: string) => headCell(organization, label, { align: 'right', light: true });
  const total = (value: string, align: Align = 'right', colspan = 1) =>
    totalCell(organization, value, { align, colspan });

  let widths: number[];
  let header: string;
  let body: string;
  let totals: string;

  if (financePersonnel) {
    widths = [10, 10, 15, 5, 7, 8, 5, 7, 8, 5, 10, 10];
    header = [
      '<tr>',
      head('Date'),
      head('Reference'),
      head('Details'),
      head('INWARD', 'center', 3),
      head('OUTWARD', 'center', 3),
      head('BALANCE', 'center', 3),
      '</tr>',
      '<tr>',
      subHead(''),
      subHead(''),
      subHead(''),
      subHead('QNTY'),
      subHead('RATE'),
      subHead('AMOUNT'),
      subHead('QNTY'),
      subHead('RATE'),
      subHead('AMOUNT'),
      subHead('QNTY'),
      subHead('Avg Cost'),
      subHead('AMOUNT'),
      '</tr>',
    ].join('');

    body = tableRows
      .map((row, index) => {
        const cell = (value: string, align: Align = 'right') =>
          bodyCell(organization, index, value, { align });
        const opening = row.isOpeningBalance;
        const outRate =
          row.selling_price !== null ? fmtAmt(row.selling_price) : fmtAmt(row.outRate);
        return [
          '<tr>',
          cell(readableDate(row.date), 'left'),
          cell(row.reference ?? '', 'left'),
          cell(row.description ?? '', 'left'),
          // Inward
          cell(opening ? '-' : fmtQty(row.inQty)),
          cell(opening ? '-' : fmtAmt(row.inRate)),
          cell(opening ? '-' : fmtAmt(row.inAmount)),
          // Outward
          cell(opening ? '-' : fmtQty(row.outQty)),
          cell(opening ? '-' : outRate),
          cell(opening ? '-' : fmtAmt(row.outAmount)),
          // Balance
          cell(fmtQty(row.balanceQty)),
          cell(fmtAmt(row.avgCost)),
          cell(fmtAmt(row.balanceAmount)),
          '</tr>',
        ].join('');
      })
      .join('');

    totals = [
      '<tr>',
      total('TOTAL', 'left', 3),
      total(fmtQty(totalInQty)),
      total(''),
      total(fmtAmt(totalInAmount)),
      total(fmtQty(totalOutQty)),
      total(''),
      total(fmtAmt(totalOutAmount)),
      total(''),
      total(''),
      total(''),
      '</tr>',
    ].join('');
  } else {
    widths = [10, 10, 15, 20, 20, 25];
    header = [
      '<tr>',
      head('Date'),
      head('Reference'),
      head('Details'),
      head('Qty In', 'right'),
      head('Qty Out', 'right'),
      head('Balance', 'right'),
      '</tr>',
    ].join('');

    body = tableRows
      .map((row, index) => {
        const opening = row.isOpeningBalance;
        return [
          '<tr>',
          bodyCell(organization, index, readableDate(row.date)),
          bodyCell(organization, index, row.reference ?? ''),
          bodyCell(organization, index, row.description ?? ''),
          bodyCell(organization, index, opening ? '-' : fmtQty(row.inQty), { align: 'right' }),
          bodyCell(organization, index, opening ? '-' : fmtQty(row.outQty), { align: 'right' }),
          bodyCell(organization, index, fmtQty(row.balanceQty), { align: 'right', bold: true }),
          '</tr>',
        ].join('');
      })
      .join('');

    totals = [
      '<tr>',
      total('TOTAL', 'left', 3),
      total(fmtQty(totalInQty)),
      total(fmtQty(totalOutQty)),
      total(''),
      '</tr>',
    ].join('');
  }

  return reportDocument({
    organization,
    title: 'Inventory Item Movement',
    lines: [
      { text: product.name, style: 'min' },
      { text: storeName ?? '', style: 'mid' },
      { text: reportPeriod, style: 'min' },
    ],
    info,
    body: reportTable(widths, header, body + totals),
    size: 'A4 landscape',
  });
}
