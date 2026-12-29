import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, Text } from 'react-native-paper';
import type { StockAdjustmentDetails } from '../../../../api/modules/procurement/stockAdjustments/services';
import type { Organization } from '../../../../auth/types';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { readableDate } from '../../../dashboard/format';
import {
  DocumentInfo,
  DocumentTitle,
  useDocumentColors,
} from '../inventoryTransfer/shared/DocumentParts';

// Port of live-repo stockAdjustments/StockAdjustmentOnScreen.jsx. Its eight-column table
// becomes one card per adjusted product, with the same figures.

const d = dictionary.procurementExtra.storeOps.adjustmentDocument;

const formatNumber = (value: number) =>
  value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Web formatQuantity: numbers get up to 4 decimals; strings print as they are.
const formatQuantity = (value: unknown) =>
  typeof value === 'number'
    ? value.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 4 })
    : value === null || value === undefined
      ? ''
      : String(value);

type Props = { stockAdjustment: StockAdjustmentDetails; organization: Organization };

export default function StockAdjustmentOnScreen({ stockAdjustment, organization }: Props) {
  const { palette } = useDocumentColors(organization);
  const movements = stockAdjustment.inventory_movements ?? [];
  const totalValueChange = movements.reduce(
    (sum, movement) => sum + Number(movement.rate) * Number(movement.stock_change),
    0
  );
  const changeColor = (value: number) => (value > 0 ? palette.success : palette.error);

  const line = (label: string, value: string, color?: string) => (
    <View style={styles.line} key={label}>
      <Text style={[styles.flex, { color: palette.textSecondary }]}>{label}</Text>
      <Text style={[styles.value, { color: color ?? palette.textPrimary }]}>{value}</Text>
    </View>
  );

  return (
    <View style={styles.wrap}>
      <DocumentTitle
        title={d.title}
        number={stockAdjustment.adjustmentNo}
        organization={organization}
      />

      <View style={styles.grid}>
        <DocumentInfo
          label={d.adjustmentDate}
          value={readableDate(stockAdjustment.adjustment_date)}
          organization={organization}
        />
        <DocumentInfo
          label={d.store}
          value={stockAdjustment.store?.name}
          organization={organization}
        />
        <DocumentInfo
          label={d.costCenter}
          value={stockAdjustment.cost_center?.name}
          organization={organization}
        />
      </View>

      <View style={[styles.table, { borderColor: palette.divider }]}>
        {movements.map((movement, index) => {
          const valueChange = Number(movement.rate) * Number(movement.stock_change);
          const stockChange = Number(movement.stock_change);
          return (
            <View
              key={movement.id ?? index}
              style={[
                styles.item,
                { backgroundColor: index % 2 === 1 ? palette.background : palette.paper },
              ]}
            >
              {index > 0 ? <Divider style={styles.divider} /> : null}
              <Text style={[styles.product, { color: palette.textPrimary }]}>
                {`${index + 1}. ${movement.product?.name ?? ''}`}
              </Text>
              {line(d.unit, movement.product?.measurement_unit?.symbol ?? '')}
              {line(d.qtyBefore, formatQuantity(movement.balance_before))}
              {line(d.qtyAfter, formatQuantity(movement.actual_stock))}
              {line(d.stockChange, formatQuantity(movement.stock_change), changeColor(stockChange))}
              {line(d.unitCost, formatNumber(Number(movement.rate)))}
              {line(d.valueChange, formatNumber(valueChange), changeColor(valueChange))}
            </View>
          );
        })}

        {movements.length === 0 ? (
          <Text style={[styles.empty, { color: palette.textSecondary }]}>{d.noItems}</Text>
        ) : (
          <View style={[styles.total, { backgroundColor: palette.background }]}>
            <Text style={[styles.flex, styles.totalLabel, { color: palette.textPrimary }]}>
              {d.totalValueChange}
            </Text>
            <Text style={[styles.bold, { color: changeColor(totalValueChange) }]}>
              {formatNumber(totalValueChange)}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.grid}>
        <DocumentInfo
          label={d.adjustmentReason}
          value={stockAdjustment.reason}
          organization={organization}
        />
        <DocumentInfo
          label={d.postedBy}
          value={stockAdjustment.creator?.name}
          organization={organization}
        />
      </View>
      {stockAdjustment.narration ? (
        <DocumentInfo
          label={d.narration}
          value={stockAdjustment.narration}
          organization={organization}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  table: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 8, overflow: 'hidden' },
  item: { paddingHorizontal: 12, paddingVertical: 10, gap: 4 },
  divider: { marginBottom: 8 },
  product: { fontFamily: fonts.semiBold, marginBottom: 2 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  value: { fontVariant: ['tabular-nums'] },
  empty: { textAlign: 'center', paddingVertical: 24 },
  total: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 8 },
  totalLabel: { textAlign: 'right' },
  bold: { fontFamily: fonts.bold },
});
