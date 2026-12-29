// Port of live-repo fuelStation/reports/tankAdjustmentsReport/TankAdjustmentsReportOnScreen.jsx in
// its phone layout (web's `compact` list below the md breakpoint): the net change per product,
// the Summary per station, tank and product with the total value, then each station's
// adjustments. A shift number opens the shift's document (web ShiftPreviewDialog).

import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Chip, Text } from 'react-native-paper';
import type { TankAdjustmentRow } from '../../../../api/modules/fuelStations/types';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import SalesShiftDocumentDialog from '../../salesShifts/SalesShiftDocumentDialog';
import {
  formatQuantity,
  formatSigned,
  groupByStation,
  signedQuantity,
  signedValue,
  summarizeAdjustments,
  totalsByProduct,
  totalValue,
} from './summarizeAdjustments';

const t = dictionary.fuelStations.reports.tankAdjustments;

export default function TankAdjustmentsReportOnScreen({
  reportData,
}: {
  reportData: TankAdjustmentRow[];
}) {
  const { palette } = useAppTheme();
  const [openShiftId, setOpenShiftId] = useState<number | null>(null);

  const netColor = (value: number) =>
    value > 0 ? palette.success : value < 0 ? palette.error : palette.textPrimary;
  const total = totalValue(reportData);

  // One line of a list item: text on the left, a figure on the right.
  const line = (
    left: React.ReactNode,
    right: string,
    { color, bold = false }: { color?: string; bold?: boolean } = {}
  ) => (
    <View style={styles.line}>
      <View style={styles.lineLeft}>
        {typeof left === 'string' ? (
          <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
            {left}
          </Text>
        ) : (
          left
        )}
      </View>
      <Text
        variant="bodyMedium"
        style={[{ color: color ?? palette.textPrimary }, bold ? styles.bold : null]}
      >
        {right}
      </Text>
    </View>
  );

  const shiftLink = (row: TankAdjustmentRow) => (
    <View style={styles.shift}>
      {row.shift_id ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`${t.shift} ${row.shiftNo ?? ''}`}
          hitSlop={12}
          onPress={() => setOpenShiftId(row.shift_id ?? null)}
        >
          <Text variant="bodyMedium" style={[styles.link, { color: palette.primary }]}>
            {row.shiftNo}
          </Text>
        </Pressable>
      ) : (
        <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
          {row.shiftNo}
        </Text>
      )}
      {row.shift_status !== 'closed' ? (
        <Chip
          compact
          mode="outlined"
          style={[styles.chip, { borderColor: palette.warning }]}
          textStyle={[styles.chipText, { color: palette.warning }]}
        >
          {t.openShift}
        </Chip>
      ) : null}
    </View>
  );

  const card = [styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }];
  const item = [styles.item, { borderColor: palette.divider }];

  return (
    <View style={styles.wrap}>
      {/* Net change per product */}
      <View style={styles.products}>
        {totalsByProduct(reportData).map((product) => (
          <View key={product.product} style={[card, styles.productCard]}>
            <Text variant="titleSmall" style={{ color: palette.textSecondary }}>
              {`${product.product}${product.unit ? ` (${product.unit})` : ''}`}
            </Text>
            <Text variant="headlineMedium" style={{ color: netColor(product.net) }}>
              {formatSigned(product.net)}
            </Text>
            <Text variant="bodyLarge" style={{ color: netColor(product.netValue) }}>
              {`${t.value}: ${formatSigned(product.netValue)}`}
            </Text>
            <View style={styles.addedRemoved}>
              <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
                {`${t.added}: ${formatQuantity(product.added)}`}
              </Text>
              <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
                {`${t.removed}: ${formatQuantity(product.removed)}`}
              </Text>
            </View>
          </View>
        ))}
      </View>

      {/* Summary per station, tank and product */}
      <Text variant="titleLarge" style={{ color: palette.textPrimary }}>
        {t.summary}
      </Text>
      <View style={card}>
        {summarizeAdjustments(reportData).map((row) => (
          <View key={row.key} style={item}>
            {line(
              <Text variant="bodyMedium" style={[styles.bold, { color: palette.textPrimary }]}>
                {row.tank}
              </Text>,
              formatSigned(row.net),
              { color: netColor(row.net), bold: true }
            )}
            {line(`${row.station} · ${row.product}`, formatSigned(row.netValue), {
              color: netColor(row.netValue),
            })}
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {`${t.added}: ${formatQuantity(row.added)}   ${t.removed}: ${formatQuantity(row.removed)}`}
            </Text>
          </View>
        ))}
        <View style={styles.itemLast}>
          {line(
            <Text variant="bodyMedium" style={[styles.bold, { color: palette.textPrimary }]}>
              {t.totalValue}
            </Text>,
            formatSigned(total),
            { color: netColor(total), bold: true }
          )}
        </View>
      </View>

      {/* Each station's adjustments */}
      {groupByStation(reportData).map((group) => (
        <View key={group.station} style={styles.station}>
          <Text variant="titleLarge" style={{ color: palette.textPrimary }}>
            {group.station}
          </Text>
          <View style={card}>
            {group.items.map((row, index) => {
              const signed = signedQuantity(row);
              return (
                <View
                  key={row.id}
                  style={index === group.items.length - 1 ? styles.itemLast : item}
                >
                  {line(shiftLink(row), formatSigned(signed), {
                    color: netColor(signed),
                    bold: true,
                  })}
                  {line(`${row.tank} · ${row.product}`, formatSigned(signedValue(row)), {
                    color: netColor(signed),
                  })}
                  {line(row.description ?? '', `@ ${formatQuantity(row.price)}`)}
                  <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                    {[
                      readableDate(row.date, true),
                      row.cashier,
                      row.creator && `${t.recordedBy}: ${row.creator}`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      ))}

      {openShiftId ? (
        <SalesShiftDocumentDialog shiftId={openShiftId} onClose={() => setOpenShiftId(null)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  products: { gap: 12 },
  card: { borderWidth: 1, borderRadius: 8 },
  productCard: { padding: 16, gap: 4 },
  addedRemoved: { flexDirection: 'row', gap: 16 },
  item: { padding: 12, borderBottomWidth: 1, gap: 2 },
  itemLast: { padding: 12, gap: 2 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  lineLeft: { flex: 1, minWidth: 0 },
  bold: { fontFamily: fonts.bold },
  shift: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  link: { textDecorationLine: 'underline' },
  chip: { backgroundColor: 'transparent' },
  chipText: { marginVertical: 0, fontSize: 12 },
  station: { gap: 8 },
});
