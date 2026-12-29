// Port of live-repo projectManagement/projects/profile/subcontracts/tabs/certificatesTab/
// CertificateItemAction.tsx: a certificate's row actions, on the subcontract's Certificates tab and
// on the org-wide Subcontract Certificates list. View (the certificate document), Edit (loads the
// certificate first), Withdraw (its submitter, before any approver acted), Create Invoice
// (approved, or a draft without an approval chain) and Delete. Edit and Delete lock once the
// certificate is in review or approved, has an approved payment request, or is invoiced while the
// organization defers invoicing; the backend enforces the same.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton } from 'react-native-paper';
import { getErrorMessage } from '../../../../../../../api/client';
import { certificatesApi } from '../../../../../../../api/modules/projectManagement/certificates/services';
import type { Certificate } from '../../../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../../../../components/common/ConfirmDialog';
import FullScreenDialog from '../../../../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../../../../components/common/ScreenState';
import { PERMISSIONS } from '../../../../../../../constants/permissions';
import { dictionary, format } from '../../../../../../../i18n';
import { useAppTheme } from '../../../../../../../theme/ThemeProvider';
import { projectKeys } from '../../../../../projectQueries';
import { getLatestCurrentApproval } from '../../../../../shared/currentApprovalCycle';
import CertificateInvoiceDialog from './CertificateInvoiceDialog';
import CertificateForm from './form/CertificateForm';
import CertificatePreviewDialog from './preview/CertificatePreviewDialog';

const t = dictionary.projectManagement.certificates;
const common = dictionary.projectManagement.core.common;
const tips = dictionary.tooltips;

type Props = {
  certificate: Certificate;
  onNotice: (message: string, isError?: boolean) => void;
};

type OpenDialog = 'view' | 'edit' | 'invoice' | 'confirmInvoice' | 'withdraw' | 'delete';

