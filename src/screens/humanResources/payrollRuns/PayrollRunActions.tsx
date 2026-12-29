import { useMutation } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Dialog, IconButton, Portal } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import type { PayrollPeriod } from '../../../api/modules/humanResources/payrollPeriods/types';
import {
  payrollRunsApi,
  type PostTransactionsPayload,
  type SalarySheetType,
} from '../../../api/modules/humanResources/payrollRuns/services';
import type { PayrollRun } from '../../../api/modules/humanResources/payrollRuns/types';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import BankTransferListDialog from './BankTransferListView/BankTransferListDialog';
import PayEmployeesDialog from './PayEmployeesDialog';
import PayPayablesDialog from './PayPayablesDialog';
import { buildSalarySheet, useInvalidatePayrollRun } from './payrollRunShared';
import PostTransactionsDialog from './PostTransactionsDialog';
import RunSalarySheet, { LoadingOverlay, type SalarySheetData } from './RunSalarySheet';

const t = dictionary.hr.payrollRuns.actions;
const tips = dictionary.tooltips;

export type PayrollRunAction =
  | 'submit'
  | 'approve'
  | 'post'
  | 'complete'
  | 'reverse-complete'
  | 'withdraw'
  | 'reverse-transactions'
  | 'delete';

type Props = {
  isDraft: boolean;
  isSubmitted: boolean;
  isApproved: boolean;
  isPosted: boolean;
  isPartiallyPaid: boolean;
  isPaid: boolean;
  isCompleted: boolean;
  hasChain: boolean;
  payrollRunId: number;
  onAction: (action: PayrollRunAction, data?: PostTransactionsPayload) => void;
  isSubmitting: boolean;
  isDeleting: boolean;
  isApproving: boolean;
  isPosting: boolean;
  isCompleting: boolean;
  isReversingComplete: boolean;
  isWithdrawing: boolean;
  isReversingTransactions: boolean;
  runLabel?: string;
  payrollRun: PayrollRun;
  selectedPayrollPeriod: PayrollPeriod | null;
  onNotice: (message: string) => void;
};

type Confirm = {
  action:
    'submit' | 'delete' | 'reverse-complete' | 'withdraw' | 'reverse-transactions' | 'approve';
  title: string;
  message: string;
  confirmText: string;
};

