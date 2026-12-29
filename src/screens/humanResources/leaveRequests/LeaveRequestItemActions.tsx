import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  leaveRequestsApi,
  type LeaveRequest,
} from '../../../api/modules/humanResources/leaveRequests/services';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import LeaveDirectDecisionForm, { type LeaveDirectDecisionMode } from './LeaveDirectDecisionForm';
import LeaveRequestForm from './LeaveRequestForm';

type Props = {
  leaveRequest: LeaveRequest;
  approvalsCount?: number;
  onNotice: (message: string) => void;
};

const t = dictionary.hr.leaveRequests;
const tips = dictionary.tooltips;

// Port of live-repo LeaveRequestItemAction.
export default function LeaveRequestItemActions({
  leaveRequest,
  approvalsCount = 0,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser, checkOrganizationPermission } = useAuth();
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [decisionMode, setDecisionMode] = useState<LeaveDirectDecisionMode | null>(null);
  const [confirm, setConfirm] = useState<'delete' | 'cancel' | null>(null);

  const hasApprovals = Number(approvalsCount) > 0;
  const canDirectDecide = !leaveRequest.approval_chain_id && leaveRequest.status === 'in_review';
  // Only the creator, and only before anyone acted on it (same as the backend update guard).
  const canEditRequest =
    leaveRequest.status === 'in_review' &&
    !hasApprovals &&
    leaveRequest.created_by === Number(authUser?.user?.id) &&
    checkOrganizationPermission(PERMISSIONS.LEAVE_REQUESTS_CREATE);
  const canDeleteRequest = checkOrganizationPermission(PERMISSIONS.LEAVE_REQUESTS_DELETE);

  const onDone = (message: string) => {
    void queryClient.invalidateQueries({
      queryKey: ['humanResources', authOrganization?.organization.id, 'leaveRequests'],
    });
    onNotice(message);
  };
  const onFail = (error: unknown) =>
    onNotice(getErrorMessage(error, dictionary.hr.profileSectionsCommon.somethingWentWrong));

  const deleteMutation = useMutation({
    mutationFn: () => leaveRequestsApi.remove(leaveRequest.id),
    onSuccess: () => onDone(t.messages.deleted),
    onError: onFail,
  });
  const cancelMutation = useMutation({
    mutationFn: () => leaveRequestsApi.cancel(leaveRequest.id),
    onSuccess: () => onDone(t.messages.cancelled),
    onError: onFail,
  });

  if (hasApprovals) return null;

  return (
    <>
      {canEditRequest ? (
        <>
          <IconButton
            icon="pencil-outline"
            size={20}
            accessibilityLabel={tips.edit}
            onPress={() => setEditOpen(true)}
          />
          {/* WEB-QUIRK kept: direct approve/reject only shows to the request's creator. */}
          {canDirectDecide ? (
            <>
              <IconButton
                icon="check-circle-outline"
                size={20}
                iconColor={palette.success}
                accessibilityLabel={tips.approve}
                onPress={() => setDecisionMode('approve')}
              />
              <IconButton
                icon="close-circle-outline"
                size={20}
                iconColor={palette.error}
                accessibilityLabel={tips.reject}
                onPress={() => setDecisionMode('reject')}
              />
            </>
          ) : null}
          {leaveRequest.status !== 'cancelled' ? (
            <IconButton
              icon="minus-circle-outline"
              size={20}
              iconColor={palette.warning}
              accessibilityLabel={tips.cancel}
              onPress={() => setConfirm('cancel')}
            />
          ) : null}
        </>
      ) : null}
      {canDeleteRequest ? (
        <IconButton
          icon="delete-outline"
          size={20}
          iconColor={palette.error}
          accessibilityLabel={tips.delete}
          onPress={() => setConfirm('delete')}
        />
      ) : null}

      {editOpen ? (
        <LeaveRequestForm
          leaveRequest={leaveRequest}
          onClose={() => setEditOpen(false)}
          onNotice={onNotice}
        />
      ) : null}
      {decisionMode ? (
        <LeaveDirectDecisionForm
          mode={decisionMode}
          leaveRequest={leaveRequest}
          onClose={() => setDecisionMode(null)}
          onNotice={onNotice}
        />
      ) : null}
      <ConfirmDialog
        visible={!!confirm}
        title={
          confirm === 'cancel'
            ? t.messages.confirmCancelTitle
            : dictionary.hr.profileSectionsCommon.confirmDelete
        }
        message={confirm === 'cancel' ? t.messages.cancelConfirm : t.messages.deleteConfirm}
        confirmLabel={confirm === 'cancel' ? tips.cancel : tips.delete}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm === 'cancel') cancelMutation.mutate();
          else deleteMutation.mutate();
          setConfirm(null);
        }}
      />
    </>
  );
}
