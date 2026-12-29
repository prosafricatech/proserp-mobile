// Port of the Attachments tab of live-repo projectManagement/projects/profile/ProjectProfile.tsx:
// web renders AttachmentForm inline (hideFeatures, attachmentable_type "project",
// attachmentable_id project.id, attachment_sourceNo projectNo): the upload form, then each file
// with open, rename and delete.
// Mobile: the filesShelf AttachmentForm is a full-screen modal only, so the tab lists the files
// itself and the Upload button opens AttachmentForm to add one. The tab reads
// useProjectProfile() here, in the screen tree; the dialogs get what they need as props.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { FlatList, Linking, RefreshControl, StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import {
  attachmentsApi,
  type Attachment,
} from '../../../../../api/modules/filesShelf/attachments/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import { ErrorState, Loading } from '../../../../../components/common/ScreenState';
import { dictionary, format } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import AttachmentForm, { attachmentsKey } from '../../../../filesShelf/attachments/AttachmentForm';
import Notice, { type NoticeState } from '../../../../procurement/stores/shared/Notice';
import { useProjectProfile } from '../ProjectProfileProvider';
import ProjectAttachmentEditForm from './ProjectAttachmentEditForm';
import ProjectAttachmentRow from './ProjectAttachmentRow';

const t = dictionary.attachments;
const core = dictionary.projectManagement.core;

const ATTACHMENTABLE_TYPE = 'project';

const NO_ATTACHMENTS: Attachment[] = [];
const NO_NOTICE: NoticeState = { message: '' };

export type ProjectAttachmentsProps = Record<string, never>;

export default function ProjectAttachments(_props: ProjectAttachmentsProps) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const { project } = useProjectProfile();
  const queryClient = useQueryClient();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [editing, setEditing] = useState<Attachment | null>(null);
  const [deleting, setDeleting] = useState<Attachment | null>(null);
  const [notice, setNotice] = useState<NoticeState>(NO_NOTICE);

  // Shared with AttachmentForm, whose uploads refresh this list.
  const queryKey = attachmentsKey(
    authOrganization?.organization.id,
    project.id,
    ATTACHMENTABLE_TYPE
  );

  // Web passes no attachment_name, so its empty message reads "No attachments for this ";
  // mobile names the project.
  const attachmentName = core.profile.project;

  // ---------- query (web ['attachments', id, type]) ----------
  const attachmentsQuery = useQuery({
    queryKey,
    queryFn: () =>
      attachmentsApi.list({
        attachmentable_id: project.id,
        attachmentable_type: ATTACHMENTABLE_TYPE,
      }),
  });
  const attachments = attachmentsQuery.data ?? NO_ATTACHMENTS;

  // ---------- delete (web AttachmentItemAction) ----------
  const deleteMutation = useMutation({
    mutationFn: attachmentsApi.remove,
    onSuccess: (data) => {
      setNotice({ message: data?.message || dictionary.masters.common.deleted });
      void queryClient.invalidateQueries({ queryKey });
    },
    onError: (error) =>
      setNotice({ message: getErrorMessage(error, t.extra.deleteFailed), isError: true }),
  });

  // Web links to full_path in a new tab.
  const openAttachment = async (attachment: Attachment) => {
    try {
      await Linking.openURL(attachment.full_path);
    } catch {
      setNotice({ message: t.extra.openFailed, isError: true });
    }
  };

  const emptyContent = attachmentsQuery.isPending ? (
    <Loading />
  ) : attachmentsQuery.isError ? (
    <ErrorState error={attachmentsQuery.error} onRetry={() => void attachmentsQuery.refetch()} />
  ) : (
    // Web Alert (outlined, info).
    <Text style={[styles.empty, { color: palette.info, borderColor: palette.info }]}>
      {format(t.messages.noAttachments, { name: attachmentName })}
    </Text>
  );

  return (
    <View style={styles.screen}>
      <FlatList
        data={attachments}
        keyExtractor={(attachment, index) => String(attachment.id ?? index)}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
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
        }
        renderItem={({ item, index }) => (
          <ProjectAttachmentRow
            attachment={item}
            index={index}
            onOpen={() => void openAttachment(item)}
            onEdit={() => setEditing(item)}
            onDelete={() => setDeleting(item)}
          />
        )}
        ListEmptyComponent={emptyContent}
        refreshControl={
          <RefreshControl
            refreshing={attachmentsQuery.isRefetching}
            onRefresh={() => void attachmentsQuery.refetch()}
            tintColor={palette.primary}
          />
        }
      />

      {/* Upload: the full-screen AttachmentForm (name and file, then Upload). */}
      <AttachmentForm
        visible={uploadOpen}
        onDismiss={() => setUploadOpen(false)}
        attachmentable_id={project.id}
        attachmentable_type={ATTACHMENTABLE_TYPE}
        attachment_name={attachmentName}
        attachment_sourceNo={project.projectNo}
      />

      {editing ? (
        <ProjectAttachmentEditForm
          attachment={editing}
          queryKey={queryKey}
          onClose={() => setEditing(null)}
          onNotice={(message) => setNotice({ message })}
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

      <Notice
        message={notice.message}
        isError={notice.isError}
        onDismiss={() => setNotice(NO_NOTICE)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 16, paddingTop: 12 },
  header: { alignItems: 'flex-end', marginBottom: 12 },
  list: { flexGrow: 1, paddingBottom: 28 },
  empty: { borderWidth: 1, borderRadius: 8, padding: 12 },
});
