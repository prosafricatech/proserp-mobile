import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Badge, Chip, Icon, IconButton, Text } from 'react-native-paper';
import type { PurchaseOrder } from '../../../../api/modules/procurement/purchaseOrders/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import PurchaseOrderAttachmentsDialog from './PurchaseOrderAttachmentsDialog';
import { PurchaseOrderGrns } from './PurchaseOrderGrns';
import { PurchaseOrderGrnsItemAction } from './PurchaseOrderGrnsItemAction';
import PurchaseOrderListItemAction from './PurchaseOrderListItemAction';

const t = dictionary.procurementExtra.purchases.listItem;
const tips = dictionary.tooltips;

// Backend statuses with a translated label; any other status is shown as sent.
const STATUS_LABELS: Record<string, string> = {
  Pending: t.statuses.pending,
  'Partially Received': t.statuses.partiallyReceived,
  'Fully Received': t.statuses.fullyReceived,
  'Instantly Received': t.statuses.instantlyReceived,
  Completed: t.statuses.completed,
  Closed: t.statuses.closed,
};

// Web: toLocaleString('en-US', { style: 'currency', currency: order.currency.code }).
const orderAmount = (order: PurchaseOrder) => {
  const amount = Number(order.amount || 0) + Number(order.vat_amount || 0);
  try {
    return amount.toLocaleString('en-US', { style: 'currency', currency: order.currency?.code });
  } catch {
    return `${order.currency?.code ?? ''} ${amount.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`.trim();
  }
};

type Props = {
  order: PurchaseOrder;
  onNotice: (message: string) => void;
};

