import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import type {
  HrLoanRequest,
  LoanRequestApproval,
} from '../../../api/modules/humanResources/loanRequests/services';
import { useAuth } from '../../../auth/AuthProvider';
import { dictionary } from '../../../i18n';
import LoanApprovalForm from './LoanApprovalForm';
import { getNextPendingLoanLevel } from './LoanRecoveryFields';
import { getLoanApprovalDecision } from './LoanRequestPreview';

type Props = {
  loanRequest: HrLoanRequest;
  // A history row: web LoanApprovalItemAction. Omitted: web LoanApprovalsActionTail.
  approval?: LoanRequestApproval;
  onNotice: (message: string) => void;
};

// Ports of live-repo LoanApprovalsActionTail and LoanApprovalItemAction. Approving a level is
// authorized purely by holding that level's role (backend rule).
export default function LoanApprovalActions({ loanRequest, approval, onNotice }: Props) {
  const { hasOrganizationRole } = useAuth();
  const [open, setOpen] = useState(false);

  const pendingLevel = getNextPendingLoanLevel(loanRequest);
  const pendingRoleName = pendingLevel?.role?.name || '';
  const roleAllowed = !!pendingLevel && (!pendingRoleName || hasOrganizationRole(pendingRoleName));
  const approvals = loanRequest.approvals || [];
  const latestApproval = approvals[approvals.length - 1];

  const canApprove = approval
    ? latestApproval?.id === approval.id &&
      getLoanApprovalDecision(latestApproval) === 'approved' &&
      roleAllowed
    : roleAllowed &&
      !['approved', 'rejected', 'cancelled'].includes((loanRequest.status || '').toLowerCase());

  if (!canApprove) return null;

  return (
    <>
      <IconButton
        icon="clipboard-check-outline"
        accessibilityLabel={
          approval ? dictionary.tooltips.approve : dictionary.tooltips.approveLoanRequest
        }
        onPress={() => setOpen(true)}
      />
      {open ? (
        <LoanApprovalForm
          loanRequest={loanRequest}
          onClose={() => setOpen(false)}
          onNotice={onNotice}
        />
      ) : null}
    </>
  );
}
