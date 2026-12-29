// The approval-chain helpers of live-repo projectManagement/projects/profile/subcontracts/tabs/
// certificatesTab/CertificateApprovalDialog.tsx (web exports them from the dialog), shared by the
// dialog and CertificateApprovalsActionTail.
import type {
  ApprovalDecision,
  Certificate,
} from '../../../../../../../api/modules/projectManagement/types';
import { getLatestCurrentApproval } from '../../../../../shared/currentApprovalCycle';

export const getCertificateApprovalDecision = (
  approval: { status?: string | null } | null | undefined
): ApprovalDecision | 'unknown' => {
  const status = String(approval?.status || '').toLowerCase();
  if (status === 'rejected') return 'rejected';
  if (status === 'on hold') return 'on hold';
  if (status === 'approved') return 'approved';
  if (status === 'returned') return 'returned';
  return 'unknown';
};

// The chain level whose Approve / Hold decision comes next. Only the current review cycle
// counts: a return superseded by a resubmission starts the chain again from its first level.
// Nothing is pending once the latest decision is not an approval (on hold, rejected, returned).
export const getNextPendingCertificateApprovalLevel = (certificate: Certificate | undefined) => {
  if (!certificate) return undefined;
  const levels = [...(certificate.approval_chain?.levels || [])].sort(
    (a, b) => Number(a.position_index || 0) - Number(b.position_index || 0)
  );
  if (!levels.length) return undefined;

  const latestApproval = getLatestCurrentApproval(certificate.approvals);
  if (!latestApproval) return levels[0];
  if (getCertificateApprovalDecision(latestApproval) !== 'approved') return undefined;

  const latestLevelId = Number(latestApproval.approval_chain_level_id);
  if (!latestLevelId) return levels[0];
  const latestLevelIndex = levels.findIndex((level) => Number(level.id) === latestLevelId);
  if (latestLevelIndex < 0) return undefined;
  return levels[latestLevelIndex + 1];
};
