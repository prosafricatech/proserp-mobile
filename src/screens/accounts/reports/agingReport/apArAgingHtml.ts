import type {
  AgingBuckets,
  AgingGroup,
  ApArAgingData,
} from '../../../../api/modules/accounts/financialReports/otherReportsTypes';
import type { Organization } from '../../../../auth/types';
import { dictionary, format } from '../../../../i18n';
import { readableDate } from '../../../dashboard/format';
import { negligibleFixed2 } from '../../../pos/reports/shared/amounts';
import {
  documentColors,
  infoBlock,
  infoRow,
  posReportDocument,
  table,
  td,
  th,
} from '../../../pos/reports/shared/posReportHtml';
import { agingBucketColumns } from './pruneZeroAgingRows';

const t = dictionary.accounts.reports;

type FlatRow = {
  name: string;
  buckets?: AgingBuckets;
  total?: number;
  level: number;
  isGroup: boolean;
};

// Flattens the grouped aging tree into indented rows, group rows first then that group's own
// subgroups and ledgers (same shape the Debtors/Creditors PDF uses).
const flattenAgingTree = (
  group: AgingGroup | null | undefined,
  level: number,
  rows: FlatRow[] = []
) => {
  if (!group) return rows;
  rows.push({ name: group.name, buckets: group.buckets, total: group.total, level, isGroup: true });
  (group.children || []).forEach((child) => flattenAgingTree(child, level + 1, rows));
  (group.ledgers || []).forEach((ledger) =>
    rows.push({
      name: ledger.name,
      buckets: ledger.buckets,
      total: ledger.total,
      level: level + 1,
      isGroup: false,
    })
  );
  return rows;
};

// Port of live-repo accounts/reports/agingReport/ApArAgingPDF.tsx (A4 landscape).
export function apArAgingHtml({
  reportData,
  organization,
  printedBy,
}: {
  reportData: ApArAgingData;
  organization: Organization;
  printedBy?: string;
}) {
  const { light } = documentColors(organization);
  const bucketColumns = agingBucketColumns();
  const reportTitle =
    reportData.filters?.type === 'receivable'
      ? t.agingReport.receivableReport
      : t.agingReport.payableReport;
  const reportPeriod = format(t.agingReport.asAtDate, {
    date: readableDate(reportData.filters?.as_at, true),
  });
  const rows = flattenAgingTree(reportData.group, 0);
  const costCenters = reportData.filters?.cost_centers ?? [];

  const info = infoRow(
    [
      ...(costCenters.length > 0
        ? [
            infoBlock(
              organization,
              t.common.costCenters,
              costCenters.map((costCenter) => costCenter.name).join(', '),
              2
            ),
          ]
        : []),
      infoBlock(organization, t.common.printedBy, printedBy || ''),
      infoBlock(organization, t.common.printedOn, readableDate(undefined, true)),
    ],
    10
  );

  const head = `<tr>${th(organization, t.agingReport.name)}${bucketColumns
    .map((column) => th(organization, column.label, { align: 'right' }))
    .join('')}${th(organization, t.common.total, { align: 'right' })}</tr>`;

  const body =
    rows
      .map((row, index) => {
        const background = row.isGroup ? light : index % 2 === 0 ? '#FFFFFF' : light;
        const cell = { background, bold: row.isGroup };
        return `<tr>${td(row.name, {
          ...cell,
          style: `padding-left:${4 + row.level * 10}px`,
        })}${bucketColumns
          .map((column) =>
            td(negligibleFixed2(row.buckets?.[column.key]), { ...cell, align: 'right' })
          )
          .join('')}${td(negligibleFixed2(row.total), { ...cell, align: 'right' })}</tr>`;
      })
      .join('') +
    `<tr>${th(organization, t.common.total, { style: 'padding-left:10px' })}${bucketColumns
      .map((column) =>
        th(organization, negligibleFixed2(reportData.totals?.[column.key]), {
          align: 'right',
          style: 'font-size:9px',
        })
      )
      .join('')}${th(organization, negligibleFixed2(reportData.grand_total), {
      align: 'right',
      style: 'font-size:9px',
    })}</tr>`;

  return posReportDocument({
    organization,
    title: reportTitle,
    subtitle: [reportPeriod],
    landscape: true,
    body: `<div style="margin-top:10px">${info}</div><div style="min-height:230px">${table(
      [3.5, ...bucketColumns.map(() => 1.4), 1.5],
      head,
      body
    )}</div>`,
  });
}
