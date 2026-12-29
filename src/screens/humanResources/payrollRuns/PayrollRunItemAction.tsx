import { useMutation } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, ProgressBar, SegmentedButtons, Text, TextInput } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  payrollRunsApi,
  type ApprovalDecision,
} from '../../../api/modules/humanResources/payrollRuns/services';
import type { PayrollRun } from '../../../api/modules/humanResources/payrollRuns/types';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import HrDecisionDialog from '../HrDecisionDialog';
import PayEmployeesDialog from './PayEmployeesDialog';
import PayPayablesDialog from './PayPayablesDialog';
import {
  buildSalarySheet,
  periodFromRun,
  useInvalidatePayrollRun,
  useNotice,
} from './payrollRunShared';
import RunSalarySheet, { type SalarySheetData } from './RunSalarySheet';

const common = dictionary.hr.payrollRuns;
const t = common.itemAction;
const tips = dictionary.tooltips;

// The approval chain level still waiting for a decision (first level not yet approved).
const getPendingPayrollLevel = (payrollRun: PayrollRun) => {
  const levels = payrollRun?.approval_chain?.levels || [];
  const approvedLevelIds = new Set(
    (payrollRun.approvals || [])
      .filter((approval) => approval.status === 'approved')
      .map((approval) => Number(approval.chain_level_id || approval.approval_chain_level_id))
  );
  return levels.find((level) => !approvedLevelIds.has(Number(level.id))) || levels[0];
};

type Confirm = 'approve' | 'delete' | 'withdraw';

type Props = {
  payrollRun: PayrollRun;
  isFromPayrollPeriodsList?: boolean;
};

