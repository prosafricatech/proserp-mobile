import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Badge, IconButton } from 'react-native-paper';
import type {
  Requisition,
  RequisitionApproval,
} from '../../../../api/modules/processApproval/requisitions/services';
import { useAuth } from '../../../../auth/AuthProvider';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import AttachmentForm from '../../../filesShelf/attachments/AttachmentForm';
import { approvalHtml } from './approvalHtml';
import { RelatedDocumentsBar, relatedDocuments } from './RelatableViewActions';
import { requisitionHtml } from './requisitionHtml';

const t = dictionary.processApproval.form.documents;

// The paperclip with the attachments count, as on web (Badge color="info").
function AttachmentsButton({
  requisition,
  readOnly,
}: {
  requisition: Pick<Requisition, 'id' | 'requisitionNo' | 'attachments_count'>;
  readOnly: boolean;
}) {
  const { palette } = useAppTheme();
  const [open, setOpen] = useState(false);
  const count = requisition.attachments_count ?? 0;
  return (
    <>
      <View>
        <IconButton
          icon="paperclip"
          accessibilityLabel={t.attachments}
          onPress={() => setOpen(true)}
        />
        {count > 0 ? (
          <Badge size={16} style={[styles.badge, { backgroundColor: palette.info }]}>
            {count}
          </Badge>
        ) : null}
      </View>
      <AttachmentForm
        visible={open}
        onDismiss={() => setOpen(false)}
        readOnly={readOnly}
        attachment_sourceNo={requisition.requisitionNo}
        attachment_name="Requisition"
        attachmentable_type="requisition"
        attachmentable_id={requisition.id}
      />
    </>
  );
}

// RequisitionsItemAction (View: document + PDF + Excel) and RequisitionsListItem (attachments).
export function RequisitionDocumentActions({ requisition }: { requisition: Requisition }) {
  const { authUser, authOrganization } = useAuth();
  const [viewing, setViewing] = useState(false);
  const organization = authOrganization?.organization;
  if (!organization) return null;

  // exceljs is large: load the exporter only when it is needed.
  const exportExcel = async () => {
    const { exportPurchaseRequisitionExcel } =
      await import('../../../../lib/excel/exporters/purchaseRequisition');
    return exportPurchaseRequisitionExcel({ requisition, organization });
  };

  return (
    <>
      <IconButton icon="eye-outline" accessibilityLabel={t.view} onPress={() => setViewing(true)} />
      <AttachmentsButton requisition={requisition} readOnly={false} />
      {viewing ? (
        <DocumentViewer
          title={requisition.requisitionNo}
          fileName={requisition.requisitionNo}
          html={requisitionHtml(requisition, organization, authUser?.user?.name)}
          onDismiss={() => setViewing(false)}
          excel={exportExcel}
          // RequisitionsOnScreen: a line's related purchase order, certificate or bill opens
          // on screen.
          toolbar={
            <RelatedDocumentsBar
              documents={relatedDocuments(requisition.items, 'certificate_date')}
            />
          }
        />
      ) : null}
    </>
  );
}

// ApprovalItemAction: View (approval document + PDF) and the requisition's attachments,
// read-only.
export function ApprovalDocumentActions({
  requisition,
  approval,
  details,
  onView,
  onCloseView,
  viewing,
}: {
  requisition: Requisition;
  approval: RequisitionApproval;
  details?: RequisitionApproval;
  onView: () => void;
  onCloseView: () => void;
  viewing: boolean;
}) {
  const { authUser, authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  if (!organization) return null;
  const number = details?.requisition?.requisitionNo ?? requisition.requisitionNo;

  return (
    <>
      <IconButton icon="eye-outline" size={20} accessibilityLabel={t.view} onPress={onView} />
      <AttachmentsButton
        requisition={{
          id: requisition.id ?? approval.requisition?.id,
          requisitionNo: requisition.requisitionNo ?? approval.requisition?.requisitionNo,
          attachments_count:
            requisition.attachments_count ?? approval.requisition?.attachments_count ?? 0,
        }}
        readOnly
      />
      {viewing ? (
        <DocumentViewer
          title={number}
          fileName={`${number} Approval`}
          html={
            details ? approvalHtml(details, requisition, organization, authUser?.user?.name) : null
          }
          onDismiss={onCloseView}
          // ApprovalOnScreen: a line's related purchase order, certificate or bill opens on
          // screen.
          toolbar={
            <RelatedDocumentsBar documents={relatedDocuments(details?.items, 'certificateNo')} />
          }
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({ badge: { position: 'absolute', top: 4, right: 4 } });
