import type { LeaveRequest } from '../../../api/modules/humanResources/leaveRequests/services';

export type LeaveApprovalDecision = 'approved' | 'rejected' | 'on hold';

// Port of live-repo LeaveApprovalDialog getLeaveApprovalDecision.
export const getLeaveApprovalDecision = (
  approval:
    | {
        status?: string | null;
        label?: string | null;
        status_label?: string | null;
      }
    | undefined
): LeaveApprovalDecision | 'unknown' => {
  const status = String(approval?.status || '').toLowerCase();
  const label = String(approval?.label || approval?.status_label || '').toLowerCase();
  if (status === 'rejected' || label === 'rejected') return 'rejected';
  if (status === 'on hold' || label === 'on hold') return 'on hold';
  if (status === 'approved' || label === 'approved') return 'approved';
  if (status === 'active' && label === 'approved') return 'approved';
  return 'unknown';
};

// The chain level the next decision belongs to (undefined once the chain stopped or ended).
export const getNextPendingLeaveLevel = (leaveRequest: LeaveRequest | undefined) => {
  if (!leaveRequest) return undefined;
  const levels = [...(leaveRequest.approval_chain?.levels || [])].sort(
    (a, b) =>
      Number(a.position_index || (a as { level?: number }).level || 0) -
      Number(b.position_index || (b as { level?: number }).level || 0)
  );
  if (!levels.length) return undefined;
  const latestApproval = leaveRequest.approvals?.[leaveRequest.approvals.length - 1];
  if (!latestApproval) return levels[0];
  if (getLeaveApprovalDecision(latestApproval) !== 'approved') return undefined;
  const latestLevelId = Number(
    latestApproval.chain_level_id || latestApproval.approval_chain_level_id
  );
  if (!latestLevelId) return levels[0];
  const latestLevelIndex = levels.findIndex((level) => Number(level.id) === latestLevelId);
  if (latestLevelIndex < 0) return undefined;
  return levels[latestLevelIndex + 1];
};

export const formatBalancePeriod = (balance: NonNullable<LeaveRequest['leave_balance']>) => {
  const startYear = balance.start_date ? new Date(balance.start_date).getFullYear() : undefined;
  const endYear = balance.end_date ? new Date(balance.end_date).getFullYear() : startYear;
  if (!startYear) return '';
  return startYear !== endYear ? `${startYear} – ${endYear}` : `${startYear}`;
};
