import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Badge, Card, Chip, Icon, Text } from 'react-native-paper';
import type { Requisition } from '../../../api/modules/processApproval/requisitions/services';
import { dictionary, format } from '../../../i18n';
import { readableDate } from '../../dashboard/format';
import type { Palette } from '../../../theme/palette';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';

const t = dictionary.processApproval;

// live-repo utils/requisition.ts requisitionAmountDisplay(): leave requests show days,
// everything else shows amount + VAT in the requisition's currency.
export function requisitionAmountDisplay(requisition: Requisition) {
  if (requisition.process_type === 'LEAVE_REQUEST') {
    const totalDays = (requisition.leave_items ?? []).reduce(
      (sum, item) => sum + Number(item.days_requested || 0),
      0
    );
    return format(t.dayCount, { count: totalDays });
  }

  return (Number(requisition.amount || 0) + Number(requisition.vat_amount || 0)).toLocaleString(
    'en-US',
    { style: 'currency', currency: requisition.currency?.code || 'USD' }
  );
}

// Same colour rules as the status Chip in live-repo RequisitionsListItem.tsx.
export function requisitionStatusColor(requisition: Requisition, palette: Palette) {
  const status = requisition.status?.toLowerCase();
  if (requisition.status === 'suspended') return palette.primary;
  if (status === 'rejected') return palette.error;
  if (status === 'on hold') return palette.warning;
  if (status === 'returned') return palette.secondary;
  if (status === 'submitted' && requisition.status_label?.toLowerCase() === 'completed') {
    return palette.success;
  }
  return palette.info;
}

// Fully paid / fulfilled / ordered, depending on the process (web shows a green tick).
function completionLabel(requisition: Requisition) {
  if (requisition.process_type === 'PAYMENT') {
    return requisition.is_fully_paid ? t.fullyPaid : null;
  }
  if (requisition.process_type === 'MATERIAL') {
    return requisition.is_fully_fulfilled ? t.fullyFulfilled : null;
  }
  return requisition.is_fully_ordered ? t.fullyOrdered : null;
}

type Props = {
  requisition: Requisition;
  onPress: () => void;
};

// Port of live-repo RequisitionsListItem.tsx. Web expands an accordion with the item
// actions and approvals; on a phone that content opens as RequisitionDetails.
export default function RequisitionsListItem({ requisition, onPress }: Props) {
  const { palette } = useAppTheme();
  const processLabel =
    t.processTypes[requisition.process_type as keyof typeof t.processTypes] ??
    requisition.process_type;
  const statusColor = requisitionStatusColor(requisition, palette);
  const completion = completionLabel(requisition);
  const attachments = requisition.attachments_count ?? 0;

  return (
    <Card
      mode="outlined"
      onPress={onPress}
      style={[styles.card, { backgroundColor: palette.paper }]}
    >
      <Card.Content style={styles.content}>
        <View style={styles.row}>
          <View style={styles.grow}>
            <Text variant="titleSmall" style={[styles.number, { color: palette.textPrimary }]}>
              {requisition.requisitionNo}
            </Text>
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {readableDate(requisition.requisition_date)}
            </Text>
          </View>
          <View style={styles.icons}>
            <View accessibilityLabel={`${t.attachments}: ${attachments}`}>
              <Icon source="paperclip" size={18} color={palette.textSecondary} />
              {attachments > 0 ? (
                <Badge size={16} style={[styles.badge, { backgroundColor: palette.info }]}>
                  {attachments}
                </Badge>
              ) : null}
            </View>
            {completion ? (
              <View accessibilityLabel={completion}>
                <Icon source="check-decagram" size={18} color={palette.success} />
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.row}>
          <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
            {processLabel}
          </Text>
          {requisition.cost_center?.name ? (
            <Chip compact style={styles.costCenter} textStyle={styles.chipText}>
              {requisition.cost_center.name}
            </Chip>
          ) : null}
        </View>

        {requisition.remarks ? (
          <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
            {requisition.remarks}
          </Text>
        ) : null}

        <View style={styles.row}>
          <Text variant="titleSmall" style={[styles.amount, { color: palette.textPrimary }]}>
            {requisitionAmountDisplay(requisition)}
          </Text>
          <Chip
            compact
            style={{ backgroundColor: statusColor }}
            textStyle={[styles.chipText, { color: palette.primaryContrast }]}
          >
            {requisition.status_label ?? requisition.status ?? '—'}
          </Chip>
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10 },
  content: { gap: 8 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  grow: { flex: 1 },
  number: { fontFamily: fonts.semiBold },
  icons: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  badge: { position: 'absolute', top: -8, right: -10 },
  costCenter: { flexShrink: 1 },
  chipText: { fontSize: 12 },
  amount: { fontFamily: fonts.semiBold },
});
