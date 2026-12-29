// Port of the approval helpers live-repo exports from
// projectManagement/projects/profile/claims/ProjectClaimApprovalDialog.tsx
// (getProjectClaimApprovalDecision and getNextPendingProjectClaimApprovalLevel), shared by the
// approvals tail and the approval dialog.
import type {
  ApprovalChainLevel,
  Claim,
  DocumentApproval,
} from '../../../../../api/modules/projectManagement/types';
import { getLatestCurrentApproval } from '../../../shared/currentApprovalCycle';

export type ProjectClaimApprovalDecision = 'approved' | 'rejected' | 'on hold' | 'returned';

export const getProjectClaimApprovalDecision = (
  approval: Pick<DocumentApproval, 'status'> | null | undefined
): ProjectClaimApprovalDecision | 'unknown' => {
  const status = String(approval?.status || '').toLowerCase();

  if (status === 'rejected') return 'rejected';
  if (status === 'on hold') return 'on hold';
  if (status === 'approved') return 'approved';
  if (status === 'returned') return 'returned';

  return 'unknown';
};

// The chain level whose decision is awaited: the first level, or the one after the latest
// approval of the current review cycle. None once the latest decision is a hold or a return.
export const getNextPendingProjectClaimApprovalLevel = (
  claim: Claim | undefined
): ApprovalChainLevel | undefined => {
  if (!claim) return undefined;

  const levels = [...(claim.approval_chain?.levels || [])].sort(
    (a, b) => Number(a.position_index || 0) - Number(b.position_index || 0)
  );

  if (!levels.length) return undefined;

  // Only the current review cycle counts - a return that's been superseded by a resubmit means
  // the chain starts again from its first level.
  const latestApproval = getLatestCurrentApproval(claim.approvals);
  if (!latestApproval) return levels[0];

  if (getProjectClaimApprovalDecision(latestApproval) !== 'approved') return undefined;

  const latestLevelId = Number(latestApproval.approval_chain_level_id);

  if (!latestLevelId) return levels[0];

  const latestLevelIndex = levels.findIndex((level) => Number(level.id) === latestLevelId);

  if (latestLevelIndex < 0) return undefined;

  return levels[latestLevelIndex + 1];
};
