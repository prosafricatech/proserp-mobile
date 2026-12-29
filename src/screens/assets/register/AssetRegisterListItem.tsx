// Port of live-repo assets/register/AssetRegisterListItem.tsx (its card for small screens): the
// asset's product name, code and identification lead, with its status; its attachments and
// actions sit beside them; the category, location (store, then cost center) and net book value
// follow as label / value rows. The attachments button (AssetAttachmentButton) opens the asset's
// attachments, read only without ASSETS_EDIT, with web's count badge.

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Badge, Card, Chip, Divider, IconButton, Text } from 'react-native-paper';
import type { AssetDetail } from '../../../api/modules/assets/types';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { twoDecimals } from '../../dashboard/format';
import AttachmentForm from '../../filesShelf/attachments/AttachmentForm';
import AssetRegisterItemActions from './AssetRegisterItemActions';
import { assetStatusColor, netBookValue } from './shared/assetRegisterShared';

const t = dictionary.assets.register;
const labels = t.list.labels;

export default function AssetRegisterListItem({ asset }: { asset: AssetDetail }) {
  const { palette } = useAppTheme();
  const statusColor = assetStatusColor(asset.status, palette);
  const identification = asset.product_item?.identification;
  const storeName = asset.current_store?.name;
  const costCenterName = asset.cost_center?.name;

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View style={styles.header}>
          <View style={styles.flex}>
            <Text style={[styles.name, { color: palette.textPrimary }]}>
              {asset.product_item?.product?.name}
            </Text>
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {identification ? `${asset.code} · ${identification}` : asset.code}
            </Text>
            <Chip
              compact
              mode="outlined"
              style={[styles.chip, { borderColor: statusColor }]}
              textStyle={[styles.chipText, { color: statusColor }]}
              accessibilityLabel={`${labels.status}: ${t.list.status[asset.status] ?? asset.status}`}
            >
              {t.list.status[asset.status] ?? asset.status}
            </Chip>
          </View>
          <AssetAttachmentButton asset={asset} />
          <AssetRegisterItemActions asset={asset} />
        </View>

        <Divider />

        <Field label={labels.category} value={asset.product_item?.product?.category?.name} />
        <Field
          label={labels.location}
          value={
            storeName || costCenterName ? (
              <View style={styles.location}>
                <Text variant="bodyMedium" style={[styles.value, { color: palette.textPrimary }]}>
                  {storeName || '-'}
                </Text>
                {costCenterName ? (
                  <Text
                    variant="bodySmall"
                    style={[styles.value, { color: palette.textSecondary }]}
                  >
                    {costCenterName}
                  </Text>
                ) : null}
              </View>
            ) : undefined
          }
        />
        <Field label={labels.netBookValue} value={twoDecimals(netBookValue(asset))} />
      </Card.Content>
    </Card>
  );
}

// Web's Field: a caption on the left, the value (or '-') on the right.
function Field({ label, value }: { label: string; value?: React.ReactNode }) {
  const { palette } = useAppTheme();
  const plain = typeof value === 'string' || typeof value === 'number';

  return (
    <View style={styles.field}>
      <Text variant="bodySmall" style={[styles.fieldLabel, { color: palette.textSecondary }]}>
        {label}
      </Text>
      {plain || value == null ? (
        <Text variant="bodyMedium" style={[styles.value, { color: palette.textPrimary }]}>
          {plain ? value : '-'}
        </Text>
      ) : (
        value
      )}
    </View>
  );
}

// Web AssetAttachmentButton: the asset's attachments ("asset_detail"), editable with ASSETS_EDIT.
function AssetAttachmentButton({ asset }: { asset: AssetDetail }) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const [open, setOpen] = useState(false);
  const canEdit = checkOrganizationPermission([PERMISSIONS.ASSETS_EDIT]);
  const count = asset.attachments_count ?? 0;

  return (
    <>
      <View>
        <IconButton
          icon="paperclip"
          accessibilityLabel={
            count > 0
              ? `${dictionary.tooltips.attachments}: ${count}`
              : dictionary.tooltips.attachments
          }
          onPress={() => setOpen(true)}
          style={styles.button}
        />
        {/* Web's badge (MUI Badge) hides a zero. */}
        {count > 0 ? (
          <Badge size={16} style={[styles.badge, { backgroundColor: palette.info }]}>
            {count}
          </Badge>
        ) : null}
      </View>
      <AttachmentForm
        visible={open}
        onDismiss={() => setOpen(false)}
        readOnly={!canEdit}
        attachmentable_type="asset_detail"
        attachmentable_id={asset.id}
        attachment_name={t.mobile.attachmentName}
        attachment_sourceNo={asset.code}
      />
    </>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { gap: 8 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  flex: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.semiBold, fontSize: 15 },
  chip: { alignSelf: 'flex-start', marginTop: 6 },
  chipText: { fontSize: 12 },
  button: { margin: 0, width: 44, height: 44 },
  badge: { position: 'absolute', top: 2, right: 2 },
  field: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  fieldLabel: { flexShrink: 0 },
  location: { flexShrink: 1, alignItems: 'flex-end' },
  value: { textAlign: 'right', flexShrink: 1, fontVariant: ['tabular-nums'] },
});
