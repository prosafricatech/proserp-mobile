import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Chip, Text } from 'react-native-paper';
import type { Retirement } from '../../../api/modules/processApproval/retirements/services';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import { formatRetirementAmount, retirementStatusColor, retirementTotal } from './retirementFormat';

const t = dictionary.retirements;

type Props = { retirement: Retirement; onPress: () => void };

// Summary row of live-repo retirements/RetirementsListItem.tsx (the accordion body is the
// details screen on mobile).
export default function RetirementsListItem({ retirement, onPress }: Props) {
  const { palette } = useAppTheme();
  const latest = retirement.latest_approval;
  const displayStatus =
    latest?.status_label || retirement.status_label || latest?.status || retirement.status || '';
  const colorStatus =
    latest?.status || latest?.status_label || retirement.status || retirement.status_label || '';
  const colorLabel = latest?.status_label || retirement.status_label || '';
  const chipColor = retirementStatusColor(colorStatus, colorLabel, palette);
  // Web: currency style only when the requisition has a currency code.
  const currencyCode = retirement.requisition?.currency?.code ?? null;

  return (
    <Card
      mode="outlined"
      onPress={onPress}
      style={[styles.card, { backgroundColor: palette.paper }]}
    >
      <Card.Content style={styles.content}>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Text variant="titleSmall" accessibilityHint={t.tooltips.retirementNumber}>
              {retirement.retirementNo}
            </Text>
            <Text
              variant="bodySmall"
              style={{ color: palette.textSecondary }}
              accessibilityHint={t.tooltips.referenceRequisition}
            >
              {retirement.requisition?.requisitionNo}
            </Text>
          </View>
          <Text variant="titleSmall" accessibilityHint={t.tooltips.amount}>
            {formatRetirementAmount(retirementTotal(retirement), currencyCode)}
          </Text>
        </View>
        <View style={styles.row}>
          <Text variant="bodySmall" accessibilityHint={t.tooltips.retirementDate}>
            {readableDate(retirement.retirement_date)}
          </Text>
          <Chip
            compact
            mode={chipColor ? 'flat' : 'outlined'}
            style={chipColor ? { backgroundColor: chipColor } : undefined}
            textStyle={chipColor ? styles.chipText : undefined}
          >
            {displayStatus || '-'}
          </Chip>
        </View>
        {retirement.requisition?.cost_center?.name ? (
          <Chip compact style={styles.costCenter}>
            {retirement.requisition.cost_center.name}
          </Chip>
        ) : null}
        {retirement.remarks ? (
          <Text variant="bodySmall" numberOfLines={1} accessibilityHint={t.tooltips.remarks}>
            {retirement.remarks}
          </Text>
        ) : null}
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 12, marginVertical: 4 },
  content: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  flex: { flex: 1 },
  chipText: { color: '#fff' },
  costCenter: { alignSelf: 'flex-start' },
});
