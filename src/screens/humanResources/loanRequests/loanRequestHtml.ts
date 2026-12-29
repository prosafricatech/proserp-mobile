import type {
  LoanStatement,
  MyHrLoanRequest,
} from '../../../api/modules/humanResources/myHr/loanRequests/services';
import type { Organization } from '../../../auth/types';
import { dictionary } from '../../../i18n';
import { readableDate } from '../../dashboard/format';
import {
  hrDocument,
  hrField,
  hrHeading,
  hrNote,
  hrRow,
  hrSignatures,
  hrTable,
  hrTiles,
} from '../hrDocumentHtml';
import { formatCurrency } from './LoanRequestPreview';

const t = dictionary.loanRequests.pdf;

// LoanStatementPDF money(): always two decimals.
const money = (value?: number | null) =>
  (value != null ? Number(value) : 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

// Port of live-repo humanResources/loanRequests/LoanRequestPDF.tsx.
export function loanRequestHtml(
  data: MyHrLoanRequest,
  organization: Organization,
  employeeName?: string
) {
  const resolvedEmployeeName =
    employeeName ||
    `${data.employee?.first_name ?? ''} ${data.employee?.middle_name ?? ''} ${data.employee?.last_name ?? ''}`.trim() ||
    dictionary.loanRequests.common.employeeFallback.replace('{id}', String(data.employee_id));
  const formatMonths = (count: number | string) => t.months.replace('{count}', String(count));
  const approvals = data.approvals || [];
  const hasDecision = data.amount_approved != null || data.installments_approved != null;
  const levels = [...(data.approval_chain?.levels || [])].sort(
    (a, b) => Number(a.position_index ?? 0) - Number(b.position_index ?? 0)
  );
  const signatories = levels.length
    ? levels.map((level) =>
        t.roleSignature.replace('{role}', level.role?.name || level.label || t.approver)
      )
    : [t.approverSignature];
  const field = (label: string, value: string, flex = 1) =>
    hrField(organization, label, [value], flex);

  const body = [
    hrRow([
      field(
        t.employee,
        `${data.employee?.employee_number ? `${data.employee.employee_number} — ` : ''}${resolvedEmployeeName}`,
        1.5
      ),
      field(t.department, data.department?.name || '—'),
      field(t.status, data.status_label || data.status),
      field(t.printedOn, readableDate(undefined, true)),
    ]),
    hrRow([
      field(t.amountRequested, formatCurrency(data.amount)),
      field(t.installmentsRequested, formatMonths(data.installments)),
      field(t.requestedOn, readableDate(data.requested_at ?? undefined)),
    ]),
    hrTiles(
      organization,
      hasDecision
        ? [
            { label: t.amountApproved, value: formatCurrency(data.amount_approved) },
            {
              label: t.installmentsApproved,
              value:
                data.installments_approved != null ? formatMonths(data.installments_approved) : '—',
            },
            { label: t.installmentAmount, value: formatCurrency(data.installment_amount) },
          ]
        : []
    ),
    data.reason ? hrRow([field(t.reason, data.reason)]) : '',
    hrHeading(t.approvalHistory),
    approvals.length === 0
      ? hrNote(t.noApprovalAction)
      : `<div style="margin-bottom:20px">${hrTable(
          organization,
          [{ label: t.date }, { label: t.by }, { label: t.status }, { label: t.remarks, flex: 2 }],
          approvals.map((approval) => [
            approval.approval_date ? readableDate(approval.approval_date) : '—',
            approval.creator?.name || '—',
            approval.status_label || approval.status || '—',
            approval.remarks || '—',
          ])
        )}</div>`,
    hrSignatures([t.employeeSignature, ...signatories], t.dateLine),
  ].join('');

  return hrDocument({
    organization,
    documentTitle: t.applicationTitle.replace('{name}', resolvedEmployeeName),
    heading: t.applicationForm,
    body,
  });
}

// Port of live-repo humanResources/loanRequests/LoanStatementPDF.tsx.
export function loanStatementHtml(data: LoanStatement, organization: Organization) {
  const { loan, history, projection, summary } = data;
  const employeeName =
    loan.employee_name ||
    dictionary.loanRequests.common.employeeFallback.replace('{id}', String(loan.employee_id));
  const columns = (first: string, second: string) => [
    { label: first },
    { label: second, right: true },
    { label: t.balanceAfter, right: true },
  ];
  const rows = (list: LoanStatement['history']) =>
    list.map((row) => [row.period_label, money(row.amount), money(row.running_balance)]);

  const body = [
    hrRow([
      hrField(
        organization,
        t.employee,
        [
          `${loan.employee_number ? `${loan.employee_number} — ` : ''}${employeeName}`,
          ...(loan.department ? [loan.department] : []),
        ],
        1.5
      ),
      hrField(organization, t.status, [loan.status_label || '—']),
      hrField(organization, t.recovery, [
        (loan.recovery_mode === 'fixed_amount' ? t.perPeriod : t.perPeriodInstallments).replace(
          '{amount}',
          money(loan.installment_amount)
        ),
      ]),
      hrField(organization, t.printedOn, [readableDate(undefined, true)]),
    ]),
    hrTiles(organization, [
      { label: t.amountApproved, value: money(summary.amount_approved) },
      { label: t.recoveredSoFar, value: money(summary.amount_recovered) },
      { label: t.outstandingBalance, value: money(summary.outstanding_balance) },
      {
        label: t.projectedPayoff,
        value: summary.fully_recovered ? t.fullyRecovered : summary.projected_payoff || '—',
      },
    ]),
    hrHeading(t.repaymentHistory),
    history.length === 0
      ? hrNote(t.noPayrollRepayments, '#666666', 14)
      : `<div style="margin-bottom:14px">${hrTable(
          organization,
          columns(t.period, t.amountRecovered),
          rows(history)
        )}</div>`,
    hrHeading(t.recoveryProjection),
    summary.fully_recovered
      ? hrNote(t.loanFullyRecovered, '#15803D', 0)
      : projection.length === 0
        ? hrNote(t.projectionUnavailable, '#666666', 0)
        : `${hrNote(t.estimateOnly, '#666666', 6, 8)}${hrTable(
            organization,
            columns(t.periodProjected, t.expectedDeduction),
            rows(projection),
            'color:#666666;font-style:italic;'
          )}`,
  ].join('');

  return hrDocument({
    organization,
    documentTitle: t.statementTitle.replace('{name}', employeeName),
    heading: t.statement,
    body,
  });
}
