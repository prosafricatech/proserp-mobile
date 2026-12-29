import { useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import { Appbar, Button, Checkbox } from 'react-native-paper';
import { claimsApi } from '../../../../../../api/modules/projectManagement/claims/services';
import { useAuth } from '../../../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../../../components/common/ScreenState';
import DocumentViewer from '../../../../../../components/documents/DocumentViewer';
import { dictionary } from '../../../../../../i18n';
import { useAppTheme } from '../../../../../../theme/ThemeProvider';
import { LANDSCAPE_PRINT_SIZE } from '../../../../../pos/reports/shared/posReportHtml';
import { projectKeys } from '../../../../projectQueries';
import { claimHtml } from './claimHtml';
import ClaimOnscreen from './ClaimOnscreen';

const t = dictionary.projectManagement.documents.claim;

export type ClaimPreviewDialogProps = {
  claimId: number;
  onClose: () => void;
};

// Port of the DocumentDialog in live-repo projectManagement/projects/profile/claims/
// ProjectClaimItemAction.tsx: a payment claim's document on screen (ClaimOnscreen), and its PDF
// (ClaimPDF) with the "With Claim Derivations" choice, shared from the document viewer. It loads
// the claim itself, so callers pass only the id; render it only while it is open. Web goes full
// screen below lg, which is every phone.
export default function ClaimPreviewDialog({ claimId, onClose }: ClaimPreviewDialogProps) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;

  // ===== Claim query (web ['claim-details', claimId]) =====
  const claimQuery = useQuery({
    queryKey: projectKeys.claims.detail(organization?.id, claimId),
    queryFn: () => claimsApi.details(claimId),
    enabled: !!claimId,
  });
  const claim = claimQuery.data;
  const fileName = claim?.claimNo || t.paymentClaim;

  // ===== PDF =====
  // Web's PDF button swaps the on-screen view for the PDF; mobile opens the PDF in the document
  // viewer, where "With Claim Derivations" adds the derivations page in landscape.
  const [showPdf, setShowPdf] = useState(false);
  const [openDetails, setOpenDetails] = useState(false);
  const html = useMemo(
    () =>
      showPdf && claim && organization ? claimHtml({ claim, organization, openDetails }) : null,
    [showPdf, claim, organization, openDetails]
  );

  return (
    <>
      <FullScreenDialog
        title={fileName}
        closeLabel={t.close}
        onDismiss={onClose}
        loading={claimQuery.isLoading}
        actions={
          claim && organization ? (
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
        {claim && organization ? (
          <ClaimOnscreen claim={claim} organization={organization} />
        ) : claimQuery.isError ? (
          // Web renders the document with no claim and crashes when the details fail to load.
          <ErrorState error={claimQuery.error} onRetry={() => void claimQuery.refetch()} />
        ) : null}
      </FullScreenDialog>

      {showPdf && claim ? (
        <DocumentViewer
          title={fileName}
          fileName={fileName}
          html={html}
          printSize={openDetails ? LANDSCAPE_PRINT_SIZE : undefined}
          toolbar={
            <Checkbox.Item
              label={t.withClaimDerivations}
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
