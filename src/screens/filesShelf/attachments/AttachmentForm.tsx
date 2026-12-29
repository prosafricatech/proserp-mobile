import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Linking, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import {
  Appbar,
  Button,
  Dialog,
  Divider,
  HelperText,
  IconButton,
  Modal,
  Portal,
  Snackbar,
  Text,
  TextInput,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as yup from 'yup';
import { getErrorMessage } from '../../../api/client';
import {
  attachmentsApi,
  type Attachment,
} from '../../../api/modules/filesShelf/attachments/services';
import type { PickedFile } from '../../../api/upload';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { Loading } from '../../../components/common/ScreenState';
import TextField from '../../../components/form/TextField';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import { filesShelfKeys } from '../filesShelfQueries';

const t = dictionary.attachments;

// Same list as web AttachmentForm allowedFormats.
const ALLOWED_FORMATS = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/bmp',
  'image/svg+xml',
  'image/webp',
  'video/mp4',
  'video/quicktime',
  'video/x-msvideo',
  'video/x-matroska',
  'video/x-ms-wmv',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'audio/mpeg',
];

// AttachmentsRow: an icon and colour per file extension. The project Attachments tab
// (ProjectAttachmentRow) uses the same map.
export const FILE_ICONS: Record<string, { icon: string; color: string }> = {
  pdf: { icon: 'file-pdf-box', color: '#D32F2F' },
  jpeg: { icon: 'file-image', color: '#1976D2' },
  jpg: { icon: 'file-image', color: '#1976D2' },
  png: { icon: 'file-image', color: '#1976D2' },
  gif: { icon: 'file-image', color: '#1976D2' },
  bmp: { icon: 'file-image', color: '#1976D2' },
  svg: { icon: 'file-image', color: '#1976D2' },
  webp: { icon: 'file-image', color: '#1976D2' },
  mp4: { icon: 'file-video', color: '#F57C00' },
  mov: { icon: 'file-video', color: '#F57C00' },
  avi: { icon: 'file-video', color: '#F57C00' },
  mkv: { icon: 'file-video', color: '#F57C00' },
  wmv: { icon: 'file-video', color: '#F57C00' },
  mp3: { icon: 'file-music', color: '#7B1FA2' },
  doc: { icon: 'file-word', color: '#388E3C' },
  docx: { icon: 'file-word', color: '#388E3C' },
  xls: { icon: 'file-excel', color: '#FBC02D' },
  xlsx: { icon: 'file-excel', color: '#FBC02D' },
  ppt: { icon: 'file-powerpoint', color: '#C2185B' },
  pptx: { icon: 'file-powerpoint', color: '#C2185B' },
  default: { icon: 'file-document-outline', color: '#757575' },
};

export const attachmentsKey = (
  organizationId: string | number | undefined,
  attachmentableId: number,
  attachmentableType: string
) => ['attachments', organizationId, attachmentableId, attachmentableType];

type Props = {
  visible: boolean;
  onDismiss: () => void;
  attachmentable_id: number;
  attachmentable_type: string;
  attachment_name?: string;
  attachment_sourceNo?: string;
  readOnly?: boolean;
};

// Port of live-repo filesShelf/attachments/AttachmentForm.tsx (+ AttachmentsRow,
// AttachmentItemAction, EditAttachment): upload a named file, list, open, rename, delete.
export default function AttachmentForm(props: Props) {
  if (!props.visible) return null;
  return <AttachmentBody {...props} />;
}

