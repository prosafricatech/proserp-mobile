import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import { claimsApi } from '../../../../../api/modules/projectManagement/claims/services';
import type { Claim, DeliverableGroup } from '../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import FullScreenDialog from '../../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../../components/common/ScreenState';
import { PERMISSIONS } from '../../../../../constants/permissions';
import { dictionary, format } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { projectKeys } from '../../../projectQueries';
import { getLatestCurrentApproval } from '../../../shared/currentApprovalCycle';
import ProjectClaimsForm from './form/ProjectClaimsForm';
import ClaimPreviewDialog from './preview/ClaimPreviewDialog';
import ProjectClaimInvoiceDialog from './ProjectClaimInvoiceDialog';

const c = dictionary.projectManagement.claims;
const tips = dictionary.tooltips;

type EditClaimDialogProps = {
  claim: Claim;
  projectId?: number;
  deliverableGroups: DeliverableGroup[];
  onClose: () => void;
  onNotice: (message: string, isError?: boolean) => void;
};

// Web EditClaim: GET /project-payment-claims/{id}/details, then the claim form. The form mounts
// once, with the details fetched for this opening (web shows its skeleton again on every
// refetch, which dropped what was being typed); an error offers a retry (web opened an empty
// "New Claim" form).
function EditClaimDialog({
  claim,
  projectId,
  deliverableGroups,
  onClose,
  onNotice,
}: EditClaimDialogProps) {
  const { authOrganization } = useAuth();
  const detailsQuery = useQuery({
    queryKey: projectKeys.claims.detail(authOrganization?.organization.id, claim.id),
    queryFn: () => claimsApi.details(claim.id),
    refetchOnMount: 'always',
  });
  const [loadedClaim, setLoadedClaim] = useState<Claim | null>(null);
  if (!loadedClaim && detailsQuery.data && !detailsQuery.isFetching && !detailsQuery.isError) {
    setLoadedClaim(detailsQuery.data);
  }

  if (loadedClaim) {
    return (
      <ProjectClaimsForm
        claim={loadedClaim}
        projectId={projectId}
        deliverableGroups={deliverableGroups}
        onClose={onClose}
        onNotice={onNotice}
      />
    );
  }

  return (
    <FullScreenDialog
      title={format(c.form.titles.edit, { no: claim.claimNo ?? '' })}
      closeLabel={c.form.buttons.cancel}
      onDismiss={onClose}
      loading={!detailsQuery.isError}
    >
      {detailsQuery.isError ? (
        <ErrorState error={detailsQuery.error} onRetry={() => void detailsQuery.refetch()} />
      ) : null}
    </FullScreenDialog>
  );
}

type OpenDialog = 'preview' | 'edit' | 'invoice' | 'confirmInvoice' | 'withdraw' | 'delete';

type Props = {
  claim: Claim;
  // The open project and its deliverable groups, for the edit form (web reads them from
  // useProjectProfile there); none on the org-wide list.
  projectId?: number;
  deliverableGroups: DeliverableGroup[];
  onNotice: (message: string, isError?: boolean) => void;
};

