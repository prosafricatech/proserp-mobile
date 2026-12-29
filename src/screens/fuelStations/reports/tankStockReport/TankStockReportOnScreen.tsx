// Port of the tables of live-repo fuelStation/reports/tankStockReport/TankStockReportPDF.jsx, shown
// on the phone: web shows the report only as its PDF, which a phone cannot show inline, so each
// day (and the Summary) is a table here, with the product and tank kept on the left while the
// figures scroll sideways. The PDF itself opens from the report's PDF button.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { TankStockProduct } from '../../../../api/modules/fuelStations/types';
import { useAuth } from '../../../../auth/AuthProvider';
import FrozenColumnsReportGrid, {
  type GridColumn,
  type GridRow,
} from '../../../../components/reports/FrozenColumnsReportGrid';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import { fixed2, headingColor } from '../shared/reportHelpers';
import {
  productLabel,
  summarizeTankStock,
  tankStockTotals,
  type TankStockDay,
} from './tankStockData';

const t = dictionary.fuelStations.reports.tankStock;

const FROZEN: GridColumn[] = [
  { key: 'product', label: t.product, width: 100 },
  { key: 'tank', label: t.tank, width: 92 },
];

const COLUMNS: GridColumn[] = [
  { key: 'opening', label: t.opening, width: 104, align: 'right' },
  { key: 'stockIn', label: t.stockIn, width: 104, align: 'right' },
  { key: 'stockOut', label: t.stockOut, width: 104, align: 'right' },
  { key: 'closing', label: t.closing, width: 104, align: 'right' },
];

type Props = {
  reportData: TankStockDay[];
  /** The period the report was run for (the Summary's). */
  from: string;
  to: string;
};

export default function TankStockReportOnScreen({ reportData, from, to }: Props) {
  const { palette, isDark } = useAppTheme();
  const { authOrganization } = useAuth();
  const titleColor = headingColor(authOrganization?.organization, isDark);

  // Each product's tanks, then its TOTAL row.
  const rows = (products: TankStockProduct[], prefix: string): GridRow[] =>
    products.flatMap((product, productIndex) => {
      const totals = tankStockTotals(product.tanks);
      return [
        ...product.tanks.map<GridRow>((tank, index) => ({
          key: `${prefix}-${productIndex}-${index}`,
          frozen: [index === 0 ? productLabel(product) : '', tank.tank],
          cells: [
            fixed2(tank.opening),
            fixed2(tank.stock_in),
            fixed2(tank.stock_out),
            fixed2(tank.closing),
          ],
        })),
        {
          key: `${prefix}-${productIndex}-total`,
          frozen: [
            product.tanks.length === 0 ? productLabel(product) : '',
            { text: t.totalCaps, bold: true },
          ],
          cells: [totals.opening, totals.stock_in, totals.stock_out, totals.closing].map(
            (value) => ({ text: fixed2(value), bold: true })
          ),
          background: `${palette.primary}1F`,
        },
      ];
    });

  return (
    <View style={styles.wrap}>
      {reportData.map((day, index) => (
        <View key={`${day.date}-${index}`} style={styles.block}>
          <Text style={[styles.blockTitle, { color: palette.textPrimary }]}>
            {`${t.date}: ${readableDate(day.date)}`}
          </Text>
          <FrozenColumnsReportGrid
            frozen={FROZEN}
            columns={COLUMNS}
            rows={rows(day.readings, `d${index}`)}
          />
        </View>
      ))}

      <View style={styles.block}>
        <Text style={[styles.summaryTitle, { color: titleColor }]}>{t.summary}</Text>
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {`${t.period}: ${readableDate(from, true)} - ${readableDate(to, true)}`}
        </Text>
        <FrozenColumnsReportGrid
          frozen={FROZEN}
          columns={COLUMNS}
          rows={rows(summarizeTankStock(reportData), 'summary')}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 20 },
  block: { gap: 6 },
  blockTitle: { fontFamily: fonts.semiBold },
  summaryTitle: { fontFamily: fonts.bold, fontSize: 16 },
});
