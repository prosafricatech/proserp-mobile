import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton } from 'react-native-paper';
import type { PayrollPeriod } from '../../../api/modules/humanResources/payrollPeriods/types';
import { payrollRunsApi } from '../../../api/modules/humanResources/payrollRuns/services';
import type { PayrollRun } from '../../../api/modules/humanResources/payrollRuns/types';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import PayrollApprovalDialog, {
  getNextPendingPayrollLevel,
  getPayrollApprovalDecision,
  type PayrollRunApproval,
} from './PayrollApprovalDialog';
import { payrollRunKeys, useOrganizationId } from './payrollRunShared';

const t = dictionary.hr.payrollRuns.approvalItem;
const tips = dictionary.tooltips;

type Props = {
  payrollRun: PayrollRun;
  approval: PayrollRunApproval;
  approvals: PayrollRunApproval[];
  selectedPayrollPeriod?: PayrollPeriod | null;
  onNotice: (message: string) => void;
};

// Port of live-repo humanResources/payrollRuns/PayrollApprovalItemAction.tsx: next-level
// approve, edit and delete on the latest approval.
export default function PayrollApprovalItemAction({
  payrollRun,
  approval,
  approvals,
  selectedPayrollPeriod,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();
  const { authUser, hasOrganizationRole } = useAuth();
  const [openDialog, setOpenDialog] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const latestApproval = approvals[approvals.length - 1];
  const latestApprovalDecision = getPayrollApprovalDecision(latestApproval);
  const pendingLevel = getNextPendingPayrollLevel(payrollRun);
  const pendingRoleName = pendingLevel?.role?.name || '';
  const isLatestApproval = approvals[approvals.length - 1]?.id === approval?.id;
  const runStatus = (payrollRun?.status || '').toLowerCase();

  // ---- Delete ----
  const { mutate: deleteApproval, isPending: isDeleting } = useMutation({
    mutationFn: (id: number) => payrollRunsApi.deleteApproval(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: payrollRunKeys.detail(orgId, payrollRun.id) });
      queryClient.invalidateQueries({ queryKey: payrollRunKeys.list(orgId) });
    },
    // WEB-QUIRK kept: web shows no message on delete success or failure.
    onError: () => {},
  });

  const isOwnLatest =
    isLatestApproval && Number(approval?.creator?.id) === Number(authUser?.user?.id);
  const canEdit = isOwnLatest;
  const canDelete = isOwnLatest;
  const canNextApprove =
    isLatestApproval &&
    runStatus !== 'approved' &&
    latestApprovalDecision === 'approved' &&
    !!pendingLevel &&
    (!pendingRoleName || hasOrganizationRole(pendingRoleName));

  return (
    <>
      {openDialog ? (
        <PayrollApprovalDialog
          isEditMode={isEditMode}
          payrollRun={payrollRun}
          approval={approval}
          onClose={() => {
            setOpenDialog(false);
            setIsEditMode(false);
          }}
          selectedPayrollPeriod={selectedPayrollPeriod}
          onNotice={onNotice}
        />
      ) : null}
      <View style={styles.row}>
        {canNextApprove ? (
          <IconButton
            icon="clipboard-check-outline"
            size={20}
            accessibilityLabel={tips.approve}
            onPress={() => {
              setIsEditMode(false);
              setOpenDialog(true);
            }}
          />
        ) : null}
        {canEdit ? (
          <IconButton
            icon="pencil-outline"
            size={20}
            accessibilityLabel={tips.edit}
            onPress={() => {
              setIsEditMode(true);
              setOpenDialog(true);
            }}
          />
        ) : null}
        {canDelete ? (
          <IconButton
            icon="delete-outline"
            size={20}
            iconColor={palette.error}
            accessibilityLabel={tips.delete}
            disabled={isDeleting}
            onPress={() => setConfirmDelete(true)}
          />
        ) : null}
      </View>
      <ConfirmDialog
        visible={confirmDelete}
        title={t.confirmDeleteTitle}
        message={t.confirmDeleteContent}
        confirmLabel={dictionary.dashboard.yes}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          if (approval.id) deleteApproval(approval.id);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'flex-end' },
});
