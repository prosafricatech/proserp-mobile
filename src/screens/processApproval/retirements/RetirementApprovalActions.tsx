import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton } from 'react-native-paper';
import { isAxiosError } from 'axios';
import {
  retirementsApi,
  type Retirement,
  type RetirementApproval,
} from '../../../api/modules/processApproval/retirements/services';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { Loading } from '../../../components/common/ScreenState';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { pendingApprovalCountsKey } from '../pendingApprovals/usePendingApprovalCounts';
import RetirementApprovalForm from './RetirementApprovalForm';
import { approvalState } from './retirementApprovalRules';
import { retirementHtml } from './retirementHtml';

dayjs.extend(isSameOrAfter);

const t = dictionary.retirements.approval;

type Props = {
  retirement: Retirement;
  approval: RetirementApproval;
  approvals: RetirementApproval[];
  isLatestApprovalRow: boolean;
  onNotice: (message: string) => void;
};

// Port of live-repo ImprestRetirementApprovalItemAction.tsx: view, edit, approve next, revoke.
export default function RetirementApprovalActions({
  retirement,
  approval,
  approvals,
  isLatestApprovalRow,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser, checkOrganizationPermission, hasOrganizationRole } =
    useAuth();
  const organization = authOrganization?.organization;
  const organizationId = organization?.id;
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<'view' | 'edit' | 'approve' | null>(null);
  const [confirmRevoke, setConfirmRevoke] = useState(false);

  const approvalId = Number(approval.id || approval.approval_id || 0) || null;

  // The selected approval's own record, loaded when a dialog opens (web's approvalDetails).
  const detailsQuery = useQuery({
    queryKey: ['processApproval', organizationId, 'retirementApproval', approvalId],
    queryFn: () => retirementsApi.showApproval(approvalId as number),
    enabled: !!approvalId && dialog !== null,
  });

  // Web's resolvedRetirement: the retirement seen through the selected approval.
  const resolvedRetirement = useMemo<Retirement>(() => {
    const selected = detailsQuery.data ?? approval;
    return {
      ...retirement,
      status: selected.status || retirement.status,
      status_label: selected.status_label || retirement.status_label,
      latest_approval: selected,
      approval: selected,
      approvals: [selected],
    };
  }, [detailsQuery.data, approval, retirement]);

  const latestRow = approvals.length ? approvals[approvals.length - 1] : null;
  const isCurrentLatestApprovalRow =
    isLatestApprovalRow && (approvals.length === 0 || latestRow?.id === approval.id);
  const { isOnHold, isRejected, isApproved, isPendingApproval } = approvalState(
    approval,
    retirement
  );
  const nextLevel = retirement.next_approval_level;
  const canEditOrDeleteDate =
    checkOrganizationPermission(PERMISSIONS.APPROVAL_BACKDATE) ||
    dayjs(approval.approval_date).isSameOrAfter(dayjs().startOf('day'));
  const isCreator = String(approval.creator?.id ?? '') === String(authUser?.user?.id ?? '-');

  const showApprove =
    Boolean(nextLevel?.id) &&
    hasOrganizationRole(nextLevel?.role?.name ?? '') &&
    String(retirement.status || '').toLowerCase() !== 'suspended' &&
    isCurrentLatestApprovalRow &&
    Number(approval.is_final || 0) === 0 &&
    !isOnHold &&
    !isRejected &&
    (isPendingApproval || isApproved || approvals.length === 0);
  const showEdit =
    canEditOrDeleteDate &&
    isCurrentLatestApprovalRow &&
    isCreator &&
    !(approval.has_orders || approval.has_payments);
  const showRevoke =
    canEditOrDeleteDate &&
    isCurrentLatestApprovalRow &&
    (isCreator || checkOrganizationPermission(PERMISSIONS.IMPREST_RETIREMENT_APPROVALS_DELETE_ANY));

  const revokeMutation = useMutation({
    mutationFn: retirementsApi.revokeApproval,
    onSuccess: async (response) => {
      setConfirmRevoke(false);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['processApproval', organizationId, 'retirements'],
        }),
        queryClient.invalidateQueries({
          queryKey: ['processApproval', organizationId, 'retirement'],
        }),
        queryClient.invalidateQueries({
          queryKey: ['processApproval', organizationId, 'retirementApproval'],
        }),
        queryClient.invalidateQueries({ queryKey: pendingApprovalCountsKey(organizationId) }),
      ]);
      onNotice(response?.message || t.revoked);
    },
    onError: (error) => {
      setConfirmRevoke(false);
      const message = isAxiosError(error)
        ? (error.response?.data as { message?: string } | undefined)?.message
        : undefined;
      onNotice(message || t.revokeFailed);
    },
  });

  const revoke = () => {
    const id =
      approvalId ||
      Number(
        retirement.latest_approval?.id ||
          retirement.approval?.id ||
          latestRow?.id ||
          latestRow?.approval_id ||
          0
      ) ||
      null;
    if (!id) {
      setConfirmRevoke(false);
      onNotice(t.revokeNotFound);
      return;
    }
    revokeMutation.mutate({ approvalId: id, remarks: '' });
  };

  const loading = dialog !== null && detailsQuery.isFetching;

  return (
    <View style={styles.actions}>
      <IconButton
        icon="eye-outline"
        size={20}
        accessibilityLabel={t.view}
        onPress={() => setDialog('view')}
      />
      {showEdit ? (
        <IconButton
          icon="pencil-outline"
          size={20}
          accessibilityLabel={dictionary.retirements.tooltips.edit}
          onPress={() => setDialog('edit')}
        />
      ) : null}
      {showApprove ? (
        <IconButton
          icon="clipboard-check-outline"
          size={20}
          accessibilityLabel={dictionary.retirements.tooltips.approve}
          onPress={() => setDialog('approve')}
        />
      ) : null}
      {showRevoke ? (
        <IconButton
          icon="undo"
          size={20}
          iconColor={palette.error}
          accessibilityLabel={t.revoke}
          onPress={() => setConfirmRevoke(true)}
        />
      ) : null}

      {loading ? <Loading /> : null}
      {!loading && dialog === 'view' && organization ? (
        <DocumentViewer
          title={resolvedRetirement.retirementNo || ''}
          fileName={resolvedRetirement.retirementNo || `retirement-${resolvedRetirement.id}`}
          html={retirementHtml(resolvedRetirement, organization)}
          onDismiss={() => setDialog(null)}
        />
      ) : null}
      {!loading && (dialog === 'edit' || dialog === 'approve') ? (
        <RetirementApprovalForm
          retirement={resolvedRetirement}
          isEdit={dialog === 'edit'}
          onDismiss={() => setDialog(null)}
          onNotice={onNotice}
        />
      ) : null}
      <ConfirmDialog
        visible={confirmRevoke}
        title={t.revokeTitle}
        message={t.revokeMessage.replace('{no}', retirement.retirementNo || '')}
        confirmLabel={t.revoke}
        confirming={revokeMutation.isPending}
        onCancel={() => setConfirmRevoke(false)}
        onConfirm={revoke}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
});
