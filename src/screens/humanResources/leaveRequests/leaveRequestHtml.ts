import type { LeaveRequest } from '../../../api/modules/humanResources/myHr/leave/services';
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

const t = dictionary.leaveRequests.pdf;

const days = (value?: number | null) => (value != null ? Number(value).toLocaleString() : '—');

// Port of live-repo employees/profile/leaveRequests/LeaveRequestPDF.tsx.
export function leaveRequestHtml(
  data: LeaveRequest,
  organization: Organization,
  employeeName?: string
) {
  const resolvedEmployeeName =
    employeeName ||
    `${data.employee?.first_name ?? ''} ${data.employee?.middle_name ?? ''} ${data.employee?.last_name ?? ''}`.trim() ||
    dictionary.leaveRequests.preview.employeeFallback.replace('{id}', String(data.employee_id));
  const balance = data.leave_balance;
  const approvals = data.approvals || [];

  // One signature line per approval-chain level, like Requisitions.
  const levels = [...(data.approval_chain?.levels || [])].sort(
    (a, b) => Number(a.position_index ?? 0) - Number(b.position_index ?? 0)
  );
  const signatories = levels.length
    ? levels.map((level) =>
        t.signature.replace(
          '{role}',
          level.role?.name || level.label || level.level_name || t.approver
        )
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
      field(t.leaveType, data.leave_type?.name || '—'),
      field(t.status, data.status_label || data.status),
      field(t.printedOn, readableDate(undefined, true)),
    ]),
    hrRow([
      field(t.startDate, readableDate(data.start_date)),
      field(t.endDate, readableDate(data.end_date)),
      field(t.daysRequested, days(data.days_requested)),
      field(t.daysGranted, days(data.days_granted)),
    ]),
    data.reason ? hrRow([field(t.reason, data.reason)]) : '',
    hrTiles(
      organization,
      balance?.has_allocation
        ? [
            { label: t.allocated, value: days(balance.allocated_days) },
            { label: t.used, value: days(balance.used_days) },
            { label: t.carriedForward, value: days(balance.carried_forward_days) },
            { label: t.remaining, value: days(balance.remaining_days) },
          ]
        : []
    ),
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
    documentTitle: `${t.applicationTitle} - ${resolvedEmployeeName}`,
    heading: t.title,
    body,
  });
}
