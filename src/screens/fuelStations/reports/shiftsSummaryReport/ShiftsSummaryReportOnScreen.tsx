// Port of live-repo fuelStation/reports/shiftsSummaryReport/ShiftsSummaryReportOnScreen.tsx: the
// period, the fuel sold per station and product, the cash and credit per station, and each shift
// with its TOTAL. The first two are tables with the station kept on the left; the shifts are cards,
// because a shift number opens the shift's document (web ShiftPreviewDialog), which a table cell
// cannot do.

import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Chip, Text } from 'react-native-paper';
import type {
  ShiftsSummaryReport,
  ShiftsSummaryShiftRow,
} from '../../../../api/modules/fuelStations/types';
import { useAuth } from '../../../../auth/AuthProvider';
import FrozenColumnsReportGrid, {
  type GridCell,
  type GridColumn,
  type GridGroup,
  type GridRow,
} from '../../../../components/reports/FrozenColumnsReportGrid';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import SalesShiftDocumentDialog from '../../salesShifts/SalesShiftDocumentDialog';
import { fixed2, headingColor } from '../shared/reportHelpers';
import {
  balanceStatusLabel,
  cashCreditTotals,
  pivotFuelSold,
  shiftDetailTotals,
} from './shiftsSummaryData';

const t = dictionary.fuelStations.reports.shiftsSummary;

type Props = { reportData: ShiftsSummaryReport; from: string; to: string };

