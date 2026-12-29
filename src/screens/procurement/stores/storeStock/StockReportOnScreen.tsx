import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { StockReportItem } from '../../../../api/modules/procurement/stores/stock/services';
import { useAuth } from '../../../../auth/AuthProvider';
import ReportGrid, {
  type GridColumn,
  type GridTotalCell,
} from '../../../../components/reports/ReportGrid';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { fixed2, quantity4, reportColors } from '../shared/reportHelpers';

const t = dictionary.procurementExtra.stores.stockReport;

// Port of live-repo storeStock/StockReportOnScreen.jsx: the total stock value (finance users)
// and the stock table.
export default function StockReportOnScreen({
  stockData,
  hasPermissionToView,
}: {
  stockData: StockReportItem[];
  hasPermissionToView: boolean;
}) {
  const { palette, isDark } = useAppTheme();
  const { authOrganization } = useAuth();
  const { main, contrast } = reportColors(authOrganization?.organization);
  // Web: theme.type === 'dark' ? '#29f096' : main colour (the Jumbo theme keeps `type`). Table
  // headers stay in the main colour.
  const headerColor = isDark ? '#29f096' : main;
  const totalAmount = stockData.reduce(
    (total, stock) => total + stock.latest_rate * stock.balance,
    0
  );

  const columns: GridColumn[] = [
    { label: t.sn, width: 56 },
    { label: t.productName, width: 220 },
    { label: t.unit, width: 70 },
    { label: t.balance, width: 110, align: 'right' },
    ...(hasPermissionToView
      ? [
          { label: t.unitCost, width: 120, align: 'right' as const },
          { label: t.amount, width: 140, align: 'right' as const },
        ]
      : []),
  ];

  const rows = stockData.map((stock, index) => ({
    key: `${stock.id ?? stock.name}-${index}`,
    cells: [
      String(index + 1),
      stock.name,
      stock.measurement_unit.symbol,
      quantity4(stock.balance),
      ...(hasPermissionToView
        ? [fixed2(stock.latest_rate), fixed2(stock.balance * stock.latest_rate)]
        : []),
    ],
  }));

  // Web paints this amount in the contrast text color on the default background, which hides it
  // in the light theme; mobile keeps it readable.
  const total: GridTotalCell[] | undefined =
    hasPermissionToView && stockData.length > 0
      ? [
          { content: t.totalStockValue, span: 5, align: 'center' },
          { content: fixed2(totalAmount), align: 'right' },
        ]
      : undefined;

  return (
    <View style={styles.wrapper}>
      <Text style={[styles.title, { color: headerColor }]}>{t.onScreenTitle}</Text>
      {hasPermissionToView ? (
        <View>
          <Text style={[styles.label, { color: headerColor }]}>{t.totalStockValue}</Text>
          <Text style={[styles.mono, { color: palette.textPrimary }]}>{fixed2(totalAmount)}</Text>
        </View>
      ) : null}
      <Text style={[styles.subtitle, { color: headerColor }]}>{t.stockItems}</Text>
      {stockData.length === 0 ? (
        <Text style={[styles.empty, { color: palette.textSecondary }]}>{t.noData}</Text>
      ) : (
        <ReportGrid
          columns={columns}
          rows={rows}
          total={total}
          headerColor={main}
          headerTextColor={contrast}
          monoNumbers
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 10 },
  title: { fontFamily: fonts.bold, fontSize: 22, textAlign: 'center' },
  label: { fontFamily: fonts.semiBold, fontSize: 13 },
  mono: { fontVariant: ['tabular-nums'], fontSize: 16 },
  subtitle: { fontFamily: fonts.semiBold, fontSize: 16, textAlign: 'center' },
  empty: { textAlign: 'center', paddingVertical: 24 },
});
