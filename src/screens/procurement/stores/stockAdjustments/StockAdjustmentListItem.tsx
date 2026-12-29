import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import type { StockAdjustmentRow } from '../../../../api/modules/procurement/stockAdjustments/services';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import StockAdjustmentApprovalsActionTail from './StockAdjustmentApprovalsActionTail';
import StockAdjustmentListItemAction from './StockAdjustmentListItemAction';

// Port of live-repo stockAdjustments/StockAdjustmentListItem.jsx (a grid row → a card).

type Props = {
  stockAdjustment: StockAdjustmentRow;
  onNotice: (message: string) => void;
};

export default function StockAdjustmentListItem({ stockAdjustment, onNotice }: Props) {
  const { palette } = useAppTheme();
  const tooltips = dictionary.tooltips;

  // Web STATUS_CHIP_COLOR (outlined chip; anything else is "default").
  const statusColor =
    stockAdjustment.status === 'in_review'
      ? palette.info
      : stockAdjustment.status === 'posted'
        ? palette.success
        : stockAdjustment.status === 'rejected'
          ? palette.error
          : palette.textSecondary;

  return (
    <Card mode="outlined" style={[styles.card, { borderColor: palette.divider }]}>
      <View style={styles.body}>
        <View style={styles.main}>
          <Text
            style={{ color: palette.textSecondary }}
            accessibilityHint={tooltips.adjustmentDate}
          >
            {readableDate(stockAdjustment.adjustment_date)}
          </Text>
          <View style={styles.numberRow} accessibilityHint={tooltips.adjustmentNo}>
            <Text style={[styles.number, { color: palette.textPrimary }]}>
              {stockAdjustment.adjustmentNo}
            </Text>
            {stockAdjustment.approval_chain && stockAdjustment.status_label ? (
              <View style={[styles.chip, { borderColor: statusColor }]}>
                <Text style={[styles.chipText, { color: statusColor }]}>
                  {stockAdjustment.status_label}
                </Text>
              </View>
            ) : null}
          </View>
          {stockAdjustment.reference ? (
            <Text style={{ color: palette.textPrimary }} accessibilityHint={tooltips.reference}>
              {stockAdjustment.reference}
            </Text>
          ) : null}
          <Text style={{ color: palette.textPrimary }} accessibilityHint={tooltips.reason}>
            {stockAdjustment.reason}
          </Text>
          {stockAdjustment.narration ? (
            <Text style={{ color: palette.textSecondary }} accessibilityHint={tooltips.description}>
              {stockAdjustment.narration}
            </Text>
          ) : null}
        </View>
        <View style={styles.actions}>
          <StockAdjustmentApprovalsActionTail
            stockAdjustment={stockAdjustment}
            onNotice={onNotice}
          />
          <StockAdjustmentListItemAction stockAdjustment={stockAdjustment} onNotice={onNotice} />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  body: { flexDirection: 'row', alignItems: 'flex-start', padding: 12, gap: 8 },
  main: { flex: 1, gap: 4 },
  numberRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  number: { fontFamily: fonts.semiBold },
  chip: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2 },
  chipText: { fontSize: 12, fontFamily: fonts.medium },
  actions: { flexDirection: 'row', alignItems: 'center' },
});