export default function ShiftsSummaryReportOnScreen({ reportData, from, to }: Props) {
  const { palette, isDark } = useAppTheme();
  const { authOrganization } = useAuth();
  const titleColor = headingColor(authOrganization?.organization, isDark);
  const [openShiftId, setOpenShiftId] = useState<number | null>(null);

  const fuelSold = reportData.fuel_sold_by_product || [];
  const cashCredit = reportData.cash_credit_summary || [];
  const shifts = reportData.shift_detail || [];

  // Web shortOverColor: none within a cent, red below, green above.
  const shortOverColor = (value: number) =>
    Math.abs(value) < 0.01 ? palette.textPrimary : value < 0 ? palette.error : palette.success;
  const bold = (text: string, color?: string): GridCell => ({ text, bold: true, color });
  const figure = (key: string, label: string, width = 120): GridColumn => ({
    key,
    label,
    width,
    align: 'right',
  });

  // ===== Fuel sold by product =====
  const { products, stations, pivot, productTotals, stationTotal, grandTotal } =
    pivotFuelSold(fuelSold);
  const stationColumn: GridColumn[] = [{ key: 'station', label: t.station, width: 120 }];
  const fuelColumns: GridColumn[] = [
    ...products.flatMap((product) => [
      figure(`${product.product_id}-qty`, t.qty),
      figure(`${product.product_id}-price`, t.avgPrice, 104),
      figure(`${product.product_id}-amount`, t.amount),
    ]),
    figure('total', t.totalAmount, 128),
  ];
  const fuelGroups: GridGroup[] = [
    ...products.map((product) => ({
      key: String(product.product_id),
      label: product.product_name,
      span: 3,
    })),
    { key: 'total', label: '', span: 1 },
  ];
  const fuelRows: GridRow[] = stations.map((station) => ({
    key: String(station.station_id),
    frozen: [station.station_name],
    cells: [
      ...products.flatMap((product) => {
        const cell = pivot[station.station_id]?.[product.product_id];
        return cell
          ? [
              `${fixed2(cell.quantity)} ${cell.unit_symbol}`,
              fixed2(cell.avg_price),
              fixed2(cell.value),
            ]
          : ['-', '-', '-'];
      }),
      bold(fixed2(stationTotal(station.station_id))),
    ],
  }));
  const fuelFooter = {
    frozen: [bold(t.totalCaps)],
    cells: [
      ...products.flatMap((product) => [
        bold(fixed2(productTotals[product.product_id].quantity)),
        bold(''),
        bold(fixed2(productTotals[product.product_id].value)),
      ]),
      bold(fixed2(grandTotal)),
    ],
  };

  // ===== Cash & credit =====
  const cashTotals = cashCreditTotals(cashCredit);
  const cashColumns: GridColumn[] = [
    figure('shifts', t.shifts, 80),
    figure('fuelValue', t.totalFuelValue),
    figure('vouchers', t.fuelVouchers),
    figure('cashless', t.cashlessCollections, 128),
    figure('expected', t.cashExpected),
    figure('collected', t.cashCollected),
    figure('shortOver', t.shortOver),
    figure('payments', t.paymentsReceived, 128),
  ];
  const cashRows: GridRow[] = cashCredit.map((row) => ({
    key: String(row.station_id),
    frozen: [row.station_name],
    cells: [
      String(row.shifts),
      fixed2(row.total_fuel_value),
      fixed2(row.credit_sales),
      fixed2(row.mpesa_bank_collected),
      fixed2(row.cash_expected),
      fixed2(row.cash_collected),
      bold(fixed2(row.short_over), shortOverColor(row.short_over)),
      fixed2(row.payments_received),
    ],
  }));
  const cashFooter = {
    frozen: [bold(t.totalCaps)],
    cells: [
      bold(String(cashTotals.shifts)),
      bold(fixed2(cashTotals.total_fuel_value)),
      bold(fixed2(cashTotals.credit_sales)),
      bold(fixed2(cashTotals.mpesa_bank_collected)),
      bold(fixed2(cashTotals.cash_expected)),
      bold(fixed2(cashTotals.cash_collected)),
      bold(fixed2(cashTotals.short_over)),
      bold(fixed2(cashTotals.payments_received)),
    ],
  };

  // ===== Shift detail =====
  const shiftTotals = shiftDetailTotals(shifts);
  const statusColor = (status: ShiftsSummaryShiftRow['balance_status']) =>
    status === 'over' ? palette.info : status === 'short' ? palette.error : palette.success;

  const figureLine = (label: string, value: string, color?: string, strong = false) => (
    <View key={label} style={styles.figureLine}>
      <Text variant="bodyMedium" style={[styles.flex, { color: palette.textSecondary }]}>
        {label}
      </Text>
      <Text
        variant="bodyMedium"
        style={[{ color: color ?? palette.textPrimary }, strong ? styles.bold : null]}
      >
        {value}
      </Text>
    </View>
  );

  const heading = (text: string) => (
    <Text variant="titleMedium" style={[styles.bold, { color: titleColor }]}>
      {text}
    </Text>
  );
  const noData = (
    <Text variant="bodyMedium" style={[styles.noData, { color: palette.textSecondary }]}>
      {t.noDataAvailable}
    </Text>
  );
  const card = [styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }];

  return (
    <View style={styles.wrap}>
      <View style={styles.info}>
        <Text variant="labelLarge" style={{ color: titleColor }}>
          {t.dateRange}
        </Text>
        <Text variant="bodyLarge" style={{ color: palette.textPrimary }}>
          {`${readableDate(from)} - ${readableDate(to)}`}
        </Text>
      </View>

      <View style={styles.section}>
        {heading(t.fuelSoldByProduct)}
        {stations.length > 0 ? (
          <FrozenColumnsReportGrid
            frozen={stationColumn}
            columns={fuelColumns}
            groups={fuelGroups}
            rows={fuelRows}
            footer={fuelFooter}
          />
        ) : (
          noData
        )}
      </View>

      <View style={styles.section}>
        {heading(t.cashCreditSummary)}
        {cashCredit.length > 0 ? (
          <FrozenColumnsReportGrid
            frozen={stationColumn}
            columns={cashColumns}
            rows={cashRows}
            footer={cashFooter}
          />
        ) : (
          noData
        )}
      </View>

      <View style={styles.section}>
        {heading(t.shiftDetail)}
        {shifts.length > 0 ? (
          <>
            {shifts.map((row) => (
              <View key={row.shift_id} style={card}>
                <View style={styles.cardHead}>
                  <Pressable
                    accessibilityRole="link"
                    accessibilityLabel={`${t.shiftNo} ${row.shiftNo}`}
                    hitSlop={12}
                    onPress={() => setOpenShiftId(row.shift_id)}
                    style={styles.flex}
                  >
                    <Text variant="titleSmall" style={[styles.link, { color: palette.primary }]}>
                      {row.shiftNo}
                    </Text>
                  </Pressable>
                  <Chip
                    compact
                    mode="outlined"
                    style={[styles.chip, { borderColor: statusColor(row.balance_status) }]}
                    textStyle={[styles.chipText, { color: statusColor(row.balance_status) }]}
                  >
                    {balanceStatusLabel(row.balance_status)}
                  </Chip>
                </View>
                <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
                  {row.station_name}
                </Text>
                <Text variant="bodyMedium" style={[styles.bold, { color: palette.textPrimary }]}>
                  {row.team_name || '-'}
                </Text>
                <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                  {`${readableDate(row.shift_start)} - ${readableDate(row.shift_end)}`}
                </Text>
                <View style={styles.figures}>
                  {figureLine(t.cashiers, String(row.cashiers))}
                  {figureLine(t.totalFuelValue, fixed2(row.total_fuel_value))}
                  {figureLine(t.fuelVouchers, fixed2(row.credit_sales))}
                  {figureLine(t.cashExpected, fixed2(row.cash_expected))}
                  {figureLine(t.cashCollected, fixed2(row.cash_collected))}
                  {figureLine(
                    t.shortOver,
                    fixed2(row.short_over),
                    shortOverColor(row.short_over),
                    true
                  )}
                </View>
              </View>
            ))}
            <View style={[card, { backgroundColor: `${palette.primary}1F` }]}>
              <Text variant="titleSmall" style={[styles.bold, { color: palette.textPrimary }]}>
                {t.totalCaps}
              </Text>
              <View style={styles.figures}>
                {figureLine(
                  t.totalFuelValue,
                  fixed2(shiftTotals.total_fuel_value),
                  undefined,
                  true
                )}
                {figureLine(t.fuelVouchers, fixed2(shiftTotals.credit_sales), undefined, true)}
                {figureLine(t.cashExpected, fixed2(shiftTotals.cash_expected), undefined, true)}
                {figureLine(t.cashCollected, fixed2(shiftTotals.cash_collected), undefined, true)}
                {figureLine(t.shortOver, fixed2(shiftTotals.short_over), undefined, true)}
              </View>
            </View>
          </>
        ) : (
          noData
        )}
      </View>

      {openShiftId !== null ? (
        <SalesShiftDocumentDialog shiftId={openShiftId} onClose={() => setOpenShiftId(null)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 20 },
  info: { gap: 2 },
  section: { gap: 8 },
  bold: { fontFamily: fonts.bold },
  flex: { flex: 1 },
  noData: { textAlign: 'center', paddingVertical: 12 },
  card: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 2 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 32 },
  link: { textDecorationLine: 'underline', fontFamily: fonts.bold },
  chip: { backgroundColor: 'transparent' },
  chipText: { marginVertical: 0, fontSize: 12 },
  figures: { marginTop: 6, gap: 2 },
  figureLine: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
});
