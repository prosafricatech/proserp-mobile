import type { StaffLoansResponse } from '../../../../api/modules/humanResources/reports/services';
import type { Organization } from '../../../../auth/types';
import { dictionary } from '../../../../i18n';
import { readableDate } from '../../../dashboard/format';
import { hrDocument, hrField, hrRow, hrTable } from '../../hrDocumentHtml';
import { totalsRowHtml } from '../leaveBalances/leaveBalancesReportHtml';

const t = dictionary.hr.reports;

// A4 landscape in points, for expo-print (web <Page size='A4' orientation='landscape'>).
export const STAFF_LOANS_PRINT_SIZE = { width: 842, height: 595 };

// StaffLoanReportDocument formatNumber(): two decimals, device locale.
const formatNumber = (value: number | string | null | undefined) =>
  Number(value ?? 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

// Port of live-repo reports/staffLoans/StaffLoanReportDocument.tsx.
export function staffLoanReportHtml({
  data,
  organization,
  filtersLabel,
}: {
  data: StaffLoansResponse;
  organization: Organization;
  filtersLabel: string;
}) {
  const rows = data?.rows ?? [];
  const totals = data?.totals;

  const columns = [
    { label: t.common.employeeNo, flex: 1.1 },
    { label: t.common.name, flex: 1.6 },
    { label: t.common.department, flex: 1.3 },
    { label: t.common.status, flex: 1.1 },
    { label: t.staffLoans.columns.requested, flex: 1 },
    { label: t.staffLoans.columns.approved, flex: 1, right: true },
    { label: t.staffLoans.columns.installment, flex: 1, right: true },
    { label: t.staffLoans.columns.disbursed, flex: 0.8 },
    { label: t.staffLoans.columns.recovered, flex: 1, right: true },
    { label: t.staffLoans.columns.outstanding, flex: 1, right: true },
  ];

  const body = [
    hrRow(
      [
        hrField(organization, t.common.filters, [filtersLabel], 2),
        hrField(organization, t.common.printedOn, [readableDate(undefined, true)], 1),
      ],
      12
    ),
    // Web centres the Disbursed column; the shared table helper aligns left or right only.
    hrTable(
      organization,
      columns,
      rows.map((row) => [
        row.employee_number,
        row.employee_name,
        row.department || '-',
        row.status_label,
        row.requested_at || '-',
        formatNumber(row.amount_approved),
        formatNumber(row.installment_amount),
        row.disbursed ? t.common.yes : t.common.no,
        formatNumber(row.amount_recovered),
        formatNumber(row.outstanding_balance),
      ])
    ),
    totals
      ? totalsRowHtml(organization, [
          {
            text: t.common.totalWithCount.replace('{count}', String(totals.count)),
            flex: 6.9,
          },
          { text: formatNumber(totals.amount_approved), flex: 1, right: true },
          { text: '', flex: 1.8 },
          { text: formatNumber(totals.amount_recovered), flex: 1, right: true },
          { text: formatNumber(totals.outstanding_balance), flex: 1, right: true },
        ])
      : '',
  ].join('');

  return hrDocument({
    organization,
    documentTitle: t.staffLoans.pdfTitle,
    heading: t.staffLoans.pdfTitle,
    body,
    orientation: 'landscape',
  });
}