// Port of live-repo humanResources/payrollRuns/PayrollRunItemAction.tsx — the compact action
// row a run gets inside the payroll period's Runs tab.
// Mobile: web's submit / finalize / post-transactions handlers in this component have no
// button that triggers them, so those unreachable dialogs are not ported.
export default function PayrollRunItemAction({
  payrollRun,
  isFromPayrollPeriodsList = false,
}: Props) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const invalidate = useInvalidatePayrollRun();
  const { notify, noticeNode } = useNotice();
  const canPayApprovedPayroll = checkOrganizationPermission(PERMISSIONS.APPROVED_PAYROLL_PAY);

  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [openPayDialog, setOpenPayDialog] = useState(false);
  const [openPayPayablesDialog, setOpenPayPayablesDialog] = useState(false);
  const [openChainApprovalDialog, setOpenChainApprovalDialog] = useState(false);
  const [chainStatus, setChainStatus] = useState<ApprovalDecision>('approved');
  const [chainRemarks, setChainRemarks] = useState('');
  const [chainError, setChainError] = useState('');
  const [salarySheetData, setSalarySheetData] = useState<SalarySheetData | null>(null);
  const [isLoadingSalarySheet, setIsLoadingSalarySheet] = useState(false);

  const onRunChanged = () => invalidate(payrollRun);
  const errorText = (error: unknown) => getErrorMessage(error, common.listItem.somethingWentWrong);

  // ---- Salary sheet preview ----
  const handleOpenSalarySheet = async () => {
    setIsLoadingSalarySheet(true);
    try {
      const previewResponse = await payrollRunsApi.preview({ id: payrollRun.id });
      setSalarySheetData(
        buildSalarySheet(previewResponse, payrollRun, common.actions.companyWideRun)
      );
    } catch (error) {
      notify(errorText(error));
    } finally {
      setIsLoadingSalarySheet(false);
    }
  };

  // ---- Mutations ----
  const { mutate: approvePayrollRun, isPending: isApproving } = useMutation({
    mutationFn: () => payrollRunsApi.approve(payrollRun.id),
    onSuccess: () => {
      onRunChanged();
      notify(common.listItem.messages.approved);
    },
    onError: (error) => notify(errorText(error)),
  });

  const { mutate: withdrawPayrollRun, isPending: isWithdrawing } = useMutation({
    mutationFn: () => payrollRunsApi.withdraw(payrollRun.id),
    onSuccess: () => {
      onRunChanged();
      notify(common.listItem.messages.withdrawn);
    },
    onError: (error) => notify(errorText(error)),
  });

  const { mutate: approveChainPayrollRun, isPending: isApprovingChain } = useMutation({
    mutationFn: () =>
      payrollRunsApi.addApproval({
        payroll_run_id: payrollRun.id,
        chain_level_id: getPendingPayrollLevel(payrollRun)?.id,
        status: chainStatus,
        remarks: chainRemarks,
      }),
    onSuccess: () => {
      setOpenChainApprovalDialog(false);
      setChainStatus('approved');
      setChainRemarks('');
      onRunChanged();
      notify(common.approvalDialog.recorded);
    },
    onError: (error) => setChainError(errorText(error)),
  });

  const { mutate: deletePayrollRun } = useMutation({
    mutationFn: (id: number) => payrollRunsApi.remove(id),
    onSuccess: () => {
      onRunChanged();
      notify(common.listItem.messages.deleted);
    },
    onError: (error) => notify(errorText(error)),
  });

  // ---- Status ----
  const status = (payrollRun?.status || '').toLowerCase();
  const hasApprovalChain = Boolean(payrollRun?.approval_chain_id || payrollRun?.approval_chain);
  const isDraft = status === 'draft' || !status;
  const isSubmitted = status === 'submitted';
  const isApproved = status === 'approved';
  const isPosted = status === 'posted';
  const isPartiallyPaid = status === 'partially_paid';
  const isPaid = status === 'paid';
  const canWithdraw = isSubmitted && !((payrollRun?.approvals?.length ?? 0) > 0);
  const pendingLevel = getPendingPayrollLevel(payrollRun);

  const confirmText: Record<Confirm, { title: string; message: string }> = {
    approve: { title: common.actions.approveTitle, message: t.approveContent },
    delete: { title: common.actions.deleteTitle, message: t.deleteContent },
    withdraw: { title: common.actions.withdrawTitle, message: common.actions.withdrawContent },
  };

  const runConfirmed = (action: Confirm) => {
    if (action === 'approve') approvePayrollRun();
    if (action === 'delete') deletePayrollRun(payrollRun.id);
    if (action === 'withdraw') withdrawPayrollRun();
  };

  return (
    <>
      {isApproving ? <ProgressBar indeterminate /> : null}
      <View style={styles.row}>
        <IconButton
          icon="file-eye-outline"
          size={20}
          iconColor={palette.primary}
          accessibilityLabel={tips.previewSalarySheet}
          onPress={handleOpenSalarySheet}
        />
        {isDraft ? (
          <IconButton
            icon="delete-outline"
            size={20}
            iconColor={palette.error}
            accessibilityLabel={tips.delete}
            onPress={() => setConfirm('delete')}
          />
        ) : null}
        {!isFromPayrollPeriodsList && canWithdraw ? (
          <IconButton
            icon="undo"
            size={20}
            iconColor={palette.warning}
            accessibilityLabel={tips.withdrawSubmission}
            disabled={isWithdrawing}
            onPress={() => setConfirm('withdraw')}
          />
        ) : null}
        {!isFromPayrollPeriodsList && isSubmitted ? (
          <IconButton
            icon="check-circle-outline"
            size={20}
            iconColor={palette.success}
            accessibilityLabel={hasApprovalChain ? t.approveLevel : t.approve}
            onPress={() =>
              hasApprovalChain ? setOpenChainApprovalDialog(true) : setConfirm('approve')
            }
          />
        ) : null}
        {!isFromPayrollPeriodsList &&
        (isPosted || isPartiallyPaid) &&
        !isPaid &&
        canPayApprovedPayroll ? (
          <IconButton
            icon="cash"
            size={20}
            iconColor={palette.success}
            accessibilityLabel={tips.payEmployees}
            onPress={() => setOpenPayDialog(true)}
          />
        ) : null}
        {!isFromPayrollPeriodsList &&
        (isPosted || isPartiallyPaid || isPaid) &&
        canPayApprovedPayroll ? (
          <IconButton
            icon="cash-multiple"
            size={20}
            iconColor={palette.secondary}
            accessibilityLabel={tips.payPayables}
            onPress={() => setOpenPayPayablesDialog(true)}
          />
        ) : null}
        {!isFromPayrollPeriodsList && (isPaid || isPartiallyPaid || isPosted || isApproved) ? (
          <IconButton
            icon="download-outline"
            size={20}
            iconColor={palette.primary}
            accessibilityLabel={tips.exportPayslip}
            // WEB-QUIRK kept: web only shows "Export started"; nothing is exported.
            onPress={() => notify(t.exportStarted)}
          />
        ) : null}
      </View>

      <ConfirmDialog
        visible={!!confirm}
        title={confirm ? confirmText[confirm].title : ''}
        message={confirm ? confirmText[confirm].message : ''}
        confirmLabel={dictionary.dashboard.yes}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm) runConfirmed(confirm);
          setConfirm(null);
        }}
      />

      {/* ---- Chain approval ---- */}
      {openChainApprovalDialog ? (
        <HrDecisionDialog
          title={t.dialogTitle}
          cancelLabel={t.cancel}
          submitting={isApprovingChain}
          errorMessage={chainError}
          onErrorDismiss={() => setChainError('')}
          onDismiss={() => setOpenChainApprovalDialog(false)}
          actions={[
            {
              label: t.saveDecision,
              color: palette.primary,
              disabled: !pendingLevel?.id,
              onPress: () => approveChainPayrollRun(),
            },
          ]}
        >
          <View style={[styles.alert, { borderColor: palette.info }]}>
            <Text style={{ color: palette.textPrimary }}>
              {t.pendingLevel.replace(
                '{name}',
                pendingLevel?.name || pendingLevel?.level_name || t.nextLevel
              )}
            </Text>
          </View>
          <Text variant="labelMedium" style={{ color: palette.textSecondary }}>
            {t.decision}
          </Text>
          <SegmentedButtons
            value={chainStatus}
            onValueChange={(value) => setChainStatus(value as ApprovalDecision)}
            buttons={[
              { value: 'approved', label: t.approved },
              { value: 'rejected', label: t.rejected },
              { value: 'on hold', label: t.onHold },
            ]}
          />
          <TextInput
            mode="outlined"
            label={t.remarks}
            multiline
            numberOfLines={2}
            value={chainRemarks}
            onChangeText={setChainRemarks}
            style={{ backgroundColor: palette.paper }}
          />
          <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
            {chainStatus === 'approved' ? t.optionalForApprovals : t.requiredUnlessApproving}
          </Text>
        </HrDecisionDialog>
      ) : null}

      {openPayDialog ? (
        <PayEmployeesDialog
          onClose={() => setOpenPayDialog(false)}
          payrollRunId={payrollRun.id}
          onSuccess={onRunChanged}
          onNotice={notify}
        />
      ) : null}
      {openPayPayablesDialog ? (
        <PayPayablesDialog
          onClose={() => setOpenPayPayablesDialog(false)}
          payrollRunId={payrollRun.id}
          onSuccess={onRunChanged}
          onNotice={notify}
        />
      ) : null}

      <RunSalarySheet
        data={salarySheetData}
        isLoading={isLoadingSalarySheet}
        onClose={() => setSalarySheetData(null)}
        selectedPayrollPeriod={periodFromRun(payrollRun)}
      />

      {noticeNode}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  alert: { borderWidth: 1, borderRadius: 8, padding: 12 },
});