// Port of live-repo humanResources/payrollRuns/PayrollRunActions.tsx: the action bar of an
// expanded payroll run (preview, bank transfer list, submit, withdraw, approve, post / undo
// post, pay employees, pay payables, complete / undo complete, delete).
export function PayrollRunActions({
  isDraft,
  isSubmitted,
  isApproved,
  isPosted,
  isPartiallyPaid,
  isPaid,
  isCompleted,
  payrollRunId,
  onAction,
  isSubmitting,
  isDeleting,
  isApproving,
  isPosting,
  isCompleting,
  isReversingComplete,
  isWithdrawing,
  isReversingTransactions,
  runLabel: runLabelProp,
  payrollRun,
  selectedPayrollPeriod,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { organizationHasSubscribed, checkOrganizationPermission } = useAuth();
  const invalidate = useInvalidatePayrollRun();
  const runLabel = runLabelProp ?? t.thisRun;

  const orgHasSubscribedAccountsAndFinance = organizationHasSubscribed(
    MODULES.ACCOUNTS_AND_FINANCE
  );
  const canPostJournal = checkOrganizationPermission(PERMISSIONS.APPROVED_PAYROLL_POST_JOURNAL);
  const canPayApprovedPayroll = checkOrganizationPermission(PERMISSIONS.APPROVED_PAYROLL_PAY);

  const [openPostDialog, setOpenPostDialog] = useState(false);
  const [openPayDialog, setOpenPayDialog] = useState(false);
  const [openPayPayablesDialog, setOpenPayPayablesDialog] = useState(false);
  const [openCompleteDialog, setOpenCompleteDialog] = useState(false);
  const [isLoadingSalarySheet, setIsLoadingSalarySheet] = useState(false);
  const [salarySheetData, setSalarySheetData] = useState<SalarySheetData | null>(null);
  const [bankTransferList, setBankTransferList] = useState<SalarySheetType | null>(null);
  const [loadingBankTransfer, setLoadingBankTransfer] = useState(false);
  const [confirm, setConfirm] = useState<Confirm | null>(null);

  // ---- Salary sheet preview (web fetches ['payrollRuns', id] on demand) ----
  const handlePreview = async () => {
    setIsLoadingSalarySheet(true);
    try {
      const previewResponse = await payrollRunsApi.preview({ id: payrollRun.id });
      setSalarySheetData(buildSalarySheet(previewResponse, payrollRun, t.companyWideRun));
    } catch (error) {
      onNotice(getErrorMessage(error));
    } finally {
      setIsLoadingSalarySheet(false);
    }
  };

  // ---- Bank transfer list ----
  const handleOpenBankTransferList = async () => {
    setLoadingBankTransfer(true);
    try {
      const response = await payrollRunsApi.bankTransferList(payrollRun.id ?? payrollRunId);
      if (response) setBankTransferList(response);
    } catch (error) {
      onNotice(getErrorMessage(error));
    } finally {
      setLoadingBankTransfer(false);
    }
  };

  // ---- Direct approval (no chain) ----
  const { mutate: directApprovePayroll } = useMutation({
    mutationFn: (id: number) => payrollRunsApi.approve(id),
    onSuccess: () => {
      invalidate(payrollRun);
      onNotice(t.approvedMsg);
    },
    onError: (error) => onNotice(getErrorMessage(error, t.somethingWentWrong)),
  });

  const ask = (next: Confirm) => setConfirm(next);
  const yes = dictionary.dashboard.yes;

  const handleConfirmAction = () => {
    if (!confirm) return;
    if (confirm.action === 'approve') directApprovePayroll(payrollRun.id || payrollRunId);
    else onAction(confirm.action);
    setConfirm(null);
  };

  const isDirectFlow = !payrollRun.approval_chain_id;
  const canDirectDecide = isDirectFlow && payrollRun.status === 'submitted';
  const canWithdraw = isSubmitted && !((payrollRun?.approvals?.length ?? 0) > 0);
  const canViewBankTransferList = isApproved || isPosted || isPartiallyPaid || isPaid;

  const busyIcon = (busy: boolean, icon: string) =>
    busy ? () => <ActivityIndicator size={18} /> : icon;

  return (
    <>
      <View style={styles.row}>
        {/* 1. Preview — always visible */}
        <IconButton
          icon={busyIcon(isLoadingSalarySheet, 'file-eye-outline')}
          size={22}
          iconColor={palette.info}
          accessibilityLabel={tips.previewSalarySheet}
          disabled={isLoadingSalarySheet}
          onPress={handlePreview}
        />
        {canViewBankTransferList ? (
          <IconButton
            icon={busyIcon(loadingBankTransfer, 'bank-outline')}
            size={22}
            accessibilityLabel={tips.viewBankTransferList}
            disabled={loadingBankTransfer}
            onPress={handleOpenBankTransferList}
          />
        ) : null}
        {/* 2. Submit — draft runs */}
        {isDraft ? (
          <IconButton
            icon={busyIcon(isSubmitting, 'send-outline')}
            size={22}
            iconColor={palette.primary}
            accessibilityLabel={tips.submitForApproval}
            disabled={isSubmitting}
            onPress={() =>
              ask({
                action: 'submit',
                title: t.submitTitle,
                message: t.submitMessage.replace('{name}', runLabel),
                confirmText: t.submitConfirm,
              })
            }
          />
        ) : null}
        {/* Withdraw — back to draft before any approval decision */}
        {canWithdraw ? (
          <IconButton
            icon={busyIcon(isWithdrawing, 'undo')}
            size={22}
            iconColor={palette.warning}
            accessibilityLabel={tips.withdrawSubmission}
            disabled={isWithdrawing}
            onPress={() =>
              ask({
                action: 'withdraw',
                title: t.withdrawTitle,
                message: t.withdrawContent,
                confirmText: yes,
              })
            }
          />
        ) : null}
        {canDirectDecide ? (
          <IconButton
            icon="check-circle-outline"
            size={22}
            iconColor={palette.success}
            accessibilityLabel={tips.approve}
            onPress={() =>
              ask({
                action: 'approve',
                title: t.approveTitle,
                message: t.approveContent,
                confirmText: yes,
              })
            }
          />
        ) : null}
        {/* 4. Post transactions — approved runs */}
        {isApproved && orgHasSubscribedAccountsAndFinance && canPostJournal ? (
          <IconButton
            icon={busyIcon(isPosting, 'receipt-text-outline')}
            mode="contained"
            size={22}
            containerColor={palette.primary}
            iconColor={palette.primaryContrast}
            accessibilityLabel={tips.postPayrollTransactions}
            disabled={isPosting}
            onPress={() => setOpenPostDialog(true)}
          />
        ) : null}
        {/* Undo post — only while still 'posted' */}
        {isPosted && orgHasSubscribedAccountsAndFinance && canPostJournal ? (
          <IconButton
            icon={busyIcon(isReversingTransactions, 'undo')}
            size={22}
            iconColor={palette.warning}
            accessibilityLabel={tips.reversePostedTransactions}
            disabled={isReversingTransactions}
            onPress={() =>
              ask({
                action: 'reverse-transactions',
                title: t.reverseTitle,
                message: t.reverseContent,
                confirmText: yes,
              })
            }
          />
        ) : null}
        {/* 5. Pay employees — posted / partially paid */}
        {(isPosted || isPartiallyPaid) &&
        !isPaid &&
        orgHasSubscribedAccountsAndFinance &&
        canPayApprovedPayroll ? (
          <IconButton
            icon="cash"
            size={22}
            iconColor={palette.success}
            accessibilityLabel={tips.payEmployees}
            onPress={() => setOpenPayDialog(true)}
          />
        ) : null}
        {/* 5b. Pay payables — independent of employee payment */}
        {(isPosted || isPartiallyPaid || isPaid) &&
        orgHasSubscribedAccountsAndFinance &&
        canPayApprovedPayroll ? (
          <IconButton
            icon="cash-multiple"
            size={22}
            iconColor={palette.secondary}
            accessibilityLabel={tips.payPayables}
            onPress={() => setOpenPayPayablesDialog(true)}
          />
        ) : null}
        {/* Complete — organizations without Accounts & Finance */}
        {isApproved && !orgHasSubscribedAccountsAndFinance ? (
          <IconButton
            icon={busyIcon(isCompleting, 'check-all')}
            size={22}
            iconColor={palette.success}
            accessibilityLabel={tips.completePayroll}
            disabled={isCompleting}
            onPress={() => setOpenCompleteDialog(true)}
          />
        ) : null}
        {/* Undo complete — plain status revert to approved */}
        {isCompleted && !orgHasSubscribedAccountsAndFinance ? (
          <IconButton
            icon={busyIcon(isReversingComplete, 'undo')}
            size={22}
            iconColor={palette.warning}
            accessibilityLabel={tips.revertToApproved}
            disabled={isReversingComplete}
            onPress={() =>
              ask({
                action: 'reverse-complete',
                title: t.revertTitle,
                message: t.revertContent,
                confirmText: yes,
              })
            }
          />
        ) : null}
        {/* 7. Delete — draft runs */}
        {isDraft ? (
          <IconButton
            icon={busyIcon(isDeleting, 'delete-outline')}
            size={22}
            iconColor={palette.error}
            accessibilityLabel={tips.deleteRun}
            disabled={isDeleting}
            onPress={() =>
              ask({
                action: 'delete',
                title: t.deleteTitle,
                message: t.deleteMessage.replace('{name}', runLabel),
                confirmText: t.deleteConfirm,
              })
            }
          />
        ) : null}
      </View>

      <RunSalarySheet
        data={salarySheetData}
        isLoading={isLoadingSalarySheet}
        onClose={() => setSalarySheetData(null)}
        selectedPayrollPeriod={selectedPayrollPeriod}
      />

      {loadingBankTransfer ? <LoadingOverlay /> : null}
      {!loadingBankTransfer && bankTransferList ? (
        <BankTransferListDialog
          bankTransfer={bankTransferList}
          onClose={() => setBankTransferList(null)}
        />
      ) : null}

      <ConfirmDialog
        visible={!!confirm}
        title={confirm?.title ?? ''}
        message={confirm?.message ?? ''}
        confirmLabel={confirm?.confirmText ?? ''}
        confirming={
          (confirm?.action === 'submit' && isSubmitting) ||
          (confirm?.action === 'delete' && isDeleting) ||
          (confirm?.action === 'approve' && isApproving)
        }
        onCancel={() => setConfirm(null)}
        onConfirm={handleConfirmAction}
      />

      {openPostDialog ? (
        <PostTransactionsDialog
          labels={t}
          submitting={isPosting}
          onDismiss={() => setOpenPostDialog(false)}
          onSubmit={(postForm) => {
            onAction('post', postForm);
            setOpenPostDialog(false);
          }}
        />
      ) : null}

      {openPayDialog ? (
        <PayEmployeesDialog
          onClose={() => setOpenPayDialog(false)}
          payrollRunId={payrollRunId}
          onNotice={onNotice}
        />
      ) : null}
      {openPayPayablesDialog ? (
        <PayPayablesDialog
          onClose={() => setOpenPayPayablesDialog(false)}
          payrollRunId={payrollRunId}
          onNotice={onNotice}
        />
      ) : null}

      {/* Complete payroll confirmation */}
      <Portal>
        <Dialog visible={openCompleteDialog} onDismiss={() => setOpenCompleteDialog(false)}>
          <Dialog.Title>{t.completeQuestion}</Dialog.Title>
          <Dialog.Actions>
            <Button onPress={() => setOpenCompleteDialog(false)} disabled={isCompleting}>
              {t.cancel}
            </Button>
            <Button
              mode="contained"
              loading={isCompleting}
              disabled={isCompleting}
              // WEB-QUIRK kept: web's handleCompleteConfirm never closes this dialog
              // (`setOpenCompleteDialog;` without a call).
              onPress={() => onAction('complete')}
            >
              {t.completePayroll}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginBottom: 8,
  },
});
