import type {
  Retirement,
  RetirementApproval,
} from '../../../api/modules/processApproval/retirements/services';

export const isTruthyFlag = (value: unknown) =>
  value === true || value === 1 || String(value || '').toLowerCase() === 'true';
const normalize = (value: unknown) => String(value || '').toLowerCase();

// The status checks shared by ImprestRetirementItemAction and
// ImprestRetirementApprovalItemAction.
export function approvalState(
  approval: RetirementApproval | null | undefined,
  retirement: Retirement
) {
  const statusRaw = normalize(approval?.status || retirement.status);
  const statusLabelRaw = normalize(approval?.status_label || retirement.status_label);
  const approvalStatusRaw = normalize(approval?.status);
  const approvalStatusLabelRaw = normalize(approval?.status_label);
  const isFinalApproval = isTruthyFlag(approval?.is_final);

  const isOnHold =
    approvalStatusRaw === 'on hold' ||
    statusLabelRaw.includes('on hold') ||
    approvalStatusLabelRaw.includes('on hold');
  const isRejected =
    approvalStatusRaw === 'rejected' ||
    statusLabelRaw.includes('rejected') ||
    approvalStatusLabelRaw.includes('rejected');
  const isApproved =
    approvalStatusRaw === 'approved' ||
    statusLabelRaw.includes('approved') ||
    approvalStatusLabelRaw.includes('approved') ||
    isFinalApproval;
  const isPendingApproval =
    !isFinalApproval &&
    !isOnHold &&
    !isRejected &&
    !isApproved &&
    statusRaw === 'submitted' &&
    (approvalStatusRaw === 'pending' || !approvalStatusRaw || statusLabelRaw.includes('pending'));

  return { isFinalApproval, isOnHold, isRejected, isApproved, isPendingApproval };
}
