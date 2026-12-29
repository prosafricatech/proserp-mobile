// Port of live-repo payrollPeriods/advances/AdvanceTransferListDialogPDF.tsx (react-pdf → HTML for
// the WebView and expo-print), in the HR document house style.
import type { Organization } from '../../../../auth/types';
import { dictionary } from '../../../../i18n';
import { esc } from '../../../../components/documents/documentHtml';
import { hrColors, hrDocument, hrField, hrRow, hrTable, type HrColumn } from '../../hrDocumentHtml';
import { MONTH_KEYS } from '../periodUtils';
import type { AdvanceSheetType } from './AdvanceSheetType';

const t = dictionary.hr.payrollPeriods;

const amount = (value: number) =>
  value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const advanceSheetPeriodLabel = (advanceSheet: AdvanceSheetType) => {
  const monthNo = advanceSheet?.period?.month;
  const monthName = monthNo ? (t.common.months as Record<string, string>)[MONTH_KEYS[monthNo]] : '';
  return monthName ? `${advanceSheet.period.year} - ${monthName}` : '-';
};

export function advanceTransferHtml(organization: Organization, advanceSheet: AdvanceSheetType) {
  const tr = t.advances.transfer;
  const { main, contrast } = hrColors(organization);
  const payrollPeriod = advanceSheetPeriodLabel(advanceSheet);
  const rows = advanceSheet?.rows || [];

  const columns: HrColumn[] = [
    { label: tr.columns.sn, flex: 0.4 },
    { label: tr.columns.empNo, flex: 0.8 },
    { label: tr.columns.employeeName, flex: 1.5 },
    { label: tr.columns.bankName, flex: 1.2 },
    { label: tr.columns.branch },
    { label: tr.columns.bankCode, flex: 0.8 },
    { label: tr.columns.accountNumber, flex: 1.2 },
    { label: tr.columns.accountName, flex: 1.5 },
    { label: tr.columns.advanceAmount, flex: 1.2, right: true },
    { label: tr.columns.status, flex: 0.7 },
  ];

  const body = [
    `<div class="min" style="text-align:right;margin-top:-16px;margin-bottom:16px">${esc(payrollPeriod)}</div>`,
    hrRow([
      hrField(organization, tr.payrollPeriod, [payrollPeriod]),
      hrField(organization, tr.noBankAccount, [
        String(advanceSheet?.employees_without_bank_account ?? 0),
      ]),
      hrField(organization, tr.totalEmployees, [String(advanceSheet?.total_employees ?? 0)]),
      hrField(organization, tr.totalAmount, [amount(advanceSheet?.total_amount ?? 0)]),
    ]),
    hrTable(
      organization,
      columns,
      rows.map((row, index) => [
        String(index + 1),
        row.employee_number || '-',
        row.name || '-',
        row.bank_name || '-',
        row.branch || '-',
        row.bank_code || '-',
        row.account_number || '-',
        row.account_name || '-',
        amount(row.amount || 0),
        row.paid ? t.common.paid : t.common.unpaid,
      ])
    ),
    // Total summary row (web: an empty spacer then two header-styled cells).
    `<div class="row" style="margin-top:10px;margin-bottom:20px"><div style="flex:8.1"></div><div class="th" style="flex:1.2;background:${main};color:${contrast}">${esc(tr.totalAmount)}</div><div class="th" style="flex:1.2;background:${main};color:${contrast};text-align:right">${esc(amount(advanceSheet?.total_amount || 0))}</div></div>`,
  ].join('');

  // Web prints this sheet A4 landscape.
  return hrDocument({
    organization,
    documentTitle: `${tr.docTitle} - ${payrollPeriod}`,
    heading: tr.title,
    body,
    orientation: 'landscape',
    // Web AdvanceTransferListDialogPDF renders <PageFooter />.
    withFooter: true,
  });
}
