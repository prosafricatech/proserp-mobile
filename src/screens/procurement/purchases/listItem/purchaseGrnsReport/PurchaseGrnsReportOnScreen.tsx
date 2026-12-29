import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { PurchaseGrnsReport } from '../../../../../api/modules/procurement/purchaseOrders/services';
import type { Organization } from '../../../../../auth/types';
import { dictionary } from '../../../../../i18n';
import {
  groupReceivedItems,
  pendingQuantity,
  receivedQuantity,
} from '../../../../../lib/excel/exporters/purchaseGrnsReport';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../dashboard/format';

const dict = dictionary.procurement.reports.purchaseGrnsReport;

// Column widths of the scrollable table (web table widths, in points).
const WIDTHS = { sn: 44, product: 180, unit: 64, ordered: 96, grn: 124, pending: 116 };

const qty3 = (value: number) =>
  value.toLocaleString('en-US', { maximumFractionDigits: 3, minimumFractionDigits: 3 });

type Props = {
  organization: Organization;
  purchaseGrnsReport: PurchaseGrnsReport;
};

// Port of live-repo purchases/listItem/purchaseGrnsReport/PurchaseGrnsReportOnScreen.jsx: the
// ordered quantity of every line, what each GRN received and what is still pending. The table
// keeps its columns and scrolls sideways, since there is one column per GRN.
export default function PurchaseGrnsReportOnScreen({ organization, purchaseGrnsReport }: Props) {
  const { palette, isDark } = useAppTheme();
  const mainColor = organization.settings?.main_color || '#2113AD';
  const headerColor = isDark ? '#29f096' : organization.settings?.main_color || '#2113AD';
  const contrastText = organization.settings?.contrast_text || '#FFFFFF';
  const receivedItems = groupReceivedItems(purchaseGrnsReport.purchase_order_items);
  const items = purchaseGrnsReport.purchase_order_items;
  const tableWidth =
    WIDTHS.sn +
    WIDTHS.product +
    WIDTHS.unit +
    WIDTHS.ordered +
    WIDTHS.grn * receivedItems.length +
    WIDTHS.pending;

  const headCell = (
    key: string,
    width: number,
    label: string,
    subLabel?: string,
    center = false
  ) => (
    <View
      key={key}
      style={[
        styles.cell,
        styles.headCell,
        { width, backgroundColor: mainColor, borderRightColor: palette.divider },
        center && styles.center,
      ]}
    >
      <Text style={[styles.headText, { color: contrastText }, center && styles.centerText]}>
        {label}
      </Text>
      {subLabel ? (
        <Text style={[styles.subText, { color: contrastText }, center && styles.centerText]}>
          {subLabel}
        </Text>
      ) : null}
    </View>
  );

  const cell = (key: string, width: number, value: string, right = false, color?: string) => (
    <View key={key} style={[styles.cell, { width }]}>
      <Text style={[right ? styles.number : styles.text, { color: color ?? palette.textPrimary }]}>
        {value}
      </Text>
    </View>
  );

  return (
    <View style={styles.wrap}>
      {/* Header Section */}
      <View style={styles.header}>
        <Text style={[styles.title, { color: headerColor }]}>{dict.title}</Text>
        <Text style={[styles.orderNo, { color: palette.textPrimary }]}>
          {purchaseGrnsReport.orderNo}
        </Text>
        <Text style={{ color: palette.textSecondary }}>
          {`${dict.asAt}: ${readableDate(undefined, true)}`}
        </Text>
      </View>

      {/* GRNs Report Table */}
      <ScrollView horizontal showsHorizontalScrollIndicator>
        <View style={[styles.table, { width: tableWidth, borderColor: palette.divider }]}>
          <View style={styles.row}>
            {headCell('sn', WIDTHS.sn, dict.sn)}
            {headCell('product', WIDTHS.product, dict.products)}
            {headCell('unit', WIDTHS.unit, dict.unit)}
            {headCell('ordered', WIDTHS.ordered, dict.ordered)}
            {receivedItems.map((grn) =>
              headCell(
                grn.grnNo,
                WIDTHS.grn,
                grn.grnNo,
                `(${readableDate(grn.date_received)})`,
                true
              )
            )}
            {headCell('pending', WIDTHS.pending, dict.pending, `(${readableDate()})`, true)}
          </View>

          {items.map((item, index) => {
            const unReceivedQuantity = pendingQuantity(item, receivedItems);
            return (
              <View
                key={item.id}
                style={[
                  styles.row,
                  // Web stripes the even rows with the hover color.
                  { backgroundColor: index % 2 === 0 ? palette.paper : palette.background },
                ]}
              >
                {cell('sn', WIDTHS.sn, String(index + 1))}
                {cell('product', WIDTHS.product, item.product?.name ?? '')}
                {cell('unit', WIDTHS.unit, item.measurement_unit?.symbol ?? '')}
                {cell('ordered', WIDTHS.ordered, item.quantity.toLocaleString(), true)}
                {receivedItems.map((grn) => {
                  const quantity = receivedQuantity(grn, item.id);
                  return cell(
                    grn.grnNo,
                    WIDTHS.grn,
                    quantity !== undefined ? qty3(quantity) : '0.000',
                    true
                  );
                })}
                {cell(
                  'pending',
                  WIDTHS.pending,
                  qty3(Math.max(unReceivedQuantity, 0)),
                  true,
                  unReceivedQuantity > 0 ? palette.warning : palette.success
                )}
              </View>
            );
          })}

          {/* Empty State */}
          {items.length === 0 ? (
            <View style={[styles.empty, { width: tableWidth }]}>
              <Text style={{ color: palette.textSecondary }}>{dict.noItems}</Text>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 16 },
  header: { alignItems: 'center', gap: 4 },
  title: { fontFamily: fonts.bold, fontSize: 20, textAlign: 'center' },
  orderNo: { fontFamily: fonts.bold, fontSize: 16 },
  table: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 4, overflow: 'hidden' },
  row: { flexDirection: 'row' },
  cell: { paddingHorizontal: 8, paddingVertical: 8, justifyContent: 'center' },
  headCell: { borderRightWidth: StyleSheet.hairlineWidth },
  center: { alignItems: 'center' },
  centerText: { textAlign: 'center' },
  headText: { fontFamily: fonts.semiBold, fontSize: 13 },
  subText: { fontSize: 11 },
  text: { fontSize: 13 },
  number: { fontSize: 13, textAlign: 'right', fontVariant: ['tabular-nums'] },
  empty: { alignItems: 'center', paddingVertical: 24 },
});
