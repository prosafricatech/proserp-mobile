// Port of live-repo filesShelf/attachments/AttachmentsRow.tsx (+ AttachmentItemAction's two
// buttons) for the project's inline Attachments tab: the number and name, the created and
// updated dates, the open-file icon, then rename and delete.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import type { Attachment } from '../../../../../api/modules/filesShelf/attachments/services';
import { dictionary, format } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../dashboard/format';
import { FILE_ICONS } from '../../../../filesShelf/attachments/AttachmentForm';

const t = dictionary.attachments;

type Props = {
  attachment: Attachment;
  index: number;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
};

export default function ProjectAttachmentRow({
  attachment,
  index,
  onOpen,
  onEdit,
  onDelete,
}: Props) {
  const { palette } = useAppTheme();
  const fileType = attachment.type?.split('/').pop()?.toLowerCase() || 'default';
  const fileIcon = FILE_ICONS[fileType] || FILE_ICONS.default;

  return (
    <View style={[styles.row, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <View style={styles.body}>
        <Text
          accessibilityLabel={`${t.tooltips.attachment}: ${attachment.name}`}
          style={[styles.name, { color: palette.textPrimary }]}
        >
          {`${index + 1}. ${attachment.name}`}
        </Text>
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {`${t.tooltips.createdAt}: ${readableDate(attachment.created_at, true)}`}
        </Text>
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {`${t.tooltips.updatedAt}: ${readableDate(attachment.updated_at, true)}`}
        </Text>
      </View>

      <IconButton
        icon={fileIcon.icon}
        iconColor={fileIcon.color}
        accessibilityLabel={format(t.extra.open, { type: attachment.type })}
        onPress={onOpen}
      />
      <IconButton
        icon="pencil-outline"
        size={20}
        accessibilityLabel={format(t.extra.edit, { name: attachment.name })}
        onPress={onEdit}
      />
      <IconButton
        icon="delete-outline"
        size={20}
        iconColor={palette.error}
        accessibilityLabel={format(t.extra.delete, { name: attachment.name })}
        onPress={onDelete}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingLeft: 12,
    paddingVertical: 6,
  },
  body: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.semiBold, fontSize: 14 },
});
