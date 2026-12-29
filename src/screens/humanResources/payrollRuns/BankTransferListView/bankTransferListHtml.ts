import type { SalarySheetType } from '../../../../api/modules/humanResources/payrollRuns/services';
import type { Organization } from '../../../../auth/types';
import { esc } from '../../../../components/documents/documentHtml';
import {
  getLetterhead,
  letterheadBody,
  letterheadCss,
} from '../../../../components/documents/letterhead';
import { dictionary } from '../../../../i18n';
import { hrColors, hrField, hrRow, hrTable } from '../../hrDocumentHtml';
import { money2, runStatusLabel } from '../payrollRunShared';

const t = dictionary.hr.payrollRuns.bankTransfer;
const monthNames = dictionary.hr.payrollRuns.months;

// A4 landscape (web <Page size='A4' orientation='landscape'>), in points.
export const A4_LANDSCAPE = { width: 842, height: 595 };

export const bankTransferPeriod = (bankTransfer: SalarySheetType) => {
  const monthNo = bankTransfer?.run?.period?.month;
  const year = bankTransfer?.run?.period?.year;
  const monthName = monthNo ? monthNames[monthNo - 1] : '';
  return monthName ? `${year} - ${monthName}` : '-';
};

// Port of live-repo payrollRuns/BankTransferListView/BankTransferListDialogPDF.tsx as HTML.
export function bankTransferListHtml(organization: Organization, bankTransfer: SalarySheetType) {
  const { main, contrast } = hrColors(organization);
  const payrollRun = bankTransfer?.run;
  const payrollPeriod = bankTransferPeriod(bankTransfer);
  const costCenter = payrollRun?.cost_center;
  const rows = bankTransfer?.rows || [];
  const zeroPayEmployees = bankTransfer?.zero_pay_employees || [];

  // Web <PdfPage size='A4' orientation='landscape'>: the organization's letterhead; PdfLogo
  // and PageFooter give way to its images.
  const letterhead = getLetterhead(organization, 'A4', 'landscape');
  const logo = letterhead.header
    ? ''
    : organization.logo_path
      ? `<img style="max-width:130px;max-height:70px" src="${esc(organization.logo_path)}" />`
      : `<div class="major">${esc(organization.name)}</div>`;

  const meta = hrRow(
    [
      costCenter ? hrField(organization, t.costCenter, [costCenter.name || '-']) : '',
      hrField(organization, t.payrollPeriod, [payrollPeriod]),
      hrField(organization, t.payrollStatus, [
        runStatusLabel(payrollRun?.status) || payrollRun?.status || '-',
      ]),
      hrField(organization, t.noBankAccount, [
        String(bankTransfer?.employees_without_bank_account ?? 0),
      ]),
      hrField(organization, t.totalEmployees, [String(bankTransfer?.total_employees ?? 0)]),
      hrField(organization, t.netSalary, [money2(bankTransfer?.total_net_salary)]),
    ],
    15
  );

  const mainTable = hrTable(
    organization,
    [
      { label: t.sn, flex: 0.4 },
      { label: t.empNo, flex: 1.2 },
      { label: t.employeeName, flex: 2 },
      { label: t.bankName, flex: 1.5 },
      { label: t.branch, flex: 1.5 },
      { label: t.bankCode, flex: 1.2 },
      { label: t.accountNumber, flex: 1.5 },
      { label: t.accountName, flex: 2 },
      { label: t.netPay, flex: 1.2, right: true },
    ],
    rows.map((row, index) => [
      String(index + 1),
      row.employee_number || '-',
      row.name || '-',
      row.bank_name || '-',
      row.branch || '-',
      row.bank_code || '-',
      row.account_number || '-',
      row.account_name || '-',
      money2(row.net_salary),
    ])
  );

  const totalRow = `<div class="row" style="margin:10px 0 20px">
    <div style="flex:8.1"></div>
    <div class="th" style="flex:1.5;background:${main};color:${contrast}">${esc(t.totalNetPay)}</div>
    <div class="th" style="flex:1.2;background:${main};color:${contrast};text-align:right">${money2(bankTransfer?.total_net_salary)}</div>
  </div>`;

  const zeroPay = zeroPayEmployees.length
    ? `<div style="margin:10px 0 20px">
        <div class="major" style="color:${main};margin-bottom:5px">${esc(t.zeroPayHeader)}</div>
        ${hrTable(
          organization,
          [
            { label: t.sn, flex: 0.5 },
            { label: t.employeeNumber, flex: 2 },
            { label: t.employeeName, flex: 5 },
            { label: t.netPay, flex: 2, right: true },
          ],
          zeroPayEmployees.map((employee, index) => [
            String(index + 1),
            employee.employee_number != null ? String(employee.employee_number) : '-',
            employee.name || '-',
            '0.00',
          ])
        )}
      </div>`
    : '';

  return `<!DOCTYPE html><html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(t.docTitle.replace('{period}', payrollPeriod))}</title>
<style>
  @page { size: A4 landscape; margin: 30px; }
  body { font-family: Helvetica, Arial, sans-serif; color: #000; margin: 0; padding: 12px; }
  .row { display: flex; flex-direction: row; }
  .major { font-size: 12px; padding: 3px; }
  .min { font-size: 8px; padding: 1px; }
  .th { font-size: 10px; font-weight: bold; padding: 4px; }
  .td { font-size: 8px; padding: 2px; }
  ${letterheadCss(letterhead, '30px')}
</style></head><body>${letterheadBody(
    letterhead,
    `
  <div class="row" style="margin-bottom:20px">
    <div style="flex:1;max-width:${organization.logo_path ? 130 : 250}px">${logo}</div>
    <div style="flex:1;text-align:right">
      <div class="major" style="color:${main}">${esc(t.title)}</div>
      <div class="min">${esc(payrollPeriod)}</div>
    </div>
  </div>
  ${meta}
  ${mainTable}
  ${totalRow}
  ${zeroPay}
  ${
    letterhead.footer
      ? ''
      : '<div style="font-size:8px;text-align:center;margin-top:15px">Powered by: proserp.co.tz</div>'
  }
`
  )}</body></html>`;
}