function AttachmentBody({
  onDismiss,
  attachmentable_id,
  attachmentable_type,
  attachment_name = '',
  attachment_sourceNo = '',
  readOnly = false,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const queryKey = attachmentsKey(
    authOrganization?.organization.id,
    attachmentable_id,
    attachmentable_type
  );
  const [file, setFile] = useState<PickedFile | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState<Attachment | null>(null);
  const [deleting, setDeleting] = useState<Attachment | null>(null);

  const { control, handleSubmit, reset } = useForm<{ name: string }>({
    resolver: yupResolver(yup.object({ name: yup.string().required(t.errors.nameRequired) })),
    defaultValues: { name: '' },
  });

  // ---------- query ----------
  const attachmentsQuery = useQuery({
    queryKey,
    queryFn: () => attachmentsApi.list({ attachmentable_id, attachmentable_type }),
  });

  // The list badge counts attachments, so the requisition queries refresh too. The Files Shelf
  // lists every attachment, and the drawer keeps it mounted, so it refreshes as well (web's shelf
  // is a page of its own that fetches when it opens).
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['attachments'] });
    void queryClient.invalidateQueries({ queryKey: ['processApproval'] });
    void queryClient.invalidateQueries({
      queryKey: filesShelfKeys.all(authOrganization?.organization.id),
    });
  };

  // ---------- mutations ----------
  const addMutation = useMutation({
    mutationFn: attachmentsApi.add,
    onSuccess: (data) => {
      setNotice(data?.message || t.messages.uploaded);
      refresh();
      reset({ name: '' });
      setFile(null);
      setFileError(null);
    },
    onError: (error) => setNotice(getErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: attachmentsApi.remove,
    onSuccess: (data) => {
      setDeleting(null);
      setNotice(data?.message ?? '');
      refresh();
    },
    onError: (error) => {
      setDeleting(null);
      setNotice(getErrorMessage(error, t.extra.deleteFailed));
    },
  });

  const pickFile = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ALLOWED_FORMATS,
      copyToCacheDirectory: true,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    const type = asset.mimeType ?? '';
    if (!ALLOWED_FORMATS.includes(type)) {
      setFile(null);
      setFileError(t.errors.unsupportedFormat);
      return;
    }
    setFile({ uri: asset.uri, name: asset.name, type });
    setFileError(null);
  };

  const onSubmit = handleSubmit(({ name }) => {
    if (!file) {
      setFileError(t.errors.fileRequired);
      return;
    }
    addMutation.mutate({ name, file, attachmentable_id, attachmentable_type });
  });

  const open = async (attachment: Attachment) => {
    try {
      await Linking.openURL(attachment.full_path);
    } catch {
      setNotice(t.extra.openFailed);
    }
  };

  const attachments = attachmentsQuery.data ?? [];

  return (
    <Portal>
      <Modal
        visible
        onDismiss={onDismiss}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content
              title={t.titles.attachmentsFor.replace('{sourceNo}', attachment_sourceNo)}
            />
            <Appbar.Action icon="close" accessibilityLabel={t.buttons.close} onPress={onDismiss} />
          </Appbar.Header>

          <KeyboardAwareScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            bottomOffset={24}
          >
            {!readOnly ? (
              <View style={styles.upload}>
                <TextField control={control} name="name" label={t.labels.name} />
                <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                  {t.labels.fileAttachment}
                </Text>
                <Button mode="outlined" icon="paperclip" onPress={pickFile}>
                  {file?.name ?? t.extra.chooseFile}
                </Button>
                {fileError ? (
                  <HelperText type="error" visible>
                    {fileError}
                  </HelperText>
                ) : null}
                <Button
                  mode="contained"
                  buttonColor={palette.success}
                  loading={addMutation.isPending}
                  disabled={addMutation.isPending}
                  onPress={() => void onSubmit()}
                  style={styles.uploadButton}
                >
                  {t.buttons.upload}
                </Button>
              </View>
            ) : null}

            {attachmentsQuery.isFetching && !attachments.length ? (
              <Loading />
            ) : attachments.length ? (
              attachments.map((attachment, index) => {
                const fileType = attachment.type?.split('/').pop()?.toLowerCase() || 'default';
                const fileIcon = FILE_ICONS[fileType] || FILE_ICONS.default;
                return (
                  <View key={attachment.id ?? index}>
                    <Divider />
                    <View style={styles.row}>
                      <View style={styles.flex}>
                        <Text variant="titleSmall">{`${index + 1}. ${attachment.name}`}</Text>
                        <Text
                          variant="bodySmall"
                          style={{ color: palette.textSecondary }}
                          accessibilityHint={t.tooltips.createdAt}
                        >
                          {`${t.tooltips.createdAt}: ${readableDate(attachment.created_at)}`}
                        </Text>
                        <Text
                          variant="bodySmall"
                          style={{ color: palette.textSecondary }}
                          accessibilityHint={t.tooltips.updatedAt}
                        >
                          {`${t.tooltips.updatedAt}: ${readableDate(attachment.updated_at)}`}
                        </Text>
                      </View>
                      <IconButton
                        icon={fileIcon.icon}
                        iconColor={fileIcon.color}
                        accessibilityLabel={t.extra.open.replace('{type}', attachment.type)}
                        onPress={() => void open(attachment)}
                      />
                      {!readOnly ? (
                        <>
                          <IconButton
                            icon="pencil-outline"
                            size={20}
                            accessibilityLabel={t.extra.edit.replace('{name}', attachment.name)}
                            onPress={() => setEditing(attachment)}
                          />
                          <IconButton
                            icon="delete-outline"
                            size={20}
                            iconColor={palette.error}
                            accessibilityLabel={t.extra.delete.replace('{name}', attachment.name)}
                            onPress={() => setDeleting(attachment)}
                          />
                        </>
                      ) : null}
                    </View>
                  </View>
                );
              })
            ) : (
              <Text style={[styles.empty, { color: palette.info, borderColor: palette.info }]}>
                {t.messages.noAttachments.replace('{name}', attachment_name)}
              </Text>
            )}
          </KeyboardAwareScrollView>

          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button mode="outlined" onPress={onDismiss}>
              {t.buttons.close}
            </Button>
          </View>
        </SafeAreaView>

        {editing ? (
          <EditAttachment
            attachment={editing}
            onDismiss={() => setEditing(null)}
            onDone={(message) => {
              setEditing(null);
              setNotice(message);
              refresh();
            }}
            onError={setNotice}
          />
        ) : null}
        <ConfirmDialog
          visible={!!deleting}
          title={t.extra.deleteTitle}
          message={t.extra.deleteMessage}
          confirming={deleteMutation.isPending}
          onCancel={() => setDeleting(null)}
          onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        />
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3000}>
          {notice}
        </Snackbar>
      </Modal>
    </Portal>
  );
}

