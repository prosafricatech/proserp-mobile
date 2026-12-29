import type { LeaveBalancesResponse } from '../../../../api/modules/humanResources/reports/services';
import type { Organization } from '../../../../auth/types';
import { esc } from '../../../../components/documents/documentHtml';
import { dictionary } from '../../../../i18n';
import { readableDate } from '../../../dashboard/format';
import { hrColors, hrDocument, hrField, hrRow, hrTable } from '../../hrDocumentHtml';

const t = dictionary.hr.reports;

// LeaveBalancesReportDocument formatNumber(): whole numbers, device locale.
const formatNumber = (value: number | string | null | undefined) =>
  Number(value ?? 0).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });

// The bold header-coloured totals row web draws under the table.
export const totalsRowHtml = (
  organization: Organization,
  cells: { text: string; flex: number; right?: boolean }[]
) => {
  const { main, contrast } = hrColors(organization);
  return `<div class="row">${cells
    .map(
      (cell) =>
        `<div class="th" style="flex:${cell.flex};background:${main};color:${contrast};${cell.right ? 'text-align:right' : ''}">${esc(cell.text)}</div>`
    )
    .join('')}</div>`;
};

// Port of live-repo reports/leaveBalances/LeaveBalancesReportDocument.tsx.
export function leaveBalancesReportHtml({
  data,
  organization,
  filtersLabel,
}: {
  data: LeaveBalancesResponse;
  organization: Organization;
  filtersLabel: string;
}) {
  const rows = data?.rows ?? [];
  const totals = data?.totals;

  const columns = [
    { label: t.common.employeeNo, flex: 1.2 },
    { label: t.common.name, flex: 2 },
    { label: t.common.department, flex: 1.5 },
    { label: t.common.leaveType, flex: 1.5 },
    { label: t.leaveBalances.columns.allocated, flex: 1, right: true },
    { label: t.leaveBalances.columns.used, flex: 1, right: true },
    { label: t.leaveBalances.columns.remaining, flex: 1, right: true },
  ];

  const body = [
    hrRow(
      [
        hrField(organization, t.common.year, [String(data?.year ?? '')], 1),
        hrField(organization, t.common.filters, [filtersLabel], 2),
        hrField(organization, t.common.printedOn, [readableDate(undefined, true)], 1),
      ],
      12
    ),
    hrTable(
      organization,
      columns,
      rows.map((row) => [
        row.employee_number,
        row.employee_name,
        row.department || '-',
        row.leave_type || '-',
        formatNumber(row.allocated_days),
        formatNumber(row.used_days),
        formatNumber(row.remaining_days),
      ])
    ),
    totals
      ? totalsRowHtml(organization, [
          {
            text: t.common.totalWithCount.replace('{count}', String(totals.count)),
            flex: 6.2,
          },
          { text: formatNumber(totals.allocated_days), flex: 1, right: true },
          { text: formatNumber(totals.used_days), flex: 1, right: true },
          { text: formatNumber(totals.remaining_days), flex: 1, right: true },
        ])
      : '',
  ].join('');

  return hrDocument({
    organization,
    documentTitle: `${t.leaveBalances.title} ${data?.year ?? ''}`,
    heading: t.leaveBalances.title,
    body,
  });
}
