// Port of live-repo projectManagement/projects/profile/subcontracts/tabs/certificatesTab/
// CertificateApprovalsActionTail.tsx: a certificate's approval actions. Approve (record a decision
// at the pending level), Return to the requester (when there is nothing to approve), and Change /
// Undo My Decision on the signed-in user's own latest decision.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import { getErrorMessage } from '../../../../../../../api/client';
import { certificatesApi } from '../../../../../../../api/modules/projectManagement/certificates/services';
import type { Certificate } from '../../../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../../../../components/common/ConfirmDialog';
import { PERMISSIONS } from '../../../../../../../constants/permissions';
import { dictionary } from '../../../../../../../i18n';
import { projectKeys } from '../../../../../projectQueries';
import { getLatestCurrentApproval } from '../../../../../shared/currentApprovalCycle';
import CertificateApprovalDialog from './CertificateApprovalDialog';
import { getNextPendingCertificateApprovalLevel } from './certificateApprovalRules';

const t = dictionary.projectManagement.certificates;
const tips = dictionary.tooltips;

type Props = {
  certificate: Certificate;
  onNotice: (message: string, isError?: boolean) => void;
};

type OpenDialog = 'decide' | 'change' | 'undo';

export default function CertificateApprovalsActionTail({ certificate, onNotice }: Props) {
  const { authOrganization, authUser, hasOrganizationRole, checkOrganizationPermission } =
    useAuth();
  const queryClient = useQueryClient();
  const [openDialog, setOpenDialog] = useState<OpenDialog | null>(null);
  const close = () => setOpenDialog(null);

  const pendingLevel = getNextPendingCertificateApprovalLevel(certificate);
  const pendingRoleName = pendingLevel?.role?.name || '';
  const normalizedStatus = (certificate.status || '').toLowerCase();

  // Who the buttons are for: while a level is waiting, the holder of its role; once none is
  // (on hold, or fully approved and not yet invoiced), whoever holds the role of the level that
  // made the latest decision, or nobody could ever Return it from there.
  const latestApproval = getLatestCurrentApproval(certificate.approvals);
  const latestLevel = certificate.approval_chain?.levels?.find(
    (level) => Number(level.id) === Number(latestApproval?.approval_chain_level_id)
  );
  const actingRoleName = (pendingLevel ?? latestLevel)?.role?.name || '';
  const holdsActingRole = !actingRoleName || hasOrganizationRole(actingRoleName);
  const canApproveCertificates = checkOrganizationPermission(
    PERMISSIONS.PROJECT_SUBCONTRACT_CERTIFICATES_APPROVE
  );

  // A new Approve / Hold / Reject decision at the next pending level. Once the latest decision
  // is 'on hold' or 'returned' there is no next level, and Return is the only way forward.
  const canApprove =
    !!certificate.approval_chain &&
    !!pendingLevel &&
    (!pendingRoleName || hasOrganizationRole(pendingRoleName)) &&
    normalizedStatus === 'in_review' &&
    canApproveCertificates;
  // Send it back to the requester for correction, right up until a bill exists. Offered to the
  // person the decision is currently with (the backend lets any approver return).
  const canReturn =
    !!certificate.approval_chain &&
    ['in_review', 'approved'].includes(normalizedStatus) &&
    !certificate.supplier_invoice &&
    canApproveCertificates &&
    holdsActingRole;
  // Take back or change your own latest decision while it is still the latest one and nothing
  // has been raised from it; the signer must still hold that level's role.
  const latestDecision = String(latestApproval?.status || '').toLowerCase();
  const holdsLatestLevelRole =
    !latestLevel?.role?.name || hasOrganizationRole(latestLevel.role.name);
  const canChangeOwnDecision =
    !!certificate.approval_chain &&
    !!latestApproval &&
    ['approved', 'on hold'].includes(latestDecision) &&
    ['in_review', 'approved'].includes(normalizedStatus) &&
    !certificate.supplier_invoice &&
    !certificate.has_approved_payment_request &&
    !!authUser?.user?.id &&
    String(latestApproval.created_by) === String(authUser.user.id) &&
    holdsLatestLevelRole &&
    canApproveCertificates;

  // ---------- undo my decision (web removeDecision) ----------
  const removeDecisionMutation = useMutation({
    mutationFn: (id: number) => certificatesApi.removeApproval(id),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({
        queryKey: projectKeys.certificates.all(authOrganization?.organization.id),
      });
      onNotice(data?.message || t.decisionRemoved);
    },
    onError: (error) => onNotice(getErrorMessage(error, t.somethingWentWrong), true),
  });

  return (
    <>
      {canApprove ? (
        <IconButton
          icon="clipboard-check-outline"
          size={20}
          accessibilityLabel={tips.approveCertificate}
          onPress={() => setOpenDialog('decide')}
        />
      ) : null}
      {canReturn && !canApprove ? (
        <IconButton
          icon="keyboard-return"
          size={20}
          accessibilityLabel={tips.returnToRequester}
          onPress={() => setOpenDialog('decide')}
        />
      ) : null}
      {canChangeOwnDecision ? (
        <>
          <IconButton
            icon="square-edit-outline"
            size={20}
            accessibilityLabel={tips.changeMyDecision}
            onPress={() => setOpenDialog('change')}
          />
          <IconButton
            icon="replay"
            size={20}
            accessibilityLabel={tips.undoMyDecision}
            disabled={removeDecisionMutation.isPending}
            onPress={() => setOpenDialog('undo')}
          />
        </>
      ) : null}

      {openDialog === 'decide' ? (
        <CertificateApprovalDialog certificate={certificate} onClose={close} onNotice={onNotice} />
      ) : null}

      {openDialog === 'change' && canChangeOwnDecision ? (
        <CertificateApprovalDialog
          certificate={certificate}
          approval={latestApproval}
          onClose={close}
          onNotice={onNotice}
        />
      ) : null}

      {openDialog === 'undo' ? (
        <ConfirmDialog
          visible
          title={t.undoMyDecision}
          message={t.undoConfirm}
          confirmLabel={t.mobile.yes}
          onCancel={close}
          onConfirm={() => {
            close();
            if (latestApproval?.id) removeDecisionMutation.mutate(latestApproval.id);
          }}
        />
      ) : null}
    </>
  );
}
