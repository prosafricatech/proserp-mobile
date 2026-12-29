import { useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import { Appbar, Button, Checkbox } from 'react-native-paper';
import { certificatesApi } from '../../../../../../../../api/modules/projectManagement/certificates/services';
import { useAuth } from '../../../../../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../../../../../components/common/ScreenState';
import DocumentViewer from '../../../../../../../../components/documents/DocumentViewer';
import { dictionary } from '../../../../../../../../i18n';
import { useAppTheme } from '../../../../../../../../theme/ThemeProvider';
import { LANDSCAPE_PRINT_SIZE } from '../../../../../../../pos/reports/shared/posReportHtml';
import { projectKeys } from '../../../../../../projectQueries';
import { certificateHtml } from './certificateHtml';
import CertificateOnScreen from './CertificateOnScreen';

const t = dictionary.projectManagement.documents.certificate;

export type CertificatePreviewDialogProps = {
  certificateId: number;
  onClose: () => void;
  isFromProcessApproval?: boolean;
};

// Port of the DocumentDialog in live-repo projectManagement/projects/profile/subcontracts/tabs/
// certificatesTab/CertificateItemAction.tsx: a subcontract certificate's document on screen
// (CertificateOnScreen), and its PDF (CertificatePDF) with the "With Certified Items" choice,
// shared from the document viewer. It loads the certificate itself, so callers pass only the id;
// render it only while it is open. Web goes full screen below lg, which is every phone.
//
// Process approval (requisition and approval documents and their ledger lines) passes
// isFromProcessApproval, as web does: there web shows only CertificateOnScreen, with no PDF.
export default function CertificatePreviewDialog({
  certificateId,
  onClose,
  isFromProcessApproval = false,
}: CertificatePreviewDialogProps) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;

  // ===== Certificate query (web ['CertificateDetails', { id }] and, in process approval,
  // ['subcontractCertificate', id]) =====
  const certificateQuery = useQuery({
    queryKey: projectKeys.certificates.detail(organization?.id, certificateId),
    queryFn: () => certificatesApi.details(certificateId),
    enabled: !!certificateId,
  });
  const certificate = certificateQuery.data;
  const fileName = certificate?.certificateNo || t.certificate;

  // ===== PDF =====
  // Web's PDF button swaps the on-screen view for the PDF; mobile opens the PDF in the document
  // viewer, where "With Certified Items" adds the certified items page in landscape.
  const [showPdf, setShowPdf] = useState(false);
  const [openDetails, setOpenDetails] = useState(false);
  const html = useMemo(
    () =>
      showPdf && certificate && organization
        ? certificateHtml({ certificate, organization, openDetails })
        : null,
    [showPdf, certificate, organization, openDetails]
  );

  return (
    <>
      <FullScreenDialog
        title={fileName}
        closeLabel={t.close}
        onDismiss={onClose}
        loading={certificateQuery.isLoading}
        actions={
          !isFromProcessApproval && certificate && organization ? (
            <Appbar.Action
              icon="file-pdf-box"
              accessibilityLabel={dictionary.tooltips.togglePdfPreview}
              onPress={() => setShowPdf(true)}
            />
          ) : null
        }
        footer={
          <Button mode="outlined" compact onPress={onClose}>
            {t.close}
          </Button>
        }
      >
        {certificate && organization ? (
          <CertificateOnScreen certificate={certificate} organization={organization} />
        ) : certificateQuery.isError ? (
          // Web renders the document with no certificate and crashes when the details fail to
          // load.
          <ErrorState
            error={certificateQuery.error}
            onRetry={() => void certificateQuery.refetch()}
          />
        ) : null}
      </FullScreenDialog>

      {showPdf && certificate ? (
        <DocumentViewer
          title={fileName}
          fileName={fileName}
          html={html}
          printSize={openDetails ? LANDSCAPE_PRINT_SIZE : undefined}
          toolbar={
            <Checkbox.Item
              label={t.withCertifiedItems}
              status={openDetails ? 'checked' : 'unchecked'}
              onPress={() => setOpenDetails((checked) => !checked)}
              style={[styles.toolbar, { borderColor: palette.divider }]}
              labelStyle={{ color: palette.textPrimary }}
            />
          }
          onDismiss={() => setShowPdf(false)}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  toolbar: { borderBottomWidth: 1 },
});
