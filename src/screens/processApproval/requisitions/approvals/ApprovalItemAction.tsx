import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Modal, Portal } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import {
  requisitionsApi,
  type Requisition,
  type RequisitionApproval,
} from '../../../../api/modules/processApproval/requisitions/services';
import { useAuth } from '../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { Loading } from '../../../../components/common/ScreenState';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { pendingApprovalCountsKey } from '../../pendingApprovals/usePendingApprovalCounts';
import ApprovalForm from './ApprovalForm';
import { ApprovalDocumentActions } from '../documents/RequisitionDocumentActions';

dayjs.extend(isSameOrAfter);

const t = dictionary.processApproval.form;

type Props = {
  requisition: Requisition;
  approval: RequisitionApproval;
  approvals: RequisitionApproval[];
  onNotice: (message: string) => void;
  // Web's hideOtherActions (Approved Requisitions): only View and attachments.
  hideOtherActions?: boolean;
};

// Port of live-repo ApprovalItemAction.tsx: View (approval document + PDF), the requisition's
// attachments (read-only), Edit, next Approve and Delete.
export default function ApprovalItemAction({
  requisition,
  approval,
  approvals,
  onNotice,
  hideOtherActions = false,
}: Props) {
  const { palette } = useAppTheme();
  const { authUser, authOrganization, checkOrganizationPermission, hasOrganizationRole } =
    useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<'edit' | 'approve' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [viewing, setViewing] = useState(false);
  // DocumentDialog loads the approval only once it is opened.
  const detailsQuery = useQuery({
    queryKey: ['processApproval', organizationId, 'approvalDetails', approval.id],
    queryFn: () => requisitionsApi.approvalDetails(approval.id),
    enabled: viewing,
  });

  const deleteMutation = useMutation({
    mutationFn: () => requisitionsApi.removeApproval(approval.id),
    onSuccess: (data) => {
      setConfirmDelete(false);
      void queryClient.invalidateQueries({
        queryKey: ['processApproval', organizationId, 'requisitions'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['processApproval', organizationId, 'requisition'],
      });
      void queryClient.invalidateQueries({ queryKey: pendingApprovalCountsKey(organizationId) });
      onNotice(data?.message ?? dictionary.processApproval.deleted);
    },
    onError: (error) => {
      setConfirmDelete(false);
      onNotice(getErrorMessage(error, dictionary.processApproval.failed));
    },
  });

  const isLatest = approvals[approvals.length - 1]?.id === approval.id;
  const isMine = String(approval.creator?.id) === String(authUser?.user?.id);
  const dateAllowed =
    checkOrganizationPermission(PERMISSIONS.APPROVAL_BACKDATE) ||
    dayjs(approval.approval_date).isSameOrAfter(dayjs().startOf('day'));
  const settled = !!(approval.has_orders || approval.has_payments);
  const status = approval.status?.toLowerCase();

  const canEdit =
    !hideOtherActions && dateAllowed && !approval.is_superseded && isLatest && isMine && !settled;
  const canApproveNext =
    !hideOtherActions &&
    !approval.is_superseded &&
    hasOrganizationRole(requisition.next_approval_level?.role?.name ?? '') &&
    status !== 'on hold' &&
    status !== 'rejected' &&
    approval.is_final === 0 &&
    isLatest;
  const canDelete =
    !hideOtherActions &&
    dateAllowed &&
    !approval.is_superseded &&
    isLatest &&
    (isMine || checkOrganizationPermission(PERMISSIONS.REQUISITIONS_APPROVALS_DELETE_ANY)) &&
    !settled;

  return (
    <View style={styles.row}>
      <ApprovalDocumentActions
        requisition={requisition}
        approval={approval}
        details={detailsQuery.data}
        viewing={viewing}
        onView={() => setViewing(true)}
        onCloseView={() => setViewing(false)}
      />
      {canEdit ? (
        <IconButton
          icon="pencil-outline"
          size={20}
          accessibilityLabel={t.approvalExtra.editApproval}
          onPress={() => setMode('edit')}
        />
      ) : null}
      {canApproveNext ? (
        <IconButton
          icon="clipboard-check-outline"
          size={20}
          iconColor={palette.primary}
          accessibilityLabel={t.approval.approve}
          onPress={() => setMode('approve')}
        />
      ) : null}
      {canDelete ? (
        <IconButton
          icon="delete-outline"
          size={20}
          iconColor={palette.error}
          accessibilityLabel={t.approvalExtra.deleteApproval}
          onPress={() => setConfirmDelete(true)}
        />
      ) : null}

      {mode ? (
        <ApprovalFromDetails
          requisition={requisition}
          approvalId={approval.id}
          isEdit={mode === 'edit'}
          onDismiss={() => setMode(null)}
          onNotice={onNotice}
        />
      ) : null}
      <ConfirmDialog
        visible={confirmDelete}
        title={t.approvalExtra.deleteApprovalTitle}
        message={t.approvalExtra.deleteApprovalMessage}
        confirming={deleteMutation.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => deleteMutation.mutate()}
      />
    </View>
  );
}

// EditApproval / NextApproval: both start from the saved approval's own lines.
function ApprovalFromDetails({
  requisition,
  approvalId,
  isEdit,
  onDismiss,
  onNotice,
}: {
  requisition: Requisition;
  approvalId: number;
  isEdit: boolean;
  onDismiss: () => void;
  onNotice: (message: string) => void;
}) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const query = useQuery({
    queryKey: ['processApproval', authOrganization?.organization.id, 'approvalDetails', approvalId],
    queryFn: () => requisitionsApi.approvalDetails(approvalId),
  });

  if (query.isFetching || !query.data) {
    return (
      <Portal>
        <Modal
          visible
          onDismiss={onDismiss}
          contentContainerStyle={[styles.loading, { backgroundColor: palette.paper }]}
        >
          <Loading />
        </Modal>
      </Portal>
    );
  }
  return (
    <ApprovalForm
      requisition={requisition}
      approval={query.data}
      isEdit={isEdit}
      onDismiss={onDismiss}
      onNotice={onNotice}
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'flex-end' },
  loading: { margin: 32, borderRadius: 16, padding: 24, minHeight: 120 },
});
