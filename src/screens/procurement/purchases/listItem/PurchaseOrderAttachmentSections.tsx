import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Badge, Icon, Text } from 'react-native-paper';
import { attachmentsApi } from '../../../../api/modules/filesShelf/attachments/services';
import type { PurchaseOrder } from '../../../../api/modules/procurement/purchaseOrders/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import AttachmentForm, { attachmentsKey } from '../../../filesShelf/attachments/AttachmentForm';

const t = dictionary.procurementExtra.purchases.attachments;

type AttachmentsOrder = Pick<PurchaseOrder, 'id' | 'orderNo' | 'requisition_id'>;

type Section = {
  label: string;
  attachmentable_type: 'purchase_order' | 'requisition';
  attachmentable_id: number;
  readOnly?: boolean;
};

// Web AttachDialog / PurchaseOrderOnScreenPreview tabs: the order's own files, and the
// requisition's (read-only) when the order came from one.
export function purchaseOrderAttachmentSections(order: AttachmentsOrder): Section[] {
  return [
    { label: t.purchaseOrder, attachmentable_type: 'purchase_order', attachmentable_id: order.id },
    ...(order.requisition_id
      ? [
          {
            label: t.requisition,
            attachmentable_type: 'requisition' as const,
            attachmentable_id: order.requisition_id,
            readOnly: true,
          },
        ]
      : []),
  ];
}

function SectionRow({ section, onPress }: { section: Section; onPress: () => void }) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const { attachmentable_id, attachmentable_type } = section;

  // Web AttachmentsSection: the badge counts the section's files.
  const attachmentsQuery = useQuery({
    queryKey: attachmentsKey(
      authOrganization?.organization.id,
      attachmentable_id,
      attachmentable_type
    ),
    queryFn: () => attachmentsApi.list({ attachmentable_id, attachmentable_type }),
  });
  const count = attachmentsQuery.data?.length ?? 0;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={section.label}
      style={[styles.row, { borderColor: palette.divider, backgroundColor: palette.paper }]}
    >
      <View style={styles.icon}>
        {/* Read-only files that exist are flagged, as web does with a warning paperclip. */}
        <Icon
          source="paperclip"
          size={20}
          color={section.readOnly && count > 0 ? palette.warning : palette.textSecondary}
        />
        {count > 0 ? (
          <Badge size={18} style={[styles.badge, { backgroundColor: palette.info }]}>
            {count}
          </Badge>
        ) : null}
      </View>
      <Text style={[styles.label, { color: palette.textPrimary }]}>{section.label}</Text>
      <Icon source="chevron-right" size={22} color={palette.textSecondary} />
    </Pressable>
  );
}

type Props = { order: AttachmentsOrder };

// Port of live-repo filesShelf/attachments/AttachmentsAccordionGroup.tsx for purchase orders:
// web expands a section into its AttachmentForm; mobile opens the full-screen AttachmentForm.
export default function PurchaseOrderAttachmentSections({ order }: Props) {
  const [openSection, setOpenSection] = useState<Section | null>(null);

  return (
    <View style={styles.list}>
      {purchaseOrderAttachmentSections(order).map((section) => (
        <SectionRow
          key={section.attachmentable_type}
          section={section}
          onPress={() => setOpenSection(section)}
        />
      ))}

      <AttachmentForm
        visible={!!openSection}
        onDismiss={() => setOpenSection(null)}
        attachmentable_id={openSection?.attachmentable_id ?? order.id}
        attachmentable_type={openSection?.attachmentable_type ?? 'purchase_order'}
        attachment_name={openSection?.label}
        // Web titles the dialog "Attachments For {orderNo}" for both sections.
        attachment_sourceNo={order.orderNo}
        readOnly={openSection?.readOnly}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 10,
  },
  icon: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -6, right: -8 },
  label: { flex: 1 },
});
