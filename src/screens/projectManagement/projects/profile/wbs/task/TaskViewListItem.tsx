// Port of live-repo projectManagement/projects/profile/wbs/task/TaskViewListItem.tsx: one row of
// the task's material used, as a card (web table row). Aggregated rows show the budgeted quantity
// and the budget balance; the others show the date.
import dayjs from 'dayjs';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { TaskMaterialUsed } from '../../../../../../api/modules/projectManagement/types';
import { dictionary } from '../../../../../../i18n';
import { fonts } from '../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../theme/ThemeProvider';

const tv = dictionary.projectManagement.wbs.taskView;

// Web formatNumber: two decimals, en-US grouping.
export const formatNumber = (value: number | string | null | undefined) =>
  parseFloat(String(value || 0)).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

// Web formatDate: toLocaleDateString('en-GB') (DD/MM/YYYY), '-' when missing or unreadable.
const formatDate = (value?: string) => {
  if (!value) return '-';
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format('DD/MM/YYYY') : '-';
};

const toNumber = (value: unknown) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

type Props = {
  material: TaskMaterialUsed;
  isAggregated: boolean;
};

export default function TaskViewListItem({ material, isAggregated }: Props) {
  const { palette } = useAppTheme();
  const quantity = toNumber(material?.quantity);
  const budgetedQuantity = toNumber(material?.budgeted_quantity);
  const balance = budgetedQuantity - quantity;
  // Web reads measurement_unit?.symbol (nothing when the backend sends a plain string).
  const unit = material?.measurement_unit;
  const symbol = unit && typeof unit === 'object' ? (unit.symbol ?? '') : '';

  const value = (label: string, text: string, color = palette.textPrimary) => (
    <View style={styles.cell} accessible accessibilityLabel={`${label}: ${text}`}>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      <Text style={[styles.value, { color }]}>{text}</Text>
    </View>
  );

  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <Text
        style={[styles.product, { color: palette.textPrimary }]}
        accessibilityLabel={`${tv.productName}: ${material?.product_name ?? ''}`}
      >
        {material?.product_name}
      </Text>
      <View style={styles.cells}>
        {!isAggregated ? value(tv.date, formatDate(material?.date)) : null}
        {value(tv.quantity, `${formatNumber(quantity)} ${symbol}`)}
        {isAggregated ? (
          <>
            {value(tv.budgetedQuantity, `${formatNumber(budgetedQuantity)} ${symbol}`)}
            {value(
              tv.budgetBalance,
              `${formatNumber(balance)} ${symbol}`,
              balance < 0 ? palette.error : palette.textPrimary
            )}
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 8 },
  product: { fontFamily: fonts.semiBold, fontSize: 14 },
  cells: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 },
  cell: { width: '50%', paddingRight: 8 },
  label: { fontFamily: fonts.regular, fontSize: 12 },
  value: { fontFamily: fonts.medium, fontSize: 14 },
});