// Port of live-repo purchases/listItem/PurchaseOrderListItem.jsx: the order summary as an
// expandable card; expanding it shows the order actions and its GRNs.
export default function PurchaseOrderListItem({ order, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const [expanded, setExpanded] = useState(false);
  const [attachmentsOpen, setAttachmentsOpen] = useState(false);

  const status = order.status ?? '';
  const statusColor =
    status === 'Completed' || status === 'Fully Received' || status === 'Instantly Received'
      ? palette.success
      : status === 'Partially Received'
        ? palette.warning
        : status === 'Closed'
          ? palette.info
          : palette.primary;
  const attachmentsCount =
    (order.attachments_count || 0) + (order.requisition_attachments_count || 0);
  const date = readableDate(order.order_date);
  const supplier = order.stakeholder?.name ?? '';

  const outlinedChip = (label: string, color: string, hint: string) => (
    <Chip
      compact
      mode="outlined"
      style={[styles.chip, { borderColor: color }]}
      textStyle={[styles.chipText, { color }]}
      accessibilityLabel={`${label}: ${hint}`}
    >
      {label}
    </Chip>
  );

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: palette.paper, borderColor: palette.divider },
        expanded && { borderTopColor: palette.primary },
      ]}
    >
      <Pressable
        onPress={() => setExpanded((current) => !current)}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        style={styles.summary}
      >
        <View
          style={[
            styles.expandIcon,
            { borderColor: expanded ? palette.primary : palette.textSecondary },
          ]}
        >
          <Icon
            source={expanded ? 'minus' : 'plus'}
            size={14}
            color={expanded ? palette.primary : palette.textSecondary}
          />
        </View>

        <View style={styles.body}>
          <View style={styles.numbers}>
            <Text
              style={[styles.orderNo, { color: palette.textPrimary }]}
              accessibilityLabel={`${tips.orderNo}: ${order.orderNo}`}
            >
              {order.orderNo}
            </Text>
            {order.requisitionNo ? (
              <Text
                variant="bodySmall"
                style={{ color: palette.textSecondary }}
                accessibilityLabel={`${tips.requisitionNo}: ${order.requisitionNo}`}
              >
                {` - ${order.requisitionNo}`}
              </Text>
            ) : null}
          </View>
          <Text
            variant="bodySmall"
            style={{ color: palette.textPrimary }}
            accessibilityLabel={`${tips.date}: ${date}`}
          >
            {date}
          </Text>
          {order.reference ? (
            <Text
              variant="bodySmall"
              style={{ color: palette.textPrimary }}
              accessibilityLabel={`${tips.reference}: ${order.reference}`}
            >
              {order.reference}
            </Text>
          ) : null}

          <Text numberOfLines={1} style={[styles.supplier, { color: palette.textPrimary }]}>
            {supplier}
          </Text>
          {order.cost_centers && order.cost_centers.length > 0 ? (
            <View style={styles.chips}>
              {order.cost_centers.map((costCenter) => (
                <Chip
                  key={costCenter.id}
                  compact
                  style={styles.chip}
                  textStyle={styles.chipText}
                  ellipsizeMode="tail"
                >
                  {costCenter.name}
                </Chip>
              ))}
            </View>
          ) : null}

          <View style={styles.statusRow}>
            <View style={styles.chips}>
              <Chip
                compact
                style={[styles.chip, { backgroundColor: statusColor }]}
                textStyle={[styles.chipText, { color: '#FFFFFF' }]}
                accessibilityLabel={`${tips.status}: ${STATUS_LABELS[status] ?? status}`}
              >
                {STATUS_LABELS[status] ?? status}
              </Chip>
              {order.billed
                ? outlinedChip(t.billed, palette.success, tips.aPurchaseBillHasBeenCreated2)
                : null}
              {order.billed === false && Number(order.unbilled_amount) > 0
                ? outlinedChip(t.unbilled, palette.warning, tips.notYetBilledToTheSupplier)
                : null}
            </View>
            {checkOrganizationPermission(PERMISSIONS.PURCHASES_CREATE) ? (
              <Text
                style={[styles.amount, { color: palette.textPrimary }]}
                accessibilityLabel={`${tips.amount}: ${orderAmount(order)}`}
              >
                {orderAmount(order)}
              </Text>
            ) : null}
          </View>
        </View>

        <View>
          <IconButton
            icon="paperclip"
            size={20}
            accessibilityLabel={tips.attachments}
            onPress={() => setAttachmentsOpen(true)}
          />
          {attachmentsCount > 0 ? (
            <Badge size={18} style={[styles.badge, { backgroundColor: palette.info }]}>
              {attachmentsCount}
            </Badge>
          ) : null}
        </View>
      </Pressable>

      {expanded ? (
        <View style={[styles.details, { borderTopColor: palette.divider }]}>
          <PurchaseOrderListItemAction
            order={order}
            onAttachments={() => setAttachmentsOpen(true)}
            onNotice={onNotice}
          />
          {/* Fetches the order's GRNs when the card opens, like web's enabled: expanded. */}
          <PurchaseOrderGrns order={order} />
        </View>
      ) : null}

      {/* Stays mounted so a GRN dialog survives the card collapsing. */}
      <PurchaseOrderGrnsItemAction order={order} />

      {attachmentsOpen ? (
        <PurchaseOrderAttachmentsDialog order={order} onDismiss={() => setAttachmentsOpen(false)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderTopWidth: 2,
    borderRadius: 12,
    marginBottom: 10,
    overflow: 'hidden',
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingLeft: 10,
    paddingVertical: 8,
  },
  expandIcon: {
    marginTop: 4,
    width: 22,
    height: 22,
    borderWidth: 1,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, gap: 3, minWidth: 0 },
  numbers: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap' },
  orderNo: { fontFamily: fonts.semiBold, fontSize: 15 },
  supplier: { fontFamily: fonts.medium, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, flexShrink: 1 },
  chip: { alignSelf: 'flex-start', maxWidth: '100%' },
  chipText: { fontSize: 12, marginVertical: 2 },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  amount: { fontFamily: fonts.semiBold },
  badge: { position: 'absolute', top: 2, right: 0 },
  details: { borderTopWidth: 1, paddingHorizontal: 8, paddingBottom: 8 },
});
