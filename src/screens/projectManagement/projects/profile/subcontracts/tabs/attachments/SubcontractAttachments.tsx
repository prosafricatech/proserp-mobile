// Port of the Attachments tab of live-repo projectManagement/projects/profile/subcontracts/
// SubcontractListItem.jsx: web renders AttachmentForm inline (hideFeatures, attachmentable_type
// "project_subcontract", attachmentable_id subcontract.id, attachment_sourceNo subcontractNo):
// the upload form, then each file with open, rename and delete.
// Mobile builds it like the project's Attachments tab and reuses its row and rename form: the
// Upload button opens the filesShelf AttachmentForm (a full-screen modal), which shares the list's
// query key. The rows are mapped, not a FlatList, as they sit inside the subcontract's list row.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../../../../api/client';
import {
  attachmentsApi,
  type Attachment,
} from '../../../../../../../api/modules/filesShelf/attachments/services';
import type { Subcontract } from '../../../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../../../../components/common/ConfirmDialog';
import { ErrorState } from '../../../../../../../components/common/ScreenState';
import { dictionary, format } from '../../../../../../../i18n';
import { useAppTheme } from '../../../../../../../theme/ThemeProvider';
import AttachmentForm, {
  attachmentsKey,
} from '../../../../../../filesShelf/attachments/AttachmentForm';
import ProjectAttachmentEditForm from '../../../attachments/ProjectAttachmentEditForm';
import ProjectAttachmentRow from '../../../attachments/ProjectAttachmentRow';

const t = dictionary.attachments;

const ATTACHMENTABLE_TYPE = 'project_subcontract';

const NO_ATTACHMENTS: Attachment[] = [];

type Props = {
  subcontract: Subcontract;
  onNotice: (message: string, isError?: boolean) => void;
};

export default function SubcontractAttachments({ subcontract, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [editing, setEditing] = useState<Attachment | null>(null);
  const [deleting, setDeleting] = useState<Attachment | null>(null);

  // Shared with AttachmentForm, whose uploads refresh this list.
  const queryKey = attachmentsKey(
    authOrganization?.organization.id,
    subcontract.id,
    ATTACHMENTABLE_TYPE
  );

  // Web passes no attachment_name, so its empty message reads "No attachments for this "; mobile
  // names the subcontract, as the project tab names the project.
  const attachmentName = dictionary.projectManagement.dashboard.subcontractRef;

  // ---------- query (web ['attachments', id, type]) ----------
  const attachmentsQuery = useQuery({
    queryKey,
    queryFn: () =>
      attachmentsApi.list({
        attachmentable_id: subcontract.id,
        attachmentable_type: ATTACHMENTABLE_TYPE,
      }),
  });
  const attachments = attachmentsQuery.data ?? NO_ATTACHMENTS;

  // ---------- delete (web AttachmentItemAction) ----------
  const deleteMutation = useMutation({
    mutationFn: attachmentsApi.remove,
    onSuccess: (data) => {
      onNotice(data?.message || dictionary.masters.common.deleted);
      void queryClient.invalidateQueries({ queryKey });
    },
    onError: (error) => onNotice(getErrorMessage(error, t.extra.deleteFailed), true),
  });

  // Web links to full_path in a new tab.
  const openAttachment = async (attachment: Attachment) => {
    try {
      await Linking.openURL(attachment.full_path);
    } catch {
      onNotice(t.extra.openFailed, true);
    }
  };

  return (
    <View style={styles.tab}>
      <View style={styles.header}>
        <Button
          mode="contained"
          icon="paperclip"
          buttonColor={palette.success}
          textColor={palette.primaryContrast}
          onPress={() => setUploadOpen(true)}
        >
          {t.buttons.upload}
        </Button>
      </View>

      {attachmentsQuery.isPending ? (
        <ActivityIndicator style={styles.loading} />
      ) : attachmentsQuery.isError ? (
        <ErrorState
          error={attachmentsQuery.error}
          onRetry={() => void attachmentsQuery.refetch()}
        />
      ) : attachments.length === 0 ? (
        // Web Alert (outlined, info).
        <Text style={[styles.empty, { color: palette.info, borderColor: palette.info }]}>
          {format(t.messages.noAttachments, { name: attachmentName })}
        </Text>
      ) : (
        attachments.map((attachment, index) => (
          <ProjectAttachmentRow
            key={attachment.id}
            attachment={attachment}
            index={index}
            onOpen={() => void openAttachment(attachment)}
            onEdit={() => setEditing(attachment)}
            onDelete={() => setDeleting(attachment)}
          />
        ))
      )}

      {/* Upload: the full-screen AttachmentForm (name and file, then Upload). */}
      <AttachmentForm
        visible={uploadOpen}
        onDismiss={() => setUploadOpen(false)}
        attachmentable_id={subcontract.id}
        attachmentable_type={ATTACHMENTABLE_TYPE}
        attachment_name={attachmentName}
        attachment_sourceNo={subcontract.subcontractNo ?? ''}
      />

      {editing ? (
        <ProjectAttachmentEditForm
          attachment={editing}
          queryKey={queryKey}
          onClose={() => setEditing(null)}
          onNotice={(message) => onNotice(message)}
        />
      ) : null}

      {/* Web closes the confirmation, then deletes. */}
      <ConfirmDialog
        visible={!!deleting}
        title={t.extra.deleteTitle}
        message={t.extra.deleteMessage}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          const target = deleting;
          setDeleting(null);
          if (target) deleteMutation.mutate(target.id);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tab: { paddingHorizontal: 8, paddingTop: 8 },
  header: { alignItems: 'flex-end', marginBottom: 12 },
  loading: { paddingVertical: 16 },
  empty: { borderWidth: 1, borderRadius: 8, padding: 12 },
});