// EditAttachment.tsx: rename only.
function EditAttachment({
  attachment,
  onDismiss,
  onDone,
  onError,
}: {
  attachment: Attachment;
  onDismiss: () => void;
  onDone: (message: string) => void;
  onError: (message: string) => void;
}) {
  const [name, setName] = useState(attachment.name);
  const [error, setError] = useState('');
  const mutation = useMutation({
    mutationFn: attachmentsApi.update,
    onSuccess: (data) => onDone(data?.message ?? ''),
    onError: (err) => onError(getErrorMessage(err, t.extra.updateFailed)),
  });

  return (
    <Portal>
      <Dialog visible onDismiss={onDismiss}>
        <Dialog.Title>{t.extra.edit.replace('{name}', attachment.name)}</Dialog.Title>
        <Dialog.Content>
          <TextInput
            mode="outlined"
            label={t.labels.name}
            value={name}
            error={!!error}
            onChangeText={(value) => {
              setName(value);
              setError('');
            }}
          />
          <HelperText type="error" visible={!!error}>
            {error}
          </HelperText>
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onDismiss}>{t.extra.cancel}</Button>
          <Button
            mode="contained"
            loading={mutation.isPending}
            onPress={() => {
              if (!name.trim()) {
                setError(t.extra.nameRequired);
                return;
              }
              mutation.mutate({ id: attachment.id, name });
            }}
          >
            {t.extra.save}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 8, paddingBottom: 32 },
  upload: { gap: 6, marginBottom: 8 },
  uploadButton: { alignSelf: 'flex-end' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: 4 },
  empty: { borderWidth: 1, borderRadius: 8, padding: 12 },
  footer: { borderTopWidth: 1, padding: 12, alignItems: 'flex-end' },
});