export default function CertificateItemActions({ certificate, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser, checkOrganizationPermission } = useAuth();
  const queryClient = useQueryClient();
  const settings = authOrganization?.organization.settings;
  const [openDialog, setOpenDialog] = useState<OpenDialog | null>(null);
  const close = () => setOpenDialog(null);

  // The lists, the details (edit form, document preview) and the approvals all sit under
  // certificates.all.
  const invalidateCertificates = () =>
    queryClient.invalidateQueries({
      queryKey: projectKeys.certificates.all(authOrganization?.organization.id),
    });

  // ---------- mutations ----------
  const deleteMutation = useMutation({
    mutationFn: () => certificatesApi.remove(certificate.id),
    onSuccess: () => {
      void invalidateCertificates();
      onNotice(t.deleteSuccess);
    },
    onError: (error) => onNotice(getErrorMessage(error, t.deleteFailed), true),
  });

  const withdrawMutation = useMutation({
    mutationFn: () => certificatesApi.withdraw(certificate.id),
    onSuccess: (data) => {
      void invalidateCertificates();
      onNotice(data?.message ?? '');
    },
    onError: (error) => onNotice(getErrorMessage(error, t.withdrawFailed), true),
  });

  // Without a generated Supplier Bill, Create Invoice is a plain confirm with no body.
  const invoiceMutation = useMutation({
    mutationFn: () => certificatesApi.invoice(certificate.id),
    onSuccess: (data) => {
      void invalidateCertificates();
      onNotice(data?.message ?? '');
    },
    onError: (error) => onNotice(getErrorMessage(error, t.invoiceFailed), true),
  });

  // ---------- gates ----------
  // Invoicing creates a real, documented Supplier Bill: Create Invoice then collects its due
  // date and reference instead of a plain yes / no confirm.
  const generatesBills = !!settings?.generate_invoices_for_project_certificates;
  // The invoiced lock applies only when the organization defers invoicing; otherwise every
  // certificate is invoiced at once and has always stayed editable.
  const deferredInvoicing = !!settings?.defer_project_certificate_invoicing;
  const hasApprovalChain = !!certificate.approval_chain;
  const isDraft = certificate.status === 'draft';
  // 'in_review' / 'approved' are only set when an approval chain is configured, so the status
  // alone is reliable, also on the org-wide list, whose items omit the approval_chain relation.
  const isLocked =
    (deferredInvoicing && certificate.status === 'invoiced') ||
    ['in_review', 'approved'].includes(certificate.status || '') ||
    !!certificate.has_approved_payment_request;
  const canInvoice = certificate.status === 'approved' || (!hasApprovalChain && isDraft);
  const canEditCertificates = checkOrganizationPermission(PERMISSIONS.PROJECT_SUBCONTRACTS_EDIT);
  const canEdit = !isLocked && canEditCertificates;
  const canCreateInvoice = canInvoice && canEditCertificates;
  // The submitter can pull their own certificate back until an approver has acted on it.
  const canWithdraw =
    certificate.status === 'in_review' &&
    hasApprovalChain &&
    !!authUser?.user?.id &&
    String(certificate.created_by) === String(authUser.user.id) &&
    !getLatestCurrentApproval(certificate.approvals) &&
    canEditCertificates;
  const canDelete =
    !isLocked && checkOrganizationPermission(PERMISSIONS.PROJECT_SUBCONTRACTS_DELETE);

  return (
    <>
      <View style={styles.actions}>
        <IconButton
          icon="eye-outline"
          size={20}
          accessibilityLabel={tips.view}
          onPress={() => setOpenDialog('view')}
        />
        {canEdit ? (
          <IconButton
            icon="pencil-outline"
            size={20}
            accessibilityLabel={tips.edit}
            onPress={() => setOpenDialog('edit')}
          />
        ) : null}
        {canWithdraw ? (
          <IconButton
            icon="undo"
            size={20}
            accessibilityLabel={tips.withdraw}
            disabled={withdrawMutation.isPending}
            onPress={() => setOpenDialog('withdraw')}
          />
        ) : null}
        {canCreateInvoice ? (
          <IconButton
            icon="receipt-text-outline"
            size={20}
            accessibilityLabel={tips.createInvoice}
            disabled={invoiceMutation.isPending}
            onPress={() => setOpenDialog(generatesBills ? 'invoice' : 'confirmInvoice')}
          />
        ) : null}
        {canDelete ? (
          <IconButton
            icon="delete-outline"
            size={20}
            iconColor={palette.error}
            accessibilityLabel={tips.delete}
            disabled={deleteMutation.isPending}
            onPress={() => setOpenDialog('delete')}
          />
        ) : null}
      </View>

      {openDialog === 'view' ? (
        <CertificatePreviewDialog certificateId={certificate.id} onClose={close} />
      ) : null}

      {openDialog === 'edit' ? (
        <EditCertificateDialog certificate={certificate} onClose={close} onNotice={onNotice} />
      ) : null}

      {openDialog === 'invoice' ? (
        <CertificateInvoiceDialog certificate={certificate} onClose={close} onNotice={onNotice} />
      ) : null}

      {openDialog === 'confirmInvoice' ? (
        <ConfirmDialog
          visible
          title={t.createInvoiceTitle}
          message={t.createInvoiceConfirm}
          confirmLabel={t.mobile.yes}
          onCancel={close}
          onConfirm={() => {
            close();
            invoiceMutation.mutate();
          }}
        />
      ) : null}

      {openDialog === 'withdraw' ? (
        <ConfirmDialog
          visible
          title={t.withdrawTitle}
          message={t.withdrawConfirm}
          confirmLabel={t.mobile.yes}
          onCancel={close}
          onConfirm={() => {
            close();
            withdrawMutation.mutate();
          }}
        />
      ) : null}

      {openDialog === 'delete' ? (
        <ConfirmDialog
          visible
          title={common.confirmDelete}
          message={t.confirmDeleteText}
          confirmLabel={t.mobile.yes}
          onCancel={close}
          onConfirm={() => {
            close();
            deleteMutation.mutate();
          }}
        />
      ) : null}
    </>
  );
}

type EditCertificateDialogProps = {
  certificate: Certificate;
  onClose: () => void;
  onNotice: (message: string, isError?: boolean) => void;
};

// Web EditCertificate: the form opens once the certificate's details (items and adjustments)
// have been fetched. Web shows its skeleton again on every refetch, which remounts the form and
// drops the edits; mobile waits for the first fetch only and keeps the form open after that.
function EditCertificateDialog({ certificate, onClose, onNotice }: EditCertificateDialogProps) {
  const { authOrganization } = useAuth();
  const detailsQuery = useQuery({
    queryKey: projectKeys.certificates.detail(authOrganization?.organization.id, certificate.id),
    queryFn: () => certificatesApi.details(certificate.id),
    refetchOnMount: 'always',
  });
  const title = format(t.form.titles.edit, {
    no: certificate.certificateNo || t.draftPending,
  });

  if (!detailsQuery.isFetchedAfterMount) {
    return (
      <FullScreenDialog
        title={title}
        closeLabel={dictionary.tooltips.close}
        onDismiss={onClose}
        loading
      />
    );
  }

  if (!detailsQuery.data) {
    return (
      <FullScreenDialog title={title} closeLabel={dictionary.tooltips.close} onDismiss={onClose}>
        <ErrorState error={detailsQuery.error} onRetry={() => void detailsQuery.refetch()} />
      </FullScreenDialog>
    );
  }

  return <CertificateForm certificate={detailsQuery.data} onClose={onClose} onNotice={onNotice} />;
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
});
