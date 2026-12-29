import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Badge, Card, Chip, Icon, Text } from 'react-native-paper';
import type { ApprovedRequisition } from '../../../api/modules/processApproval/approvedRequisitions/services';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import { approvedAmount, approvedProgress } from './approvedFormat';

const t = dictionary.approvedRequisitions;
const types = dictionary.processApproval.processTypes;

type Props = { approved: ApprovedRequisition; onPress: () => void };

// Summary row of live-repo ApprovedRequisitionsListItem.tsx; its accordion body opens as
// ApprovedRequisitionDetails on mobile.
export default function ApprovedRequisitionsListItem({ approved, onPress }: Props) {
  const { palette } = useAppTheme();
  const progress = approvedProgress(approved);
  const processLabel = types[approved.process_type as keyof typeof types] ?? approved.process_type;

  return (
    <Card
      mode="outlined"
      onPress={onPress}
      style={[styles.card, { backgroundColor: palette.paper }]}
    >
      <Card.Content style={styles.content}>
        <View style={styles.row}>
          <View style={styles.grow}>
            <Text
              variant="titleSmall"
              style={[styles.number, { color: palette.textPrimary }]}
              accessibilityHint={t.tooltips.requisitionNo}
            >
              {approved.requisition?.requisitionNo}
            </Text>
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {readableDate(approved.approval_date)}
            </Text>
          </View>
          <View style={styles.end}>
            <Text style={styles.amount} accessibilityHint={t.tooltips.amount}>
              {approvedAmount(approved)}
            </Text>
            <Chip
              compact
              style={{ backgroundColor: palette.success }}
              textStyle={styles.chipText}
              accessibilityHint={t.tooltips.status}
            >
              {approved.status_label}
            </Chip>
          </View>
        </View>

        <View style={styles.meta}>
          <Text variant="bodyMedium" accessibilityHint={t.tooltips.process}>
            {processLabel}
          </Text>
          {approved.requisition?.cost_center?.name ? (
            <Chip compact>{approved.requisition.cost_center.name}</Chip>
          ) : null}
        </View>

        {approved.remarks ? (
          <Text variant="bodyMedium" accessibilityHint={t.tooltips.remarks}>
            {approved.remarks}
          </Text>
        ) : null}

        {progress.showCounter ||
        (progress.isMaterial && progress.issuesCount > 0) ||
        progress.isFullyProcessed ? (
          <View style={styles.icons}>
            {progress.showCounter ? (
              <View
                accessibilityLabel={`${progress.counterLabel}: ${progress.paymentsOrPurchasesCount}`}
              >
                <Icon source={progress.counterIcon} size={20} color={palette.textSecondary} />
                <Badge size={16} style={[styles.badge, { backgroundColor: palette.info }]}>
                  {progress.paymentsOrPurchasesCount}
                </Badge>
              </View>
            ) : null}
            {progress.isMaterial && progress.issuesCount > 0 ? (
              <View accessibilityLabel={`${t.tooltips.storeIssuesCount}: ${progress.issuesCount}`}>
                <Icon source="package-variant-closed" size={20} color={palette.textSecondary} />
                <Badge size={16} style={[styles.badge, { backgroundColor: palette.info }]}>
                  {progress.issuesCount}
                </Badge>
              </View>
            ) : null}
            {progress.isFullyProcessed ? (
              <View accessibilityLabel={progress.fullyLabel}>
                <Icon source="check-decagram" size={20} color={palette.success} />
              </View>
            ) : null}
          </View>
        ) : null}
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10 },
  content: { gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  grow: { flex: 1 },
  end: { alignItems: 'flex-end', gap: 4 },
  number: { fontFamily: fonts.semiBold },
  amount: { fontFamily: fonts.semiBold },
  chipText: { color: '#fff' },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  icons: { flexDirection: 'row', justifyContent: 'flex-end', gap: 18, paddingTop: 4 },
  badge: { position: 'absolute', top: -8, right: -10 },
});
