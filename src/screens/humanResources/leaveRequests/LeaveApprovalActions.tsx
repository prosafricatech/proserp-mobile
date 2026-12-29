import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import type {
  LeaveRequest,
  LeaveRequestApproval,
} from '../../../api/modules/humanResources/leaveRequests/services';
import { useAuth } from '../../../auth/AuthProvider';
import { dictionary } from '../../../i18n';
import LeaveApprovalDialog from './LeaveApprovalDialog';
import { getNextPendingLeaveLevel } from './leaveApproval';

type Props = {
  leaveRequest: LeaveRequest;
  // The latest approval row; omitted for the very first decision (web LeaveApprovalsActionTail).
  approval?: LeaveRequestApproval;
  onNotice: (message: string) => void;
};

// Ports of live-repo LeaveApprovalsActionTail (no approvals yet) and LeaveApprovalItemAction
// (on the latest approval row): approve the next level, or edit your own latest decision.
// WEB-QUIRK kept: web defines a delete-approval handler but never shows its button.
export default function LeaveApprovalActions({ leaveRequest, approval, onNotice }: Props) {
  const { authUser, hasOrganizationRole } = useAuth();
  const [dialog, setDialog] = useState<'approve' | 'edit' | null>(null);

  const pendingLevel = getNextPendingLeaveLevel(leaveRequest);
  const pendingRoleName = pendingLevel?.role?.name || '';
  const normalizedStatus = (leaveRequest.status || '').toLowerCase();
  const canApprove =
    !!pendingLevel &&
    (!pendingRoleName || hasOrganizationRole(pendingRoleName)) &&
    (approval ? true : !['approved', 'rejected', 'cancelled'].includes(normalizedStatus));
  const canEdit = !!approval && approval.creator?.id === authUser?.user?.id;

  return (
    <>
      {canApprove ? (
        <IconButton
          icon="clipboard-check-outline"
          accessibilityLabel={
            approval ? dictionary.tooltips.approve : dictionary.tooltips.approveLeaveRequest
          }
          onPress={() => setDialog('approve')}
        />
      ) : null}
      {canEdit ? (
        <IconButton
          icon="pencil-outline"
          accessibilityLabel={dictionary.tooltips.edit}
          onPress={() => setDialog('edit')}
        />
      ) : null}
      {dialog ? (
        <LeaveApprovalDialog
          isEditMode={dialog === 'edit'}
          leaveRequest={leaveRequest}
          approval={dialog === 'edit' ? approval : undefined}
          onClose={() => setDialog(null)}
          onNotice={onNotice}
        />
      ) : null}
    </>
  );
}
