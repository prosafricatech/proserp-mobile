// Port of live-repo filesShelf/FilesShelfListItem.tsx: one file on the shelf. Its icon (by
// extension) and its name open the file: web opens full_path in a new tab, mobile hands it to the
// device, as the attachment dialog (attachments/AttachmentForm.tsx) does. Then what the file is
// attached to (the type and its number) and when it was created and last modified. Web's
// tooltips become visible labels for the dates and accessibility labels for the rest.

import React from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Card, IconButton, Text } from 'react-native-paper';
import type { Attachment } from '../../api/modules/filesShelf/attachments/services';
import { dictionary, format } from '../../i18n';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';
import { readableDate } from '../dashboard/format';
import { FILE_ICONS } from './attachments/AttachmentForm';

const labels = dictionary.admin.filesShelf.list.labels;
const attachmentsText = dictionary.attachments.extra;

type Props = {
  attachment: Attachment;
  /** Shows a message in the shelf's snackbar (a file that cannot be opened). */
  onNotice: (message: string) => void;
};

export default function FilesShelfListItem({ attachment, onNotice }: Props) {
  const { palette } = useAppTheme();

  // Web picks the icon and its colour by the file's extension (file_type).
  const fileType = attachment.file_type?.toLowerCase() ?? '';
  const fileIcon = FILE_ICONS[fileType] || FILE_ICONS.default;
  // Web's tooltip on the icon: "Open {attachmentable_type} file".
  const openLabel = format(attachmentsText.open, { type: attachment.attachmentable_type ?? '' });

  const open = async () => {
    try {
      await Linking.openURL(attachment.full_path);
    } catch {
      onNotice(attachmentsText.openFailed);
    }
  };

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <IconButton
          icon={fileIcon.icon}
          iconColor={fileIcon.color}
          size={28}
          accessibilityLabel={openLabel}
          onPress={() => void open()}
          style={styles.icon}
        />

        <View style={styles.body}>
          <Pressable
            accessibilityRole="link"
            accessibilityHint={openLabel}
            hitSlop={{ top: 12, bottom: 12 }}
            onPress={() => void open()}
          >
            <Text numberOfLines={2} style={[styles.name, { color: palette.primary }]}>
              {attachment.name}
            </Text>
          </Pressable>

          <View style={styles.related}>
            <Text
              variant="bodyMedium"
              accessibilityLabel={`${labels.relatableType}: ${attachment.attachmentable_type}`}
              style={{ color: palette.textPrimary }}
            >
              {attachment.attachmentable_type}
            </Text>
            {attachment.attachmentableNo ? (
              <Text
                variant="bodySmall"
                accessibilityLabel={`${labels.relatableNo}: ${attachment.attachmentableNo}`}
                style={{ color: palette.textSecondary }}
              >
                {attachment.attachmentableNo}
              </Text>
            ) : null}
          </View>

          <View style={styles.dates}>
            <View style={styles.date}>
              <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
                {labels.created}
              </Text>
              <Text variant="bodySmall" style={{ color: palette.textPrimary }}>
                {readableDate(attachment.created_at, true)}
              </Text>
            </View>
            <View style={styles.date}>
              <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
                {labels.modified}
              </Text>
              <Text variant="bodySmall" style={{ color: palette.textPrimary }}>
                {readableDate(attachment.updated_at, true)}
              </Text>
            </View>
          </View>
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingLeft: 8 },
  icon: { margin: 0, width: 44, height: 44 },
  body: { flex: 1, gap: 6 },
  name: { fontFamily: fonts.semiBold, fontSize: 15 },
  related: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10 },
  dates: { flexDirection: 'row', gap: 16 },
  date: { flex: 1 },
});
