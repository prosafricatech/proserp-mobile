import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { SaleDispatchReport } from '../../../../../api/modules/pos/sales/deliveryNotes/services';
import type { Organization } from '../../../../../auth/types';
import { dictionary, format } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../dashboard/format';
import {
  dispatchedQuantity,
  groupDispatchedItems,
  undispatchedQuantity,
} from './salesDispatchReportHtml';

const dict = dictionary.posExtra.deliveries.dispatchReport;

// Column widths of the scrollable table (web table widths, in points).
const WIDTHS = { sn: 44, product: 180, unit: 64, ordered: 88, delivery: 124, balance: 120 };

type Props = {
  organization: Organization;
  dispatchReport: SaleDispatchReport;
};

// Port of live-repo saleDispatchReport/DispatchReportOnScreen.tsx: the ordered quantity of
// every sale item, what each delivery note carried and what is left. The table keeps its
// columns and scrolls sideways, since there is one column per delivery note.
export function DispatchReportOnScreen({ organization, dispatchReport }: Props) {
  const { palette, isDark } = useAppTheme();
  const mainColor = organization.settings?.main_color || '#2113AD';
  // Deliberate deviation: web means to switch to green in dark mode but checks a theme field
  // that never matches; mobile applies it so the headings stay readable.
  const headerColor = isDark ? '#29f096' : organization.settings?.main_color || '#2113AD';
  const contrastText = organization.settings?.contrast_text || '#FFFFFF';
  const dispatches = groupDispatchedItems(dispatchReport);
  const items = dispatchReport.items;
  const tableWidth =
    WIDTHS.sn +
    WIDTHS.product +
    WIDTHS.unit +
    WIDTHS.ordered +
    WIDTHS.delivery * dispatches.length +
    WIDTHS.balance;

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
        <Text style={[styles.saleNo, { color: palette.textPrimary }]}>{dispatchReport.saleNo}</Text>
        <Text style={{ color: palette.textSecondary }}>
          {`${dict.asAt}: ${readableDate(undefined, true)}`}
        </Text>
      </View>

      {/* Dispatch Report Table */}
      <ScrollView horizontal showsHorizontalScrollIndicator>
        <View style={[styles.table, { width: tableWidth, borderColor: palette.divider }]}>
          <View style={styles.row}>
            {headCell('sn', WIDTHS.sn, '#')}
            {headCell('product', WIDTHS.product, dict.products)}
            {headCell('unit', WIDTHS.unit, dict.unit)}
            {headCell('ordered', WIDTHS.ordered, dict.ordered)}
            {dispatches.map((dispatch) =>
              headCell(
                dispatch.deliveryNo,
                WIDTHS.delivery,
                dispatch.deliveryNo,
                `(${readableDate(dispatch.dispatch_date)})`,
                true
              )
            )}
            {headCell('balance', WIDTHS.balance, dict.balance, `(${readableDate()})`, true)}
          </View>

          {items.map((item, index) => {
            const balance = undispatchedQuantity(item, dispatches);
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
                {cell('product', WIDTHS.product, item.product.name)}
                {cell('unit', WIDTHS.unit, item.measurement_unit?.symbol ?? '')}
                {cell('ordered', WIDTHS.ordered, item.quantity.toLocaleString(), true)}
                {dispatches.map((dispatch) => {
                  const quantity = dispatchedQuantity(dispatch, item.id);
                  return cell(
                    dispatch.deliveryNo,
                    WIDTHS.delivery,
                    quantity !== undefined ? Math.floor(quantity).toLocaleString() : '0',
                    true
                  );
                })}
                {/* WEB-QUIRK: on screen the balance never shows below 0 (the PDF does). */}
                {cell(
                  'balance',
                  WIDTHS.balance,
                  Math.max(balance, 0).toLocaleString(),
                  true,
                  balance > 0 ? palette.warning : palette.success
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

      {/* Summary Section */}
      {items.length > 0 ? (
        <View
          style={[
            styles.summary,
            { borderColor: palette.divider, backgroundColor: palette.background },
          ]}
        >
          <Text style={[styles.summaryText, { color: headerColor }]}>
            {format(dict.totalOrders, { count: items.length })}
          </Text>
          <Text style={[styles.summaryText, { color: headerColor }]}>
            {format(dict.totalDispatches, { count: dispatches.length })}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 16 },
  header: { alignItems: 'center', gap: 4 },
  title: { fontFamily: fonts.bold, fontSize: 20, textAlign: 'center' },
  saleNo: { fontFamily: fonts.bold, fontSize: 16 },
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
  summary: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 8 },
  summaryText: { fontFamily: fonts.bold, fontSize: 14 },
});
