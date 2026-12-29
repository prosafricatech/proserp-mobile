import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  loanRequestsApi,
  type HrLoanRequest,
} from '../../../api/modules/humanResources/loanRequests/services';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import LoanDirectDecisionForm, { type LoanDirectDecisionMode } from './LoanDirectDecisionForm';
import LoanDisburseForm from './LoanDisburseForm';
import LoanMarkDisbursedForm from './LoanMarkDisbursedForm';
import LoanReceiptForm from './LoanReceiptForm';
import LoanRepaymentInitiateForm from './LoanRepaymentInitiateForm';
import LoanRequestsForm from './LoanRequestsForm';

const t = dictionary.hr.loanRequests;
const dialogText = t.itemAction.dialog;
const tips = dictionary.tooltips;

type Confirm =
  | 'cancel'
  | 'reverseApproval'
  | 'reverseRejection'
  | 'reverseCancellation'
  | 'reverseDisbursement'
  | 'delete';

type OpenForm = 'edit' | 'disburse' | 'markDisbursed' | 'repayment' | 'receipt' | null;

type Props = {
  loanRequest: HrLoanRequest;
  onNotice: (message: string) => void;
};

// Port of live-repo LoanRequestItemAction: every lifecycle action on one loan, each gated
// exactly like web (status, creator/reviewer, permissions and the Accounts subscription).
export default function LoanRequestItemActions({ loanRequest, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser, checkOrganizationPermission, organizationHasSubscribed } =
    useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [decisionMode, setDecisionMode] = useState<LoanDirectDecisionMode | null>(null);
  const [openForm, setOpenForm] = useState<OpenForm>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);

  const userId = Number(authUser?.user?.id);
  const canLoanEdit = checkOrganizationPermission(PERMISSIONS.LOANS_EDIT);
  const isDirectFlow = !loanRequest.approval_chain_id;
  const canDirectDecide = isDirectFlow && loanRequest.status === 'in_review' && canLoanEdit;
  // Mirrors the backend update() guard: only the creator, and only while in review.
  const canEdit =
    loanRequest.status === 'in_review' &&
    loanRequest.created_by === userId &&
    checkOrganizationPermission(PERMISSIONS.LOANS_CREATE);
  const canCancel =
    ['in_review', 'approved'].includes(loanRequest.status) &&
    !loanRequest.disbursed_at &&
    canLoanEdit;
  const canDelete =
    !['in_review', 'approved'].includes(loanRequest.status) &&
    checkOrganizationPermission(PERMISSIONS.LOANS_DELETE);
  const isApprovedNotDisbursed = loanRequest.status === 'approved' && !loanRequest.disbursed_at;
  const hasAccounts = organizationHasSubscribed(MODULES.ACCOUNTS_AND_FINANCE);
  const canDisburseWithLedger =
    isApprovedNotDisbursed &&
    hasAccounts &&
    checkOrganizationPermission(PERMISSIONS.ACCOUNTS_TRANSACTIONS_CREATE) &&
    checkOrganizationPermission(PERMISSIONS.APPROVED_LOANS_DISBURSE);
  const canMarkDisbursed = isApprovedNotDisbursed && !hasAccounts;
  const canInitiateRepayment =
    loanRequest.status === 'approved' &&
    !!loanRequest.payment_id &&
    (loanRequest.outstanding_balance ?? 0) > 0 &&
    canLoanEdit;
  const initiatedRepaymentsCount =
    loanRequest.initiated_repayments_count ??
    (loanRequest.repayments || []).filter((repayment) => repayment.status === 'initiated').length;
  const canReceiptRepayment =
    initiatedRepaymentsCount > 0 &&
    hasAccounts &&
    checkOrganizationPermission(PERMISSIONS.ACCOUNTS_TRANSACTIONS_CREATE) &&
    checkOrganizationPermission(PERMISSIONS.APPROVED_LOANS_RECEIPT);
  const canReverseApproval =
    isApprovedNotDisbursed && canLoanEdit && userId === loanRequest.reviewed_by;
  const canReverseRejection =
    loanRequest.status === 'rejected' && canLoanEdit && userId === loanRequest.reviewed_by;
  const canReverseCancellation =
    loanRequest.status === 'cancelled' && canLoanEdit && userId === loanRequest.cancelled_by;
  const canReverseDisbursement =
    loanRequest.status === 'approved' &&
    !!loanRequest.disbursed_at &&
    canLoanEdit &&
    (!loanRequest.payment_id ||
      checkOrganizationPermission(PERMISSIONS.ACCOUNTS_TRANSACTIONS_DELETE));

  // ---- Lifecycle mutations ----
  const mutation = useMutation({
    mutationFn: (action: Confirm) => {
      switch (action) {
        case 'cancel':
          return loanRequestsApi.cancel(loanRequest.id);
        case 'reverseApproval':
          return loanRequestsApi.reverseApproval(loanRequest.id);
        case 'reverseRejection':
          return loanRequestsApi.reverseRejection(loanRequest.id);
        case 'reverseCancellation':
          return loanRequestsApi.reverseCancellation(loanRequest.id);
        case 'reverseDisbursement':
          return loanRequestsApi.reverseDisbursement(loanRequest.id);
        default:
          return loanRequestsApi.remove(loanRequest.id);
      }
    },
    onSuccess: (_data, action) => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', organizationId, 'loanRequests'],
      });
      if (action === 'reverseDisbursement') {
        void queryClient.invalidateQueries({ queryKey: ['accounts', organizationId] });
      }
      const messages: Record<Confirm, string> = {
        cancel: t.itemAction.messages.cancelled,
        reverseApproval: t.itemAction.messages.approvalReversed,
        reverseRejection: t.itemAction.messages.rejectionReversed,
        reverseCancellation: t.itemAction.messages.cancellationReversed,
        reverseDisbursement: t.itemAction.messages.disbursementReversed,
        delete: t.itemAction.messages.deleted,
      };
      onNotice(messages[action]);
    },
    onError: (error) => onNotice(getErrorMessage(error, t.common.somethingWentWrong)),
  });

  const confirmText: Record<Confirm, { title: string; message: string; label: string }> = {
    cancel: {
      title: dialogText.cancelTitle,
      message:
        loanRequest.status === 'approved'
          ? dialogText.cancelContentApproved
          : dialogText.cancelContent,
      label: tips.cancel,
    },
    reverseApproval: {
      title: dialogText.reverseApprovalTitle,
      message: dialogText.reverseApprovalContent,
      label: tips.reverseApproval,
    },
    reverseRejection: {
      title: dialogText.reverseRejectionTitle,
      message: dialogText.reverseRejectionContent,
      label: tips.reverseRejection,
    },
    reverseCancellation: {
      title: dialogText.reverseCancellationTitle,
      message: dialogText.reverseCancellationContent,
      label: tips.reverseCancellation,
    },
    reverseDisbursement: {
      title: dialogText.reverseDisbursementTitle,
      message: loanRequest.payment_id
        ? dialogText.reverseDisbursementContentPayment
        : dialogText.reverseDisbursementContent,
      label: tips.reverseDisbursement,
    },
    delete: {
      title: dialogText.deleteTitle,
      message: dialogText.deleteContent,
      label: tips.delete,
    },
  };

  const action = (
    visible: boolean,
    icon: string,
    label: string,
    color: string,
    onPress: () => void
  ) =>
    visible ? (
      <IconButton
        icon={icon}
        size={20}
        iconColor={color}
        accessibilityLabel={label}
        disabled={mutation.isPending}
        onPress={onPress}
      />
    ) : null;

  return (
    <>
      {action(canEdit, 'pencil-outline', tips.edit, palette.primary, () => setOpenForm('edit'))}
      {action(canDirectDecide, 'check-circle-outline', tips.approve, palette.success, () =>
        setDecisionMode('approve')
      )}
      {action(canDirectDecide, 'close-circle-outline', tips.reject, palette.error, () =>
        setDecisionMode('reject')
      )}
      {action(canDisburseWithLedger, 'cash', tips.disburse, palette.textPrimary, () =>
        setOpenForm('disburse')
      )}
      {action(canMarkDisbursed, 'cash-check', tips.markAsDisbursed, palette.success, () =>
        setOpenForm('markDisbursed')
      )}
      {action(
        canInitiateRepayment,
        'file-document-edit-outline',
        tips.initiateRepayment,
        palette.primary,
        () => setOpenForm('repayment')
      )}
      {action(
        canReceiptRepayment,
        'receipt-text-outline',
        tips.receiptRepayment,
        palette.success,
        () => setOpenForm('receipt')
      )}
      {action(canReverseApproval, 'undo', tips.reverseApproval, palette.warning, () =>
        setConfirm('reverseApproval')
      )}
      {action(canReverseRejection, 'undo', tips.reverseRejection, palette.warning, () =>
        setConfirm('reverseRejection')
      )}
      {action(canReverseCancellation, 'undo', tips.reverseCancellation, palette.warning, () =>
        setConfirm('reverseCancellation')
      )}
      {action(canReverseDisbursement, 'replay', tips.reverseDisbursement, palette.warning, () =>
        setConfirm('reverseDisbursement')
      )}
      {action(canCancel, 'cancel', tips.cancel, palette.warning, () => setConfirm('cancel'))}
      {action(canDelete, 'delete-forever-outline', tips.delete, palette.error, () =>
        setConfirm('delete')
      )}

      {decisionMode ? (
        <LoanDirectDecisionForm
          mode={decisionMode}
          loanRequest={loanRequest}
          onClose={() => setDecisionMode(null)}
          onNotice={onNotice}
        />
      ) : null}
      {openForm === 'edit' ? (
        <LoanRequestsForm
          loan={loanRequest}
          onClose={() => setOpenForm(null)}
          onNotice={onNotice}
        />
      ) : null}
      {openForm === 'disburse' ? (
        <LoanDisburseForm
          loanRequest={loanRequest}
          onClose={() => setOpenForm(null)}
          onNotice={onNotice}
        />
      ) : null}
      {openForm === 'markDisbursed' ? (
        <LoanMarkDisbursedForm
          loanRequest={loanRequest}
          onClose={() => setOpenForm(null)}
          onNotice={onNotice}
        />
      ) : null}
      {openForm === 'repayment' ? (
        <LoanRepaymentInitiateForm
          loanRequest={loanRequest}
          onClose={() => setOpenForm(null)}
          onNotice={onNotice}
        />
      ) : null}
      {openForm === 'receipt' ? (
        <LoanReceiptForm
          loanRequest={loanRequest}
          onClose={() => setOpenForm(null)}
          onNotice={onNotice}
        />
      ) : null}
      <ConfirmDialog
        visible={!!confirm}
        title={confirm ? confirmText[confirm].title : ''}
        message={confirm ? confirmText[confirm].message : ''}
        confirmLabel={confirm ? confirmText[confirm].label : ''}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm) mutation.mutate(confirm);
          setConfirm(null);
        }}
      />
    </>
  );
}
