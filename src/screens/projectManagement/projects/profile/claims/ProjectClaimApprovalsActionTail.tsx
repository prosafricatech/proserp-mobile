import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import { claimsApi } from '../../../../../api/modules/projectManagement/claims/services';
import type { Claim } from '../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import { PERMISSIONS } from '../../../../../constants/permissions';
import { dictionary } from '../../../../../i18n';
import { projectKeys } from '../../../projectQueries';
import { getLatestCurrentApproval } from '../../../shared/currentApprovalCycle';
import { getNextPendingProjectClaimApprovalLevel } from './claimApprovalRules';
import ProjectClaimApprovalDialog from './ProjectClaimApprovalDialog';

const c = dictionary.projectManagement.claims;
const tips = dictionary.tooltips;

type OpenDialog = 'decide' | 'change' | 'undo';

type Props = {
  claim: Claim;
  onNotice: (message: string, isError?: boolean) => void;
};

// Port of live-repo projectManagement/projects/profile/claims/ProjectClaimApprovalsActionTail.tsx:
// the approval actions of a claim row: approve (or return it to the requester), and change or
// undo one's own latest decision. The gates only decide what this screen shows; the backend
// checks every decision again.
export default function ProjectClaimApprovalsActionTail({ claim, onNotice }: Props) {
  const queryClient = useQueryClient();
  const { authUser, authOrganization, hasOrganizationRole, checkOrganizationPermission } =
    useAuth();
  const organizationId = authOrganization?.organization.id;
  const [openDialog, setOpenDialog] = useState<OpenDialog | null>(null);

  const pendingLevel = getNextPendingProjectClaimApprovalLevel(claim);
  const pendingRoleName = pendingLevel?.role?.name || '';
  const normalizedStatus = (claim.status || '').toLowerCase();

  // Who the buttons are for: while a level waits, the holder of its role; with none waiting (on
  // hold, or approved and not invoiced yet), whoever holds the role of the level that made the
  // latest decision, so that someone can still Return it.
  const latestApproval = getLatestCurrentApproval(claim.approvals);
  const latestLevel = claim.approval_chain?.levels?.find(
    (level) => Number(level.id) === Number(latestApproval?.approval_chain_level_id)
  );
  const actingRoleName = (pendingLevel ?? latestLevel)?.role?.name || '';
  const holdsActingRole = !actingRoleName || hasOrganizationRole(actingRoleName);

  const canApproveClaims = checkOrganizationPermission(PERMISSIONS.PROJECT_PAYMENT_CLAIMS_APPROVE);

  // A new Approve / Hold decision at the pending level.
  const canApprove =
    !!claim.approval_chain &&
    !!pendingLevel &&
    (!pendingRoleName || hasOrganizationRole(pendingRoleName)) &&
    normalizedStatus === 'in_review' &&
    canApproveClaims;

  // Send it back to the requester, until an invoice exists.
  const canReturn =
    !!claim.approval_chain &&
    ['in_review', 'approved'].includes(normalizedStatus) &&
    !claim.customer_invoice &&
    canApproveClaims &&
    holdsActingRole;

  // Change or take back one's own latest decision, while it is the latest and nothing was raised
  // from the approval yet.
  const latestDecision = String(latestApproval?.status || '').toLowerCase();
  const holdsLatestLevelRole =
    !latestLevel?.role?.name || hasOrganizationRole(latestLevel.role.name);
  const canChangeOwnDecision =
    !!claim.approval_chain &&
    !!latestApproval &&
    ['approved', 'on hold'].includes(latestDecision) &&
    ['in_review', 'approved'].includes(normalizedStatus) &&
    !claim.customer_invoice &&
    !!authUser?.user?.id &&
    String(latestApproval.created_by) === String(authUser.user.id) &&
    holdsLatestLevelRole &&
    canApproveClaims;

  // ---------- Undo mutation ----------
  const removeDecision = useMutation({
    mutationFn: (id: number) => claimsApi.removeApproval(id),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: projectKeys.claims.all(organizationId) });
      onNotice(data?.message || c.actions.decisionRemoved);
    },
    onError: (error) => onNotice(getErrorMessage(error, c.common.somethingWentWrong), true),
  });

  // Nothing to offer (an open dialog stays until it closes).
  if (!canApprove && !canReturn && !canChangeOwnDecision && !openDialog) return null;

  return (
    <>
      {canApprove ? (
        <IconButton
          icon="clipboard-check-outline"
          accessibilityLabel={tips.approveClaim}
          onPress={() => setOpenDialog('decide')}
        />
      ) : null}
      {canReturn && !canApprove ? (
        <IconButton
          icon="keyboard-return"
          accessibilityLabel={tips.returnToRequester}
          onPress={() => setOpenDialog('decide')}
        />
      ) : null}
      {canChangeOwnDecision ? (
        <IconButton
          icon="pencil-outline"
          accessibilityLabel={tips.changeMyDecision}
          onPress={() => setOpenDialog('change')}
        />
      ) : null}
      {canChangeOwnDecision ? (
        <IconButton
          icon="replay"
          accessibilityLabel={tips.undoMyDecision}
          onPress={() => setOpenDialog('undo')}
        />
      ) : null}

      {openDialog === 'decide' ? (
        <ProjectClaimApprovalDialog
          claim={claim}
          onClose={() => setOpenDialog(null)}
          onNotice={onNotice}
        />
      ) : null}
      {openDialog === 'change' && canChangeOwnDecision ? (
        <ProjectClaimApprovalDialog
          claim={claim}
          approval={latestApproval}
          onClose={() => setOpenDialog(null)}
          onNotice={onNotice}
        />
      ) : null}
      <ConfirmDialog
        visible={openDialog === 'undo'}
        title={c.actions.undoTitle}
        message={c.actions.undoText}
        confirmLabel={c.mobile.yes}
        onCancel={() => setOpenDialog(null)}
        onConfirm={() => {
          setOpenDialog(null);
          if (latestApproval?.id) removeDecision.mutate(latestApproval.id);
        }}
      />
    </>
  );
}