// Port of live-repo projectManagement/projects/profile/claims/ProjectClaimItemAction.tsx: View
// (the claim document), Edit, Withdraw, Create Invoice and Delete, with their dialogs. The
// gates only decide what this screen shows; the backend enforces the same locks.
export default function ProjectClaimItemActions({
  claim,
  projectId,
  deliverableGroups,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const { authUser, authOrganization, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const organizationId = organization?.id;
  const [openDialog, setOpenDialog] = useState<OpenDialog | null>(null);
  const closeDialog = () => setOpenDialog(null);

  // ---------- Gates ----------
  // Editing locks once a claim is invoiced only when the organization defers invoicing (the
  // others mark every claim invoiced at once); in review and approved claims are locked too.
  const deferredInvoicing = !!organization?.settings?.defer_project_certificate_invoicing;
  const hasApprovalChain = !!claim.approval_chain;
  const isDraft = claim.status === 'draft';
  // 'in_review' / 'approved' only exist with an approval chain, so the status alone is enough
  // (the org-wide list leaves approval_chain out).
  const isLocked =
    (deferredInvoicing && claim.status === 'invoiced') ||
    ['in_review', 'approved'].includes(claim.status || '');
  // Approved claims, or drafts without a chain.
  const canInvoice = claim.status === 'approved' || (!hasApprovalChain && isDraft);

  const canEdit = !isLocked && checkOrganizationPermission(PERMISSIONS.PROJECT_CLAIMS_UPDATE);
  const canCreateInvoice =
    canInvoice && checkOrganizationPermission(PERMISSIONS.PROJECT_CLAIMS_UPDATE);
  const canDelete = !isLocked && checkOrganizationPermission(PERMISSIONS.PROJECT_CLAIMS_DELETE);
  // The submitter can pull their claim back until an approver has acted on it.
  // WEB-QUIRK: the org-wide list leaves approval_chain out, so Withdraw does not show there.
  const canWithdraw =
    claim.status === 'in_review' &&
    hasApprovalChain &&
    !!authUser?.user?.id &&
    String(claim.created_by) === String(authUser.user.id) &&
    !getLatestCurrentApproval(claim.approvals) &&
    checkOrganizationPermission(PERMISSIONS.PROJECT_CLAIMS_UPDATE);

  // Invoicing creates a real Customer Invoice: its due date, reference and terms are asked
  // first; otherwise a plain confirm.
  const generatesInvoices = !!organization?.settings?.generate_invoices_for_project_certificates;

  // ---------- Mutations ----------
  const invalidateClaims = () =>
    queryClient.invalidateQueries({ queryKey: projectKeys.claims.all(organizationId) });

  const deleteClaim = useMutation({
    mutationFn: () => claimsApi.remove(claim.id),
    onSuccess: (data) => {
      void invalidateClaims();
      if (data?.message) onNotice(data.message);
    },
    onError: (error) => onNotice(getErrorMessage(error, c.actions.deleteFailed), true),
  });

  const withdrawClaim = useMutation({
    mutationFn: () => claimsApi.withdraw(claim.id),
    onSuccess: (data) => {
      void invalidateClaims();
      if (data?.message) onNotice(data.message);
    },
    onError: (error) => onNotice(getErrorMessage(error, c.actions.withdrawFailed), true),
  });

  const invoiceClaim = useMutation({
    mutationFn: () => claimsApi.invoice(claim.id),
    onSuccess: (data) => {
      void invalidateClaims();
      if (data?.message) onNotice(data.message);
    },
    onError: (error) => onNotice(getErrorMessage(error, c.actions.invoiceFailed), true),
  });

  // ---------- Render ----------
  return (
    <>
      <IconButton
        icon="eye-outline"
        accessibilityLabel={tips.view}
        onPress={() => setOpenDialog('preview')}
      />
      {canEdit ? (
        <IconButton
          icon="pencil-outline"
          accessibilityLabel={tips.edit}
          onPress={() => setOpenDialog('edit')}
        />
      ) : null}
      {canWithdraw ? (
        <IconButton
          icon="undo"
          accessibilityLabel={tips.withdraw}
          disabled={withdrawClaim.isPending}
          onPress={() => setOpenDialog('withdraw')}
        />
      ) : null}
      {canCreateInvoice ? (
        <IconButton
          icon="receipt-text-outline"
          accessibilityLabel={tips.createInvoice}
          disabled={invoiceClaim.isPending}
          onPress={() => setOpenDialog(generatesInvoices ? 'invoice' : 'confirmInvoice')}
        />
      ) : null}
      {canDelete ? (
        <IconButton
          icon="delete-outline"
          iconColor={palette.error}
          accessibilityLabel={tips.delete}
          disabled={deleteClaim.isPending}
          onPress={() => setOpenDialog('delete')}
        />
      ) : null}

      {/* The claim document (S9): mounted only while open. */}
      {openDialog === 'preview' ? (
        <ClaimPreviewDialog claimId={claim.id} onClose={closeDialog} />
      ) : null}
      {openDialog === 'edit' ? (
        <EditClaimDialog
          claim={claim}
          projectId={projectId}
          deliverableGroups={deliverableGroups}
          onClose={closeDialog}
          onNotice={onNotice}
        />
      ) : null}
      {openDialog === 'invoice' ? (
        <ProjectClaimInvoiceDialog claim={claim} onClose={closeDialog} onNotice={onNotice} />
      ) : null}

      <ConfirmDialog
        visible={openDialog === 'confirmInvoice'}
        title={c.actions.createInvoiceTitle}
        message={c.actions.createInvoiceText}
        confirmLabel={c.mobile.yes}
        onCancel={closeDialog}
        onConfirm={() => {
          closeDialog();
          invoiceClaim.mutate();
        }}
      />
      <ConfirmDialog
        visible={openDialog === 'withdraw'}
        title={c.actions.withdrawTitle}
        message={c.actions.withdrawText}
        confirmLabel={c.mobile.yes}
        onCancel={closeDialog}
        onConfirm={() => {
          closeDialog();
          withdrawClaim.mutate();
        }}
      />
      <ConfirmDialog
        visible={openDialog === 'delete'}
        title={c.actions.confirmDelete}
        message={c.actions.confirmDeleteText}
        confirmLabel={c.mobile.yes}
        onCancel={closeDialog}
        onConfirm={() => {
          closeDialog();
          deleteClaim.mutate();
        }}
      />
    </>
  );
}
