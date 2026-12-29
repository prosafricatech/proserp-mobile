// Port of live-repo projectManagement/projects/profile/subcontracts/tabs/materialIssued/
// SubContractMaterialIssuedItemAction.jsx, View only: the material issue's document on screen,
// and its PDF from the app bar. Web has no permission checks here (mirrored).
// NOT WIRED (user decision, 2026-12-23): web never renders this item action, so the list rows
// have no actions on either side. Kept ready for when web turns it on; confirm first that the
// row id is the material issue id.
// Not ported: Edit (web has no handler for it) and Delete (web calls a BFF route that does not
// exist, so it fails with 404).
import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Appbar, Button, IconButton } from 'react-native-paper';
import { subcontractsApi } from '../../../../../../../api/modules/projectManagement/subcontracts/services';
import { useAuth } from '../../../../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../../../../components/common/ScreenState';
import DocumentViewer from '../../../../../../../components/documents/DocumentViewer';
import { dictionary } from '../../../../../../../i18n';
import { projectKeys } from '../../../../../projectQueries';
import SubcontractMaterialIssuedOnScreen from './SubcontractMaterialIssuedOnScreen';
import { subcontractMaterialIssuedHtml } from './subcontractMaterialIssuedHtml';

const t = dictionary.projectManagement.subcontracts.materialIssued;
const core = dictionary.projectManagement.core;
const docs = dictionary.processApproval.form.documents;
const closeLabel = dictionary.projectManagement.dashboard.close;

type Props = {
  // The material issue's id (GET /subcontractor-material-issued/{id}).
  materialIssuedId: number;
};

export default function SubcontractMaterialIssuedItemActions({ materialIssuedId }: Props) {
  const [openDocumentDialog, setOpenDocumentDialog] = useState(false);

  return (
    <>
      <IconButton
        icon="eye-outline"
        size={20}
        accessibilityLabel={core.common.view}
        onPress={() => setOpenDocumentDialog(true)}
      />
      {openDocumentDialog ? (
        <MaterialIssuedDocumentDialog
          materialIssuedId={materialIssuedId}
          onClose={() => setOpenDocumentDialog(false)}
        />
      ) : null}
    </>
  );
}

// Web DocumentDialog: fetches the details, then shows the document on screen; the PDF opens in
// the document viewer with its share button.
function MaterialIssuedDocumentDialog({
  materialIssuedId,
  onClose,
}: {
  materialIssuedId: number;
  onClose: () => void;
}) {
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const [showPdf, setShowPdf] = useState(false);

  // ---------- details (web ['SubContractMaterialIssuedDetails', { id }]) ----------
  const detailsQuery = useQuery({
    queryKey: projectKeys.subcontracts.materialIssuedDetails(organization?.id, materialIssuedId),
    queryFn: () => subcontractsApi.materialIssuedDetails(materialIssuedId),
  });
  const details = detailsQuery.data;
  // Web names the PDF after the issue number.
  const fileName = details?.issueNo || t.subcontractMaterialUsed;

  return (
    <FullScreenDialog
      title={fileName}
      closeLabel={closeLabel}
      onDismiss={onClose}
      loading={detailsQuery.isPending}
      actions={
        details && organization ? (
          <Appbar.Action
            icon="file-pdf-box"
            accessibilityLabel={docs.pdf}
            onPress={() => setShowPdf(true)}
          />
        ) : null
      }
      footer={
        <Button mode="outlined" onPress={onClose}>
          {closeLabel}
        </Button>
      }
    >
      {detailsQuery.isError ? (
        <ErrorState error={detailsQuery.error} onRetry={() => void detailsQuery.refetch()} />
      ) : null}
      {details && organization ? (
        <SubcontractMaterialIssuedOnScreen materialIssued={details} organization={organization} />
      ) : null}

      {showPdf && details && organization ? (
        <DocumentViewer
          title={fileName}
          fileName={fileName}
          html={subcontractMaterialIssuedHtml(details, organization)}
          onDismiss={() => setShowPdf(false)}
        />
      ) : null}
    </FullScreenDialog>
  );
}
